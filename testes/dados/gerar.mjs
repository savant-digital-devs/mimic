import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync, lstatSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Geradores dos projetos de teste (parte A da tarefa 14 do plano 01, D-111): `basico` e `hostil`. Nada aqui lê ou grava fora
// da pasta recebida (e, só para o registro do que não é gerável, em saida/). Os demais tipos (estados, grande, markdown, git:*) são da parte B.

/** Prefixo que o Windows exige para caminhos acima de 260 caracteres. */
export const comPrefixoLongo = (caminho) => (caminho.startsWith('\\\\?\\') ? caminho : `\\\\?\\${resolve(caminho)}`);

function gravar(pasta, relativo, conteudo = '') {
  const destino = join(pasta, relativo);
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, conteudo);
}

// ---------------------------------------------------------------------------------------------------------------- básico

/** Um arquivo por linguagem de R-03.2 (12), dentro de `linguagens/`. */
export const ARQUIVOS_DE_LINGUAGEM = [
  'linguagens/exemplo.ts',
  'linguagens/exemplo.js',
  'linguagens/Exemplo.tsx',
  'linguagens/exemplo.json',
  'linguagens/exemplo.html',
  'linguagens/exemplo.css',
  'linguagens/exemplo.md',
  'linguagens/exemplo.sql',
  'linguagens/exemplo.yaml',
  'linguagens/exemplo.py',
  'linguagens/exemplo.sh',
  'linguagens/exemplo.ps1',
];

/** Um arquivo por linha da tabela de ícones de R-02.7 (mais a imagem em SVG e o genérico), na raiz. */
export const ARQUIVOS_DE_ICONE = [
  'App.jsx', // react
  'App.tsx', // react-ts
  'main.ts', // typescript
  'main.js', // javascript
  'dados.json', // json
  'index.html', // html
  'estilo.css', // css
  'notas.md', // markdown
  'consulta.sql', // sql
  'config.yml', // yaml
  'script.py', // python
  'build.sh', // shell
  'rodar.ps1', // powershell
  'package.json', // npm
  'vite.config.ts', // vite
  'tsconfig.json', // tsconfig
  '.gitattributes', // git
  '.env', // env
  '.env.local', // env
  'Dockerfile', // docker
  'docker-compose.yml', // docker
  'README.md', // leia-me
  'imagem.png', // imagem
  'imagem.svg', // imagem
  'notas.xyz', // genérico
];

export const PASTAS_BASICO = ['Ábaco', 'Beta', 'zebra', 'linguagens', 'src', 'vazia'];

// PNG de 1 x 1 pixel.
const PNG_MINIMO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==', 'base64');

const CONTEUDO_DE_LINGUAGEM = {
  ts: 'export const soma = (a: number, b: number): number => a + b;\n',
  js: "export const soma = (a, b) => a + b;\n",
  tsx: 'export function Exemplo() {\n\treturn <p>Olá, 😀</p>;\n}\n',
  json: '{ "nome": "exemplo", "valores": [1, 2, 3] }\n',
  html: '<!doctype html>\n<html lang="pt-BR"><body><h1>Exemplo</h1></body></html>\n',
  css: 'body { margin: 0; color: #333; }\n',
  md: '# Exemplo\n\nTexto com **negrito** e `código`.\n',
  sql: 'SELECT id, nome FROM clientes WHERE ativo = 1 ORDER BY nome;\n',
  yaml: 'nome: exemplo\nitens:\n  - um\n  - dois\n',
  py: 'def soma(a, b):\n    return a + b\n',
  sh: '#!/bin/sh\necho "olá"\n',
  ps1: 'Write-Output "olá"\n',
};

