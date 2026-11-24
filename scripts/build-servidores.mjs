// Monta a pasta `linguagem/` de um build (D-214): o `node.exe` oficial embutido, os servidores de linguagem escritos pelo
// Mimic (cada um num arquivo só, com as dependências dentro), os de terceiros (cada um na sua pasta, só com o que o processo
// carrega) e o `inventario.json` com o hash de cada arquivo, que o
// principal confere antes de iniciar qualquer servidor (R-15.4). A pasta fica fora do asar no pacote (scripts/empacotar.mjs):
// o `node.exe` de fora não lê de dentro dele.
// Uso direto: node scripts/build-servidores.mjs <pasta-do-build>
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Servidores próprios: o arquivo de entrada e o nome do arquivo gerado. Servidor novo escrito pelo Mimic entra aqui.
 * `apelidos` troca um pacote por um arquivo do Mimic dentro do arquivo gerado: o de YAML leva `sem-rede.ts` no lugar do
 * cliente HTTP do `yaml-language-server` (D-239), então não há rede nem que a configuração pedisse.
 * `embutir` troca um trecho de código de um arquivo de dependência pelo conteúdo de um arquivo binário (`@@BYTES@@`, os bytes em
 * base64 dentro do arquivo gerado): os `.wasm` que o pacote lê do disco vão dentro do arquivo do servidor, com o hash conferido
 * junto dele (D-265). Trecho que não existe mais (pacote atualizado) faz o build falhar. `licenca` é só informativa (padrão MIT).
 */
export const SERVIDORES_PROPRIOS = [
  { id: 'web', entrada: 'src/servidores/web/index.ts', arquivo: 'web.cjs' },
  { id: 'yaml', entrada: 'src/servidores/yaml/index.ts', arquivo: 'yaml.cjs', apelidos: { 'request-light': 'src/servidores/yaml/sem-rede.ts' } },
  // ESLint (D-245): só o protocolo; o `eslint` é o do projeto confiável, carregado em tempo de execução, nunca embutido.
  { id: 'eslint', entrada: 'src/servidores/eslint/index.ts', arquivo: 'eslint.cjs' },
  // D-265: Dockerfile, Prisma, GraphQL e shell.
  { id: 'dockerfile', entrada: 'src/servidores/dockerfile/index.ts', arquivo: 'dockerfile.cjs' },
  {
    id: 'prisma',
    entrada: 'src/servidores/prisma/index.ts',
    arquivo: 'prisma.cjs',
    licenca: 'Apache-2.0',
    apelidos: { '@prisma/config': 'src/servidores/prisma/sem-configuracao.ts' },
    embutir: [
      {
        arquivo: 'node_modules/@prisma/prisma-schema-wasm/src/prisma_schema_build.js',
        trocas: [
          {
            de: /const wasmPath = [^\n]*\nconst wasmBytes = [^\n]*;/,
            por: 'const wasmBytes = @@BYTES@@;',
            binario: 'node_modules/@prisma/prisma-schema-wasm/src/prisma_schema_build_bg.wasm',
          },
        ],
      },
    ],
  },
  // `graphql` tem a forma de módulo e a de CommonJS: com as duas no arquivo seriam duas cópias, e ele recusa o esquema da outra.
  { id: 'graphql', entrada: 'src/servidores/graphql/index.ts', arquivo: 'graphql.cjs', apelidos: { graphql: 'node_modules/graphql/index.js' } },
  {
    id: 'bash',
    entrada: 'src/servidores/bash/index.ts',
    arquivo: 'bash.cjs',
    apelidos: { zod: 'node_modules/zod/v3/index.js', editorconfig: 'src/servidores/bash/sem-editorconfig.ts' },
    embutir: [
      {
        arquivo: 'node_modules/bash-language-server/out/parser.js',
        trocas: [
          { de: 'yield web_tree_sitter_1.Parser.init();', por: 'yield web_tree_sitter_1.Parser.init({ wasmBinary: @@BYTES@@ });', binario: 'node_modules/web-tree-sitter/web-tree-sitter.wasm' },
          {
            de: 'yield (0, promises_1.readFile)(`${__dirname}/../tree-sitter-bash.wasm`)',
            por: '@@BYTES@@',
            binario: 'node_modules/bash-language-server/tree-sitter-bash.wasm',
          },
        ],
      },
    ],
  },
];

