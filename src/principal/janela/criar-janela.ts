import { join } from 'node:path';
import { app, BrowserWindow, Menu } from 'electron';
import { enderecoDesenvolvimento } from './endereco-desenvolvimento';

/** Recarregar e ferramentas de desenvolvedor: só no artefato de teste ou com o aplicativo não empacotado. */
const ferramentasDeDesenvolvimento = __MIMIC_TESTE__ || !app.isPackaged;

export const RAIZ_DA_INTERFACE = join(__dirname, '../interface');

/** Cria a janela principal: isolada, sem Node na interface, com a interface vinda de app://bundle/. */
export function criarJanela(): BrowserWindow {
  Menu.setApplicationMenu(
    ferramentasDeDesenvolvimento
      ? Menu.buildFromTemplate([{ label: 'Desenvolvimento', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }] }])
      : null,
  );

  const janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 500,
    title: 'Mimic',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webviewTag: false,
      devTools: ferramentasDeDesenvolvimento,
    },
  });
  janela.once('ready-to-show', () => janela.show());

  janela.loadURL(enderecoDesenvolvimento() ?? 'app://bundle/index.html').catch((erro: unknown) => {
    // Navegação interrompida (ERR_ABORTED) acontece ao fechar a janela durante a carga; o resto é falha real.
    if ((erro as { code?: string }).code !== 'ERR_ABORTED') console.error('Falha ao carregar a interface:', erro);
  });
  return janela;
}
