// Preload da interface (sandbox, isolamento de contexto). Expõe só o que a interface precisa dos terminais:
// listar, pedir a porta de um terminal e saber das mudanças de estado. A API completa (gerada do inventário) chega
// na tarefa 8. Criar e encerrar terminal não existe aqui: é só do principal (R-05.15).
import { contextBridge, ipcRenderer } from 'electron';
import { CANAIS, MARCADOR_DE_PORTA, type TerminalResumido } from '../compartilhado/canais';
import { instalarPonteDeTeste } from './ponte-teste';

contextBridge.exposeInMainWorld('mimic', {
  terminais: {
    listar: (): Promise<TerminalResumido[]> => ipcRenderer.invoke(CANAIS.listarTerminais) as Promise<TerminalResumido[]>,
    /** Pede ao principal uma porta direta com o processo de terminais; ela chega pela mensagem MARCADOR_DE_PORTA. */
    pedirPorta: (terminalId: string, pedidoId: string): Promise<void> => ipcRenderer.invoke(CANAIS.pedirPorta, terminalId, pedidoId) as Promise<void>,
    aoMudar: (ouvinte: (terminal: TerminalResumido) => void): (() => void) => {
      const tratar = (_evento: unknown, terminal: TerminalResumido) => ouvinte(terminal);
      ipcRenderer.on(CANAIS.terminalMudou, tratar);
      return () => void ipcRenderer.removeListener(CANAIS.terminalMudou, tratar);
    },
  },
});

// O MessagePort não atravessa o contextBridge: o preload o entrega à página por uma mensagem da própria janela.
ipcRenderer.on(CANAIS.portaConcedida, (evento, concessao: { terminalId?: unknown; pedidoId?: unknown }) => {
  window.postMessage({ marcador: MARCADOR_DE_PORTA, terminalId: concessao.terminalId, pedidoId: concessao.pedidoId }, window.location.origin, [...evento.ports]);
});

if (__MIMIC_TESTE__) instalarPonteDeTeste();