/** O Node embutido: o `node.exe` oficial, do pacote `node-win-x64` na versão fixada no package.json (os mesmos bytes do instalador). */
const NODE_EMBUTIDO = join('node_modules', 'node-win-x64', 'bin', 'node.exe');

/**
 * O SHA-256 do `win-x64/node.exe` da versão fixada, em https://nodejs.org/dist/v24.22.1/SHASUMS256.txt (conferido em
 * 2026-11-15, D-214): o pacote do npm traz os bytes do instalador oficial, e o build recusa outro. Trocar a versão do
 * `node-win-x64` exige trocar este valor pelo da lista oficial da versão nova.
 */
const SHA256_OFICIAL_DO_NODE = 'd702daa815eabbff763c7d3808e235cf031cf2ca70211b56847bc72f51e240e5';

const sha256 = (arquivo) => createHash('sha256').update(readFileSync(arquivo)).digest('hex');

/**
 * Os pacotes que vão dentro dos servidores próprios: as licenças deles (MIT, que exige o aviso junto das cópias) vão para
 * `linguagem/licencas/`, com as das dependências. Servidor novo acrescenta aqui os pacotes que embute.
 */
const EMBUTIDOS = [
  '@prisma/language-server',
  'bash-language-server',
  'dockerfile-language-server-nodejs',
  'graphql',
  'graphql-language-service',
  'vscode-css-languageservice',
  'vscode-html-languageservice',
  'vscode-json-languageservice',
  'vscode-languageserver',
  'vscode-languageserver-textdocument',
  'yaml-language-server',
];

/**
 * Pacotes que um apelido tira de dentro dos servidores próprios por um arquivo do Mimic: não vão no arquivo gerado, então a
 * licença também não. Apelido para outro arquivo de `node_modules` (o `zod/v3` no lugar do `zod`) leva o pacote junto.
 */
const SUBSTITUIDOS = new Set(
  SERVIDORES_PROPRIOS.flatMap((servidor) => Object.entries(servidor.apelidos ?? {}).filter(([, arquivo]) => !arquivo.startsWith('node_modules/')).map(([pacote]) => pacote)),
);

/**
 * A pasta de um pacote como o Node a acharia a partir de quem depende dele: primeiro o `node_modules` dentro do pacote que
 * pede (o `yaml-language-server` traz o `ajv` 8 aninhado), depois o de cima.
 */
function pastaDoPacote(nome, deQuem) {
  if (deQuem !== null) {
    const aninhada = join(deQuem, 'node_modules', ...nome.split('/'));
    if (existsSync(join(aninhada, 'package.json'))) return aninhada;
  }
  return join('node_modules', ...nome.split('/'));
}

function copiarLicencas(destino) {
  const pasta = join(destino, 'licencas');
  mkdirSync(pasta, { recursive: true });
  const vistos = new Set();
  const nomes = new Set();
  const visitar = (nome, deQuem) => {
    if (SUBSTITUIDOS.has(nome)) return;
    const raiz = pastaDoPacote(nome, deQuem);
    const pacote = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'));
    const chave = `${nome}@${pacote.version}`;
    if (vistos.has(chave)) return;
    vistos.add(chave);
    // A segunda versão do mesmo pacote (aninhada) leva a versão no nome do arquivo, para não sobrescrever a primeira.
    const arquivoDaLicenca = nomes.has(nome) ? chave : nome;
    nomes.add(nome);
    const licenca = readdirSync(raiz).find((arquivo) => /^licen[cs]e(\.(md|txt))?$/i.test(arquivo));
    if (licenca) cpSync(join(raiz, licenca), join(pasta, `${arquivoDaLicenca.replace('/', '__')}.txt`));
    for (const dependencia of Object.keys(pacote.dependencies ?? {})) visitar(dependencia, raiz);
  };
  for (const nome of EMBUTIDOS) visitar(nome, null);
  return [...vistos].sort();
}

