// Cerca de IPC: só os módulos abaixo falam com o Electron por canal, e cada um só com as marcas que de fato usa
// (ipcMain, ipcRenderer, contextBridge, MessageChannelMain, `.ipc` de qualquer objeto, `webContents.send/postMessage`).
// Todo o resto passa pelo contrato (src/compartilhado/canais.ts): o registro valida remetente, tamanho e esquema, e o
// inventário (docs/produto/canais.md) lista o canal. A mesma tabela alimenta a regra de lint (eslint.config.js) e o teste
// meta (testes/meta/cerca-de-ipc.test.ts). A varredura lê a árvore sintática do TypeScript (não o texto): comentários e
// textos entre aspas não contam, e apelidos por desestruturação ou `import * as` são pegos.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

/**
 * Liberação por arquivo E por marca (caminhos a partir da raiz do repositório). Um arquivo só pode usar as marcas listadas.
 */
export const LIBERACOES = {
  // Registra os canais no ipcMain (a ligação do registro com o Electron).
  'src/principal/canais/principal.ts': ['ipcMain'],
  // O registro recebe o `ipc` por dependência e chama `ipc.handle` (testável sem Electron).
  'src/principal/canais/registrar.ts': ['ipc'],
  // API gerada da interface.
  'src/preload/index.ts': ['ipcRenderer', 'contextBridge'],
  // Ponte de teste: só existe no artefato de teste.
  'src/preload/ponte-teste.ts': ['contextBridge'],
  // Cria o MessageChannelMain das portas de terminal (entregues à interface pelo canal terminais.pedirPorta).
  'src/principal/terminais/supervisor.ts': ['MessageChannelMain'],
};

export const ARQUIVOS_DO_CONTRATO = Object.keys(LIBERACOES);

/** Nomes que, em qualquer posição do código, são uso da marca de mesmo nome. */
const NOMES_DE_MARCA = ['ipcMain', 'ipcRenderer', 'contextBridge', 'MessageChannelMain'];
const OBJETOS_DE_ENVIO = ['webContents', 'sender', 'mainFrame'];
const MARCAS_DE_ENVIO = { send: 'webContents.send', postMessage: 'webContents.postMessage' };

/** Todas as marcas, com os seletores do ESLint (`no-restricted-syntax`) que as acusam. */
export const MARCAS_DE_IPC = {
  ipcMain: { seletores: ["Identifier[name='ipcMain']", "MemberExpression[computed=true] > Literal[value='ipcMain']"] },
  ipcRenderer: { seletores: ["Identifier[name='ipcRenderer']", "MemberExpression[computed=true] > Literal[value='ipcRenderer']"] },
  contextBridge: { seletores: ["Identifier[name='contextBridge']", "MemberExpression[computed=true] > Literal[value='contextBridge']"] },
  MessageChannelMain: { seletores: ["Identifier[name='MessageChannelMain']", "MemberExpression[computed=true] > Literal[value='MessageChannelMain']"] },
  // `.ipc` de QUALQUER objeto (WebContents, WebFrameMain, apelidos): é por onde nasce `handle`/`on`/`once`.
  ipc: { seletores: ["MemberExpression[property.name='ipc']", "MemberExpression[computed=true][property.value='ipc']", "ObjectPattern > Property[key.name='ipc']"] },
  'webContents.send': {
    seletores: [
      `CallExpression[callee.property.name='send'][callee.object.name=/^(${OBJETOS_DE_ENVIO.join('|')})$/]`,
      `CallExpression[callee.property.name='send'][callee.object.property.name=/^(${OBJETOS_DE_ENVIO.join('|')})$/]`,
      `CallExpression[callee.computed=true][callee.property.value='send'][callee.object.property.name=/^(${OBJETOS_DE_ENVIO.join('|')})$/]`,
    ],
  },
  'webContents.postMessage': {
    seletores: [
      `CallExpression[callee.property.name='postMessage'][callee.object.name=/^(${OBJETOS_DE_ENVIO.join('|')})$/]`,
      `CallExpression[callee.property.name='postMessage'][callee.object.property.name=/^(${OBJETOS_DE_ENVIO.join('|')})$/]`,
      `CallExpression[callee.computed=true][callee.property.value='postMessage'][callee.object.property.name=/^(${OBJETOS_DE_ENVIO.join('|')})$/]`,
    ],
  },
};