/** Projeto "básico": item 1 da Parte 4 da auditoria de QA. */
export function gerarBasico(pasta, { somenteLeitura = false } = {}) {
  mkdirSync(pasta, { recursive: true });
  for (const p of PASTAS_BASICO) mkdirSync(join(pasta, p), { recursive: true });

  // Ordenação: caixa mista, acentos e números (R-02.1).
  for (const nome of ['alfa.txt', 'Zeta.txt', 'Arquivo1.txt', 'arquivo2.txt', 'arquivo10.txt', 'árvore.txt', 'arvore.txt']) gravar(pasta, nome, `${nome}\n`);
  gravar(pasta, 'src/index.ts', 'export {};\n');
  gravar(pasta, 'Ábaco/conta.txt', 'ábaco\n');

  // .git (só a estrutura que o Mimic precisa para reconhecer o repositório; os repositórios de verdade são da parte B).
  gravar(pasta, '.git/HEAD', 'ref: refs/heads/main\n');
  gravar(pasta, '.git/config', '[core]\n\trepositoryformatversion = 0\n');
  mkdirSync(join(pasta, '.git', 'refs', 'heads'), { recursive: true });

  // Arquivo ignorado pelo git e arquivo oculto de verdade (atributo H do Windows).
  gravar(pasta, '.gitignore', 'ignorado.log\nnode_modules/\n');
  gravar(pasta, 'ignorado.log', 'não entra no git\n');
  gravar(pasta, 'oculto.txt', 'oculto\n');
  execFileSync('attrib', ['+H', join(pasta, 'oculto.txt')]);

  for (const arquivo of ARQUIVOS_DE_LINGUAGEM) {
    const extensao = arquivo.split('.').at(-1);
    gravar(pasta, arquivo, CONTEUDO_DE_LINGUAGEM[extensao === 'yaml' ? 'yaml' : extensao] ?? '\n');
  }
  for (const arquivo of ARQUIVOS_DE_ICONE) {
    if (existsSync(join(pasta, arquivo))) continue;
    if (arquivo === 'imagem.png') writeFileSync(join(pasta, arquivo), PNG_MINIMO);
    else if (arquivo === 'imagem.svg') gravar(pasta, arquivo, '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>\n');
    else if (arquivo === 'package.json') gravar(pasta, arquivo, '{ "name": "exemplo", "version": "1.0.0", "private": true }\n');
    else if (arquivo === 'tsconfig.json') gravar(pasta, arquivo, '{ "compilerOptions": { "strict": true } }\n');
    else gravar(pasta, arquivo, `${arquivo}\n`);
  }

  if (somenteLeitura) marcarSomenteLeitura(pasta, true);
}

/** Liga ou desliga o atributo somente leitura de todos os arquivos (sem seguir links). */
export function marcarSomenteLeitura(pasta, ligado) {
  for (const entrada of readdirSync(pasta, { withFileTypes: true })) {
    const caminho = join(pasta, entrada.name);
    if (entrada.isSymbolicLink()) continue;
    if (entrada.isDirectory()) marcarSomenteLeitura(caminho, ligado);
    else chmodSync(caminho, ligado ? 0o444 : 0o666);
  }
}

// ----------------------------------------------------------------------------------------------------------------- hostil

/** Nome da pasta do projeto hostil: espaço, acento, #, %, &, colchetes, aspas simples e emoji. */
export const NOME_DA_PASTA_HOSTIL = "hóstil #1 %20 & [x] d'água 😀";

/**
 * Nomes do corpus hostil na raiz do projeto: terminados em `.txt` são arquivos, os demais pastas. `<` e `>` não são criáveis
 * no NTFS; o corpus usa o texto `&lt;img onerror&gt;` (como na auditoria), que a interface também precisa mostrar como texto.
 */
export const NOMES_HOSTIS = [
  'com espaço.txt',
  'acentuação ãéîõü.txt',
  'hash#.txt',
  'porcento%20.txt',
  'e&comercial.txt',
  'colchetes[1].txt',
  "aspas'simples.txt",
  'emoji😀.txt',
  '&lt;img onerror&gt;.txt',
  'pasta com espaço',
  "pasta d'água [x] #1 %20 & 😀",
  '&lt;img onerror&gt;',
  '.pasta-com-ponto',
];

/** D-109: nome longo (mais de 200 caracteres) e nomes sem grafema visível ou com marca de direção. */
export const NOMES_INVISIVEIS = [`nome-muito-longo-${'abcdefghij'.repeat(20)}.txt`, '​​​', '​​.txt', 'direcao‮txt.exe.txt', '‮‬'];

/** Segmentos da cadeia de pastas que leva o caminho de `fundo.txt` a mais de 260 caracteres. */
export function segmentosDoCaminhoLongo() {
  return ['caminho-longo', ...Array.from({ length: 6 }, (_, i) => `segmento-${i + 1}-${'x'.repeat(40)}`)];
}

const CRLF_COM_BOM = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('linha 1\r\nlinha 2\r\nlinha 3\r\n', 'utf8')]);

/**
 * Projeto "hostil": item 4 da Parte 4 da auditoria de QA. `base` é uma pasta própria do chamador: a pasta do projeto fica em
 * `<base>\<NOME_DA_PASTA_HOSTIL>` e o alvo da junção para fora em `<base>\fora`, de modo que apagar `base` apaga tudo.
 */