/**
 * Servidores de terceiros (D-221, D-226): cada um numa pasta de `linguagem/`, com só os arquivos que o processo carrega, e o
 * hash de cada arquivo no inventário. `arquivos` diz, por pacote do npm, o que copiar (caminhos relativos ao pacote) para
 * `<pasta>/<destino>`; `proprios` são arquivos escritos pelo Mimic, copiados como estão.
 *
 * TypeScript e JavaScript (`ts`): o `typescript-language-server` (um arquivo só, sem dependências) e o `typescript` que vem
 * com o Mimic, que o modo restrito usa sempre (R-15.8, R-15.9). Do `typescript` vão só o tsserver, a biblioteca que ele
 * carrega, o vigia de pastas que ele roda no Windows e as declarações da biblioteca padrão: sem `tsc`, sem o instalador de
 * tipos (a aquisição de tipos fica desligada, R-15.9) e sem as traduções (as mensagens vêm em inglês, D-089 item 6).
 * `restrito/lib/tsserver.js` é o tsserver sem extensões (`src/servidores/ts/tsserver.cjs`); o `package.json` ao lado dele
 * leva a versão do `typescript`, que o servidor de linguagem lê de lá para saber o que o tsserver aceita.
 */
export const SERVIDORES_DE_TERCEIROS = [
  {
    id: 'ts',
    pasta: 'ts',
    pacotes: [
      { nome: 'typescript-language-server', destino: 'servidor', arquivos: ['package.json', 'LICENSE', 'lib/cli.mjs'] },
      {
        nome: 'typescript',
        destino: 'typescript',
        arquivos: ['package.json', 'LICENSE.txt', 'ThirdPartyNoticeText.txt', 'lib/tsserver.js', 'lib/_tsserver.js', 'lib/typescript.js', 'lib/watchGuard.js', /^lib\/lib(\.[a-z0-9.]+)?\.d\.ts$/],
      },
    ],
    proprios: [{ origem: 'src/servidores/ts/tsserver.cjs', destino: 'restrito/lib/tsserver.js' }],
    /** O `package.json` do tsserver restrito, com a versão do `typescript` copiado. */
    pacoteDoRestrito: () => ({ name: 'tsserver-restrito-do-mimic', private: true, version: versaoDe('typescript') }),
  },
  /**
   * TypeScript 7 (`ts7`, D-241): o compilador nativo do pacote da plataforma (`tsc.exe`, que também é o servidor de linguagem)
   * e as declarações da biblioteca padrão, que ele lê da pasta dele. Sem o pacote `typescript` 7: o lançador em Node só acha o
   * `tsc.exe` e o executa, e o Mimic executa o `tsc.exe` direto.
   */
  {
    id: 'ts7',
    pasta: 'ts7',
    pacotes: [
      {
        nome: '@typescript/typescript-win32-x64',
        destino: 'typescript',
        arquivos: ['package.json', 'LICENSE', 'NOTICE.txt', 'lib/tsc.exe', /^lib\/lib(\.[a-z0-9.]+)?\.d\.ts$/],
      },
    ],
    proprios: [],
  },
  /**
   * Python (`python`, D-240): o `basedpyright` (um arquivo só, feito pelo webpack, sem dependências) com o typeshed que ele
   * traz, só a biblioteca padrão (753 arquivos, 5 MB). Sem o `pyright.js` de linha de comando, sem os mapas de fonte e sem
   * os tipos de pacotes de terceiros do typeshed (`stubs/`, 18 MB e cerca de 4.600 arquivos, que passariam do teto de 1.000
   * arquivos conferidos por servidor).
   */
  {
    id: 'python',
    pasta: 'python',
    pacotes: [
      {
        nome: 'basedpyright',
        destino: 'servidor',
        arquivos: ['package.json', 'LICENSE.txt', 'langserver.index.js', 'dist/pyright-langserver.js', /^dist\/typeshed-fallback\/(LICENSE|commit\.txt|stdlib\/.+)$/],
      },
    ],
    proprios: [],
  },
  /**
   * Tailwind CSS (`tailwind`, D-246): o `@tailwindcss/language-server` (MIT) é um arquivo feito pelo esbuild com as
   * dependências dentro (a licença delas em `ThirdPartyNotices.txt`), mais o ajudante do `oxide` que ele cria por `fork` e o
   * vigia de arquivos nativo do Windows x64 (`watcher-KA56QUOV.node`, o que o arquivo carrega em `win32-x64`). Sem o servidor
   * de CSS dele e sem os vigias das outras plataformas.
   */
  {
    id: 'tailwind',
    pasta: 'tailwind',
    pacotes: [
      {
        nome: '@tailwindcss/language-server',
        destino: 'servidor',
        arquivos: ['package.json', 'LICENSE', 'ThirdPartyNotices.txt', 'bin/tailwindcss-language-server', 'bin/oxide-helper.js', 'bin/watcher-KA56QUOV.node'],
      },
    ],
    proprios: [],
  },
];