function nomeDoMembro(no) {
  if (ts.isPropertyAccessExpression(no)) return no.name.text;
  if (ts.isElementAccessExpression(no) && (ts.isStringLiteral(no.argumentExpression) || ts.isNoSubstitutionTemplateLiteral(no.argumentExpression))) {
    return no.argumentExpression.text;
  }
  return undefined;
}

function nomeDoObjeto(no) {
  if (ts.isIdentifier(no)) return no.text;
  return nomeDoMembro(no);
}

/** As marcas de IPC que o texto de código usa (pela árvore sintática). */
export function usosDeIpcNoTexto(texto, nomeDoArquivo = 'amostra.ts') {
  const tipo = nomeDoArquivo.endsWith('.tsx') ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(nomeDoArquivo) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const fonte = ts.createSourceFile(nomeDoArquivo, texto, ts.ScriptTarget.Latest, true, tipo);
  const usos = new Set();
  const visitar = (no) => {
    if (ts.isIdentifier(no) && NOMES_DE_MARCA.includes(no.text)) usos.add(no.text);
    if ((ts.isStringLiteral(no) || ts.isNoSubstitutionTemplateLiteral(no)) && NOMES_DE_MARCA.includes(no.text) && no.parent && ts.isElementAccessExpression(no.parent)) {
      usos.add(no.text);
    }
    if ((ts.isPropertyAccessExpression(no) || ts.isElementAccessExpression(no)) && nomeDoMembro(no) === 'ipc') usos.add('ipc');
    // const { ipc } = webContents
    if (ts.isBindingElement(no) && (no.propertyName ?? no.name).text === 'ipc') usos.add('ipc');
    if (ts.isCallExpression(no)) {
      const metodo = nomeDoMembro(no.expression);
      if (metodo in MARCAS_DE_ENVIO && (ts.isPropertyAccessExpression(no.expression) || ts.isElementAccessExpression(no.expression))) {
        const objeto = nomeDoObjeto(no.expression.expression);
        if (objeto !== undefined && OBJETOS_DE_ENVIO.includes(objeto)) usos.add(MARCAS_DE_ENVIO[metodo]);
      }
    }
    ts.forEachChild(no, visitar);
  };
  visitar(fonte);
  return [...usos].sort();
}

/** As marcas de IPC que o arquivo usa. */
export function usosDeIpcEm(arquivo) {
  return usosDeIpcNoTexto(readFileSync(arquivo, 'utf8'), arquivo);
}

function arquivosDe(pasta) {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(pasta, entrada.name);
    if (entrada.isDirectory()) return arquivosDe(caminho);
    return /\.(ts|tsx|mts|cts|js|mjs|cjs)$/.test(entrada.name) && !/\.test\.(ts|tsx)$/.test(entrada.name) ? [caminho] : [];
  });
}

/**
 * Varre `raiz` e devolve `{ arquivo, usos }` para cada arquivo (caminho relativo a `raiz`, com `/`) que usa marca de IPC sem
 * liberação. `liberacoes` mapeia caminho relativo a `raiz` -> marcas liberadas; só as marcas fora da liberação são devolvidas.
 */
export function varrerUsosDeIpc(raiz, liberacoes) {
  const achados = [];
  for (const arquivo of arquivosDe(raiz)) {
    const nome = relative(raiz, arquivo).replaceAll('\\', '/');
    const liberadas = new Set(liberacoes[nome] ?? []);
    const usos = usosDeIpcEm(arquivo).filter((marca) => !liberadas.has(marca));
    if (usos.length > 0) achados.push({ arquivo: nome, usos });
  }
  return achados;
}
