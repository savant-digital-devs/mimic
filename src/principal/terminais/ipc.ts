// Ligação do supervisor de terminais com a interface: lista os terminais, concede a porta de comunicação direta com o
// processo de terminais e avisa as janelas quando o estado de um terminal muda. A interface nunca cria nem encerra.
import { BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { z } from 'zod';
import { CANAIS, type TerminalResumido } from '../../compartilhado/canais';
import { remetenteDaInterface } from '../janela/bloqueios';
import type { Supervisor } from './supervisor';

/** Enquanto não há cadastro de projetos (outra fatia), todos os terminais pertencem a este projeto. */
export const PROJETO_PROVISORIO = 'provisorio';

const IdDeTerminal = z.string().min(1).max(128);

function autorizado(evento: IpcMainInvokeEvent): boolean {
  return remetenteDaInterface(evento.senderFrame?.url);
}

export function instalarIpcDeTerminais(supervisor: Supervisor): void {
  ipcMain.handle(CANAIS.listarTerminais, (evento): TerminalResumido[] => {
    if (!autorizado(evento)) return [];
    return supervisor.listar(PROJETO_PROVISORIO).map(({ id, estado }) => ({ id, estado }));
  });

  ipcMain.handle(CANAIS.pedirPorta, async (evento, bruto: unknown): Promise<void> => {
    if (!autorizado(evento)) return;
    const id = IdDeTerminal.safeParse(bruto);
    if (!id.success) return;
    const porta = await supervisor.conceder(id.data);
    evento.sender.postMessage(CANAIS.portaConcedida, id.data, [porta]);
  });

  supervisor.aoMudar((terminal) => {
    const resumo: TerminalResumido = { id: terminal.id, estado: terminal.estado };
    for (const janela of BrowserWindow.getAllWindows()) {
      if (!janela.isDestroyed()) janela.webContents.send(CANAIS.terminalMudou, resumo);
    }
  });
}