const versaoDe = (nome) => JSON.parse(readFileSync(join('node_modules', nome, 'package.json'), 'utf8')).version;
const licencaDe = (nome) => JSON.parse(readFileSync(join('node_modules', nome, 'package.json'), 'utf8')).license;

/** Os arquivos de um pacote que casam com a lista (texto exato ou expressão sobre o caminho com `/`). */
function arquivosDoPacote(nome, lista) {
  const raiz = join('node_modules', nome);
  const todos = [];
  const visitar = (relativo) => {
    for (const entrada of readdirSync(join(raiz, relativo), { withFileTypes: true })) {
      const caminho = relativo === '' ? entrada.name : `${relativo}/${entrada.name}`;
      if (entrada.isDirectory()) visitar(caminho);
      else todos.push(caminho);
    }
  };
  visitar('');
  const escolhidos = todos.filter((caminho) => lista.some((item) => (typeof item === 'string' ? item === caminho : item.test(caminho))));
  for (const item of lista) {
    if (typeof item === 'string' && !escolhidos.includes(item)) throw new Error(`${nome}: falta ${item}; nada foi copiado.`);
  }
  return escolhidos;
}

/** Copia um servidor de terceiros para `linguagem/<pasta>/` e devolve a entrada dele no inventário. */
function copiarTerceiro(destino, servidor) {
  const raiz = join(destino, servidor.pasta);
  const arquivos = {};
  const anotar = (relativo) => {
    arquivos[relativo] = sha256(join(raiz, ...relativo.split('/')));
  };
  const pacotes = {};
  for (const pacote of servidor.pacotes) {
    for (const relativo of arquivosDoPacote(pacote.nome, pacote.arquivos)) {
      const alvo = join(raiz, pacote.destino, ...relativo.split('/'));
      mkdirSync(dirname(alvo), { recursive: true });
      cpSync(join('node_modules', pacote.nome, ...relativo.split('/')), alvo);
      anotar(`${pacote.destino}/${relativo}`);
    }
    pacotes[pacote.nome] = { versao: versaoDe(pacote.nome), licenca: licencaDe(pacote.nome) };
  }
  for (const proprio of servidor.proprios) {
    const alvo = join(raiz, ...proprio.destino.split('/'));
    mkdirSync(dirname(alvo), { recursive: true });
    cpSync(proprio.origem, alvo);
    anotar(proprio.destino);
  }
  if (servidor.pacoteDoRestrito) {
    const pacoteDoRestrito = join(raiz, 'restrito', 'package.json');
    mkdirSync(dirname(pacoteDoRestrito), { recursive: true });
    writeFileSync(pacoteDoRestrito, `${JSON.stringify(servidor.pacoteDoRestrito(), null, 2)}\n`);
    anotar('restrito/package.json');
  }
  return { pasta: servidor.pasta, pacotes, arquivos };
}

