// Monta a pasta `linguagem/` de um build (D-214): o `node.exe` oficial embutido, os servidores de linguagem escritos pelo
// Mimic (cada um num arquivo só, com as dependências dentro), os de terceiros (cada um na sua pasta, só com o que o processo
// carrega) e o `inventario.json` com o hash de cada arquivo, que o
// principal confere antes de iniciar qualquer servidor (R-15.4). A pasta fica fora do asar no pacote (scripts/empacotar.mjs):
// o `node.exe` de fora não lê de dentro dele.
// Uso direto: node scripts/build-servidores.mjs <pasta-do-build>
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Servidores próprios: o arquivo de entrada e o nome do arquivo gerado. Servidor novo escrito pelo Mimic entra aqui. */
export const SERVIDORES_PROPRIOS = [{ id: 'web', entrada: 'src/servidores/web/index.ts', arquivo: 'web.cjs' }];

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
const EMBUTIDOS = ['vscode-css-languageservice', 'vscode-html-languageservice', 'vscode-json-languageservice', 'vscode-languageserver', 'vscode-languageserver-textdocument'];

function copiarLicencas(destino) {
  const pasta = join(destino, 'licencas');
  mkdirSync(pasta, { recursive: true });
  const vistos = new Set();
  const visitar = (nome) => {
    if (vistos.has(nome)) return;
    vistos.add(nome);
    const raiz = join('node_modules', ...nome.split('/'));
    const pacote = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'));
    const licenca = readdirSync(raiz).find((arquivo) => /^licen[cs]e(\.(md|txt))?$/i.test(arquivo));
    if (licenca) cpSync(join(raiz, licenca), join(pasta, `${nome.replace('/', '__')}.txt`));
    for (const dependencia of Object.keys(pacote.dependencies ?? {})) visitar(dependencia);
  };
  EMBUTIDOS.forEach(visitar);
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
  const pacoteDoRestrito = join(raiz, 'restrito', 'package.json');
  writeFileSync(pacoteDoRestrito, `${JSON.stringify(servidor.pacoteDoRestrito(), null, 2)}\n`);
  anotar('restrito/package.json');
  return { pasta: servidor.pasta, pacotes, arquivos };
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
    servidores: Object.fromEntries(SERVIDORES_PROPRIOS.map((s) => [s.id, { arquivo: s.arquivo, origem: s.entrada, licenca: 'MIT', sha256: sha256(join(destino, s.arquivo)) }])),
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
