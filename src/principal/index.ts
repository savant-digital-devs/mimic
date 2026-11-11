import { join } from 'node:path';
import { app } from 'electron';
import { instalarBloqueios } from './janela/bloqueios';
import { criarJanela, RAIZ_DA_INTERFACE } from './janela/criar-janela';
import { declararEsquemaApp, registrarProtocoloApp } from './janela/protocolo-app';

// Pasta de dados redirecionada antes do `ready`. O redirecionamento completo por ambiente é da tarefa 10;
// aqui: MIMIC_PASTA_DADOS (testes) e, em desenvolvimento, %APPDATA%\Mimic-dev (a pasta do uso diário é outra).
const pastaDados = process.env.MIMIC_PASTA_DADOS ?? (app.isPackaged ? undefined : join(app.getPath('appData'), 'Mimic-dev'));
if (pastaDados) {
  app.setPath('userData', pastaDados);
  app.setPath('sessionData', join(pastaDados, 'sessao'));
  app.setPath('crashDumps', join(pastaDados, 'quedas'));
}

declararEsquemaApp();
instalarBloqueios();

void app.whenReady().then(() => {
  registrarProtocoloApp(RAIZ_DA_INTERFACE);
  criarJanela();
});

app.on('window-all-closed', () => {
  app.quit();
});