/** O plugin do vite que troca o trecho de cada arquivo de `embutir` pelos bytes do binário, em base64. */
function embutirBinarios(embutir) {
  const alvos = embutir.map((item) => ({ ...item, arquivo: resolve(item.arquivo).replaceAll('\\', '/') }));
  return {
    name: 'mimic-embutir-binarios',
    enforce: 'pre',
    transform(codigo, id) {
      const caminho = id.split('?')[0].replaceAll('\\', '/');
      const alvo = alvos.find((item) => item.arquivo === caminho);
      if (!alvo) return null;
      let novo = codigo;
      for (const troca of alvo.trocas) {
        const encontrado = typeof troca.de === 'string' ? novo.includes(troca.de) : troca.de.test(novo);
        if (!encontrado) throw new Error(`${alvo.arquivo}: o trecho a trocar não existe mais; nada foi gerado.`);
        const bytes = `Buffer.from("${readFileSync(troca.binario).toString('base64')}", "base64")`;
        novo = novo.replace(troca.de, () => troca.por.replace('@@BYTES@@', bytes));
      }
      return { code: novo, map: null };
    },
  };
}

export async function construirServidores(pastaDoBuild) {
  const destino = join(resolve(pastaDoBuild), 'linguagem');
  rmSync(destino, { recursive: true, force: true });
  mkdirSync(destino, { recursive: true });
  // O vite só é carregado aqui: o build.mjs importa este módulo antes da verificação dos ícones, que roda sem dependências.
  const { build } = await import('vite');

  for (const servidor of SERVIDORES_PROPRIOS) {
    await build({
      configFile: false,
      logLevel: 'warn',
      // Tudo dentro do arquivo: no pacote não há `node_modules` ao lado do servidor.
      ssr: { noExternal: true },
      resolve: { alias: Object.fromEntries(Object.entries(servidor.apelidos ?? {}).map(([pacote, arquivo]) => [pacote, resolve(arquivo)])) },
      plugins: servidor.embutir ? [embutirBinarios(servidor.embutir)] : [],
      build: {
        ssr: resolve(servidor.entrada),
        outDir: destino,
        emptyOutDir: false,
        target: 'node24',
        minify: false,
        sourcemap: false,
        rollupOptions: { output: { format: "cjs", entryFileNames: servidor.arquivo, codeSplitting: false } },
      },
    });
  }

  if (sha256(NODE_EMBUTIDO) !== SHA256_OFICIAL_DO_NODE) throw new Error('o node.exe de node-win-x64 não tem o hash oficial da versão fixada; nada foi copiado.');
  cpSync(NODE_EMBUTIDO, join(destino, 'node.exe'));
  const versaoDoNode = JSON.parse(readFileSync(join('node_modules', 'node-win-x64', 'package.json'), 'utf8')).version;
  const inventario = {
    node: { arquivo: 'node.exe', versao: versaoDoNode, origem: 'npm:node-win-x64', licenca: 'MIT', sha256: sha256(join(destino, 'node.exe')) },
    servidores: Object.fromEntries(SERVIDORES_PROPRIOS.map((s) => [s.id, { arquivo: s.arquivo, origem: s.entrada, licenca: s.licenca ?? 'MIT', sha256: sha256(join(destino, s.arquivo)) }])),
    terceiros: Object.fromEntries(SERVIDORES_DE_TERCEIROS.map((s) => [s.id, copiarTerceiro(destino, s)])),
    // Só informativo: o principal não lê este campo. O texto da licença do próprio Node ainda falta (D-221).
    embutidos: copiarLicencas(destino),
  };
  writeFileSync(join(destino, 'inventario.json'), `${JSON.stringify(inventario, null, 2)}\n`);
  return inventario;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const pasta = process.argv[2];
  if (!pasta) {
    console.error('uso: node scripts/build-servidores.mjs <pasta-do-build>');
    process.exit(2);
  }
  const inventario = await construirServidores(pasta);
  console.log(`linguagem/ pronta em ${pasta}: node ${inventario.node.versao}, servidores ${[...Object.keys(inventario.servidores), ...Object.keys(inventario.terceiros)].join(', ')}.`);
}
