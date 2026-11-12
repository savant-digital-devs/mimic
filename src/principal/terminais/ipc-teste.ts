// Canais do artefato de teste: o teste cria e encerra terminais pela ponte de teste da interface. No produto isso é só
// do principal. Este módulo só é importado sob `if (__MIMIC_TESTE__)` e some do build de uso diário.
import { ipcMain } from 'electron';
import { z } from 'zod';
import { CANAIS_DE_TESTE } from '../../compartilhado/canais-teste';
import { remetenteDaInterface } from '../janela/bloqueios';
import { PROJETO_PROVISORIO } from './ipc';
import type { Supervisor } from './supervisor';

const Argumentos = z.array(z.string().max(4096)).max(64);
const IdDeTerminal = z.string().min(1).max(128);

export function instalarIpcDeTeste(supervisor: Supervisor, contagemDeBarradas: () => number): void {
  ipcMain.handle(CANAIS_DE_TESTE.criarTerminal, async (evento, bruto: unknown) => {
    if (!remetenteDaInterface(evento.senderFrame?.url)) throw new Error('remetente não autorizado');
    const terminal = await supervisor.criar(PROJETO_PROVISORIO, { args: Argumentos.parse(bruto) });
    return { id: terminal.id };
  });
  ipcMain.handle(CANAIS_DE_TESTE.encerrarTerminal, async (evento, bruto: unknown) => {
    if (!remetenteDaInterface(evento.senderFrame?.url)) throw new Error('remetente não autorizado');
    await supervisor.encerrar(IdDeTerminal.parse(bruto));
  });
  ipcMain.handle(CANAIS_DE_TESTE.barradas, (evento) => {
    if (!remetenteDaInterface(evento.senderFrame?.url)) throw new Error('remetente não autorizado');
    return contagemDeBarradas();
  });
}
