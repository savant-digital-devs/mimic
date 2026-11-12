// Cerca de IPC: só os módulos abaixo falam com o Electron por canal (ipcMain, ipcRenderer, contextBridge, portas
// MessageChannelMain, webContents.ipc/send/postMessage). Todo o resto passa pelo contrato (src/compartilhado/canais.ts):
// o registro valida remetente, tamanho e esquema, e o inventário (docs/produto/canais.md) lista o canal.
// A mesma lista alimenta a regra de lint (eslint.config.js) e o teste meta (testes/meta/cerca-de-ipc.test.ts).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Caminhos a partir da raiz do repositório. */
export const ARQUIVOS_DO_CONTRATO = [
  // Registro dos canais no principal (ipcMain, webContents.send/postMessage).
  'src/principal/canais/principal.ts',
  // API gerada da interface (ipcRenderer, contextBridge) e a ponte de teste, que só existe no artefato de teste.
  'src/preload/index.ts',
  'src/preload/ponte-teste.ts',
  // Cria o MessageChannelMain das portas de terminal (entregues à interface pelo canal terminais.pedirPorta).
  'src/principal/terminais/supervisor.ts',
];

const MARCAS = [
  ['ipcMain', /\bipcMain\b/],
  ['ipcRenderer', /\bipcRenderer\b/],
  ['contextBridge', /\bcontextBridge\b/],
  ['MessageChannelMain', /\bMessageChannelMain\b/],
  ['webContents.ipc', /\bwebContents\.ipc\b/],
  ['webContents.send', /\bwebContents\.send\b/],
  ['webContents.postMessage', /\bwebContents\.postMessage\b/],
];

/** Tira os comentários (uma menção em comentário não é uso). `//` só conta no começo da linha ou depois de espaço (não em `app://`). */
function semComentarios(texto) {
  return texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

/** As marcas de IPC que o arquivo usa. */
export function usosDeIpcEm(arquivo) {
  const texto = semComentarios(readFileSync(arquivo, 'utf8'));
  return MARCAS.filter(([, padrao]) => padrao.test(texto)).map(([nome]) => nome);
}

function arquivosDe(pasta) {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((entrada) => {
    const caminho = join(pasta, entrada.name);
    if (entrada.isDirectory()) return arquivosDe(caminho);
    return /\.(ts|tsx|mts|cts|js|mjs|cjs)$/.test(entrada.name) && !/\.test\.(ts|tsx)$/.test(entrada.name) ? [caminho] : [];
  });
}

/**
 * Varre `raiz` e devolve `{ arquivo, usos }` para cada arquivo (caminho relativo a `raiz`, com `/`) que usa IPC e não está em
 * `permitidos` (caminhos relativos a `raiz`).
 */
export function varrerUsosDeIpc(raiz, permitidos) {
  const liberados = new Set(permitidos);
  const achados = [];
  for (const arquivo of arquivosDe(raiz)) {
    const nome = relative(raiz, arquivo).replaceAll('\\', '/');
    if (liberados.has(nome)) continue;
    const usos = usosDeIpcEm(arquivo);
    if (usos.length > 0) achados.push({ arquivo: nome, usos });
  }
  return achados;
}