export function gerarHostil(base) {
  const pasta = join(base, NOME_DA_PASTA_HOSTIL);
  mkdirSync(pasta, { recursive: true });
  for (const nome of [...NOMES_HOSTIS, ...NOMES_INVISIVEIS]) {
    if (nome.endsWith('.txt')) gravar(pasta, nome, `${nome}\n`);
    else mkdirSync(join(pasta, nome), { recursive: true });
  }
  writeFileSync(join(pasta, 'crlf-com-bom.txt'), CRLF_COM_BOM);

  mkdirSync(comPrefixoLongo(join(pasta, ...segmentosDoCaminhoLongo())), { recursive: true });
  writeFileSync(comPrefixoLongo(join(pasta, ...segmentosDoCaminhoLongo(), 'fundo.txt')), 'no fundo\n');

  gravar(pasta, 'alvo-interno/dentro.txt', 'dentro\n');
  symlinkSync(join(pasta, 'alvo-interno'), join(pasta, 'juncao-para-dentro'), 'junction');
  gravar(base, 'fora/de-fora.txt', 'de fora\n');
  symlinkSync(join(base, 'fora'), join(pasta, 'juncao-para-fora'), 'junction');
  mkdirSync(join(pasta, 'ciclo'), { recursive: true });
  symlinkSync(pasta, join(pasta, 'ciclo', 'volta'), 'junction');

  if (consegueLinkDeArquivo(base)) {
    gravar(pasta, 'alvo-do-link.txt', 'alvo\n');
    symlinkSync(join(pasta, 'alvo-do-link.txt'), join(pasta, 'link-de-arquivo.txt'), 'file');
  }
  return pasta;
}

function acharLinks(pasta, achados) {
  let entradas;
  try {
    entradas = readdirSync(comPrefixoLongo(pasta), { withFileTypes: true });
  } catch {
    return achados; // Pasta inexistente.
  }
  for (const entrada of entradas) {
    const caminho = join(pasta, entrada.name);
    if (entrada.isSymbolicLink()) achados.push(caminho);
    else if (entrada.isDirectory()) acharLinks(caminho, achados);
  }
  return achados;
}

/**
 * Desfaz todas as junções e links da árvore (os do gerador e os que o teste acrescentar) antes de apagar, sem atravessar
 * nenhuma. Lança se alguma continuar existindo, para que nenhuma remoção a seguir chegue a uma pasta de fora.
 */
export function removerJuncoes(pasta) {
  const links = acharLinks(pasta, []);
  for (const caminho of links) {
    try {
      rmSync(caminho, { recursive: false, force: true });
    } catch {
      // A conferência abaixo decide.
    }
  }
  const restantes = links.filter((caminho) => {
    try {
      return lstatSync(caminho).isSymbolicLink();
    } catch {
      return false;
    }
  });
  if (restantes.length > 0) throw new Error(`Não foi possível remover ${restantes.length} junção(ões) antes de apagar; apagar seguiria para fora da pasta.`);
}

// ----------------------------------------------------------------------------------------------------- o que não é gerável

/** Link simbólico de arquivo exige Modo de desenvolvedor ou administrador no Windows; testa criando um de verdade. */
export function consegueLinkDeArquivo(base) {
  const alvo = join(base, '.teste-link-alvo');
  const link = join(base, '.teste-link');
  try {
    mkdirSync(base, { recursive: true });
    writeFileSync(alvo, '');
    symlinkSync(alvo, link, 'file');
    return true;
  } catch {
    return false;
  } finally {
    rmSync(link, { force: true });
    rmSync(alvo, { force: true });
  }
}

/** Onde o gerador registra o que não deu para gerar nesta máquina (saida/ é ignorada pelo git; o README versionado fica estático). */
export const ARQUIVO_NAO_GERADO = resolve('saida', 'dados-nao-gerados.md');

/**
 * Grava em `saida/dados-nao-gerados.md` o que não deu para gerar nesta máquina. Só grava se o conteúdo mudou, por arquivo
 * temporário e renomeação, para que trabalhadores paralelos nunca leiam um arquivo pela metade.
 * `base` é uma pasta temporária onde o teste de capacidade pode criar arquivos.
 */
export function registrarNaoGerado(base) {
  const faltas = [];
  if (!consegueLinkDeArquivo(base)) faltas.push('- link simbólico de arquivo (`link-de-arquivo.txt` no projeto `hostil`): a conta não tem permissão para criar; o item fica fora do projeto gerado.');
  const texto = `# Não gerável nesta máquina\n\n${faltas.length > 0 ? faltas.join('\n') : '- Nada além das limitações fixas do README: tudo o que o gerador tenta foi gerado nesta máquina. (Testado: link simbólico de arquivo.)'}\n`;
  mkdirSync(dirname(ARQUIVO_NAO_GERADO), { recursive: true });
  if (existsSync(ARQUIVO_NAO_GERADO) && readFileSync(ARQUIVO_NAO_GERADO, 'utf8') === texto) return;
  const temporario = `${ARQUIVO_NAO_GERADO}.${process.pid}.tmp`;
  writeFileSync(temporario, texto);
  renameSync(temporario, ARQUIVO_NAO_GERADO);
}

// Uso direto: `node testes/dados/gerar.mjs basico|hostil <pasta>`.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [tipo, destino] = process.argv.slice(2);
  if (!destino || (tipo !== 'basico' && tipo !== 'hostil')) {
    console.error('Uso: node testes/dados/gerar.mjs basico|hostil <pasta-vazia>');
    process.exit(2);
  }
  if (tipo === 'basico') gerarBasico(resolve(destino));
  else gerarHostil(resolve(destino));
  console.log(`Gerado "${tipo}" em ${resolve(destino)}`);
}
