import { join } from 'node:path';
import { BrowserWindow, Menu, nativeImage } from 'electron';
import { enderecoDesenvolvimento } from './endereco-desenvolvimento';

/** Recarregar e ferramentas de desenvolvedor: só no artefato de teste ou com o aplicativo não empacotado. */
const ferramentasDeDesenvolvimento = __MIMIC_TESTE__ || __MIMIC_DEV__;

/** Ícone do aplicativo (D-073), copiado para recursos/ ao lado do build pelo script de build. */
const CAMINHO_DO_ICONE = join(__dirname, '../recursos/mimic.ico');

export const RAIZ_DA_INTERFACE = join(__dirname, '../interface');

/** Cria a janela principal: isolada, sem Node na interface, com a interface vinda de app://bundle/. */
export function criarJanela(): BrowserWindow {
  Menu.setApplicationMenu(
    ferramentasDeDesenvolvimento
      ? Menu.buildFromTemplate([{ label: 'Desenvolvimento', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }] }])
      : null,
  );

  const icone = nativeImage.createFromPath(CAMINHO_DO_ICONE);
  const janela = new BrowserWindow({
    ...(icone.isEmpty() ? {} : { icon: icone }),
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
      // Minimizada ou oculta, a janela continua processando a saída dos terminais: com a limitação ligada o Chromium
      // atrasa os temporizadores do xterm, a confirmação de leitura não sai e a contrapressão deixa o terminal parado.
      backgroundThrottling: false,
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
