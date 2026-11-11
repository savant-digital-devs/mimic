import { join } from 'node:path';
import { app, BrowserWindow } from 'electron';

// Pasta de dados redirecionada antes do `ready`. O redirecionamento completo por ambiente é da tarefa 10;
// aqui só vale a variável MIMIC_PASTA_DADOS, usada pelos testes.
const pastaDados = process.env.MIMIC_PASTA_DADOS;
if (pastaDados) {
  app.setPath('userData', pastaDados);
  app.setPath('sessionData', join(pastaDados, 'sessao'));
  app.setPath('crashDumps', join(pastaDados, 'quedas'));
}

// Em desenvolvimento o electron-vite serve a interface por esta variável; num build empacotado ela é ignorada.
const enderecoDesenvolvimento = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;

function criarJanela(): BrowserWindow {
  const janela = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 500,
    title: 'Mimic',
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  janela.once('ready-to-show', () => janela.show());

  if (enderecoDesenvolvimento) {
    void janela.loadURL(enderecoDesenvolvimento);
  } else {
    void janela.loadFile(join(__dirname, '../interface/index.html'));
  }
  return janela;
}

void app.whenReady().then(() => {
  criarJanela();
});

app.on('window-all-closed', () => {
  app.quit();
});
