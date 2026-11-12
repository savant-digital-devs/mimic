// Porta direta entre a interface e o processo de terminais (MessagePort concedido pelo principal).
// A interface só pode escrever, redimensionar e anexar (mais a confirmação de leitura, que é contrapressão).
import { MARCADOR_DE_PORTA } from '../../compartilhado/porta';

/** O que chega do processo de terminais pela porta. */
export type RespostaDaPorta =
  | { tipo: 'dados'; terminalId: string; dados: string }
  | { tipo: 'saiu'; terminalId: string; codigo: number }
  | { tipo: 'recusada'; motivo: string };

export interface PortaDoTerminal {
  escrever(dados: string): void;
  redimensionar(colunas: number, linhas: number): void;
  /** Pede o conteúdo guardado (até 2 MiB); ele chega como um `dados`, e depois vem a saída nova. */
  anexar(): void;
  /** Confirma que `bytes` da saída foram lidos pelo xterm (alimenta a pausa do pseudoterminal). */
  consumido(bytes: number): void;
  aoReceber(ouvinte: (resposta: RespostaDaPorta) => void): void;
  fechar(): void;
}

const PRAZO_DA_PORTA_MS = 15_000;

function interpretar(dados: unknown): RespostaDaPorta | undefined {
  if (typeof dados !== 'object' || dados === null) return undefined;
  const r = dados as Record<string, unknown>;
  if (r.tipo === 'dados' && typeof r.terminalId === 'string' && typeof r.dados === 'string') return { tipo: 'dados', terminalId: r.terminalId, dados: r.dados };
  if (r.tipo === 'saiu' && typeof r.terminalId === 'string' && typeof r.codigo === 'number') return { tipo: 'saiu', terminalId: r.terminalId, codigo: r.codigo };
  if (r.tipo === 'recusada' && typeof r.motivo === 'string') return { tipo: 'recusada', motivo: r.motivo };
  return undefined;
}

/** Pede ao principal a porta do terminal e espera ela chegar (o preload a entrega por uma mensagem da janela). */
export async function abrirPorta(terminalId: string): Promise<PortaDoTerminal> {
  // Um identificador por pedido: dois pedidos do mesmo terminal (a visão montada duas vezes, como no StrictMode) não
  // podem receber a mesma porta, e a sessão descartada não pode fechar a porta da viva.
  const pedidoId = crypto.randomUUID();
  const recebida = new Promise<MessagePort>((resolver, rejeitar) => {
    const limite = setTimeout(() => {
      window.removeEventListener('message', ouvir);
      rejeitar(new Error('o principal não entregou a porta do terminal'));
    }, PRAZO_DA_PORTA_MS);
    const ouvir = (evento: MessageEvent) => {
      const dados = evento.data as { marcador?: unknown; terminalId?: unknown; pedidoId?: unknown } | null;
      if (evento.source !== window || dados?.marcador !== MARCADOR_DE_PORTA || dados.terminalId !== terminalId || dados.pedidoId !== pedidoId) return;
      const porta = evento.ports[0];
      if (!porta) return;
      clearTimeout(limite);
      window.removeEventListener('message', ouvir);
      resolver(porta);
    };
    window.addEventListener('message', ouvir);
  });
  // Se o pedido falhar, o ouvinte e o prazo não podem ficar para trás (rejeição sem ninguém esperando).
  recebida.catch(() => undefined);
  const pedido = await window.mimic.terminais.pedirPorta({ terminalId, pedidoId });
  if (!pedido.ok) throw new Error(pedido.erro.mensagem);
  const porta = await recebida;

  let ouvinte: (resposta: RespostaDaPorta) => void = () => undefined;
  porta.onmessage = (evento) => {
    const resposta = interpretar(evento.data);
    if (resposta) ouvinte(resposta);
  };
  return {
    escrever: (dados) => porta.postMessage({ tipo: 'escrever', terminalId, dados }),
    redimensionar: (colunas, linhas) => porta.postMessage({ tipo: 'redimensionar', terminalId, colunas, linhas }),
    anexar: () => porta.postMessage({ tipo: 'anexar', terminalId }),
    consumido: (bytes) => {
      if (bytes > 0) porta.postMessage({ tipo: 'consumido', terminalId, bytes });
    },
    aoReceber: (novo) => void (ouvinte = novo),
    fechar: () => porta.close(),
  };
}
