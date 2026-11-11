import { join } from 'node:path';
import { app, BrowserWindow, Menu } from 'electron';

/** Recarregar e ferramentas de desenvolvedor: só no artefato de teste ou com o aplicativo não empacotado. */
const ferramentasDeDesenvolvimento = __MIMIC_TESTE__ || !app.isPackaged;

// Em desenvolvimento o electron-vite serve a interface por esta variável; num build empacotado ela é ignorada.
const enderecoDesenvolvimento = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;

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

  void janela.loadURL(enderecoDesenvolvimento ?? 'app://bundle/index.html');
  return janela;
}
