// A ligação do registro de canais com o Electron: ipcMain, as janelas, a conferência do remetente e o log.
import { BrowserWindow, ipcMain, type MessagePortMain, type WebContents } from 'electron';
import { registrar as registrarNoLog } from '../arquivos/registro-minimo';
import { quadroPrincipalDaInterface } from './remetente';
import { criarRegistro, type AlvoDeEvento, type Registro } from './registrar';

const comoAlvo = (conteudo: WebContents): AlvoDeEvento => ({
  send: (canal, dados) => conteudo.send(canal, dados),
  // As portas vêm de `supervisor.conceder` (MessageChannelMain): o registro só as repassa.
  postMessage: (canal, dados, portas) => conteudo.postMessage(canal, dados, portas as MessagePortMain[]),
});

/** O registro do principal: IPC de verdade, só o quadro principal da interface como remetente, log em `<dados>\logs\mimic.log`. */
export function criarRegistroDoPrincipal(pastaDados: string): Registro {
  return criarRegistro({
    ipc: {
      handle: (canal, ouvinte) =>
        ipcMain.handle(canal, (evento, entrada: unknown) => ouvinte({ sender: comoAlvo(evento.sender), senderFrame: evento.senderFrame }, entrada)),
    },
    remetenteValido: quadroPrincipalDaInterface,
    registrarLog: (nivel, evento, dados) => registrarNoLog(pastaDados, nivel, evento, dados),
    alvosDeEvento: () => BrowserWindow.getAllWindows().filter((janela) => !janela.isDestroyed()).map((janela) => comoAlvo(janela.webContents)),
  });
}
