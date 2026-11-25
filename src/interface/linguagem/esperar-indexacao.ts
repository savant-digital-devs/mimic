// D-273: a ação pedida com o servidor ainda indexando (F12, Ctrl+clique, renomear, referências, correções, formatar) não
// volta com "não está pronta": espera o servidor ficar pronto e roda sozinha, se a pessoa continua no mesmo lugar.
import type { EstadoDoServidor } from '../../compartilhado/linguagem/contrato';

/** Estados de onde o servidor fica pronto sozinho: vale esperar. Erro, parado por memória e indisponível não voltam sem a pessoa. */
export const A_CAMINHO: ReadonlySet<EstadoDoServidor> = new Set(['parado', 'iniciando', 'carregando', 'reiniciando']);

/** Quanto a espera dura antes de desistir com "A inteligência não respondeu a tempo". */
export const PRAZO_DA_INDEXACAO_MS = 120_000;

export interface OpcoesDaEspera {
  /** O estado dos servidores para os pedidos agora (`estadoParaPedidos`); `null` se não chegou. */
  estado(): EstadoDoServidor | null;
  /** Avisa quando o estado (ou qualquer coisa da loja) muda; devolve como parar de ouvir. */
  assinar(ouvinte: () => void): () => void;
  /** A pessoa continua no mesmo lugar (mesma aba, mesmo texto, mesma seleção)? Senão a espera some sem barulho. */
  continuaValida(): boolean;
  /** Ficou pronto: roda a ação. */
  aoFicarPronto(): void;
  /** O servidor saiu do caminho (erro, indisponível) ou o prazo acabou. */
  aoDesistir(motivo: 'saiu-do-caminho' | 'prazo'): void;
  prazoMs?: number;
}

export interface Espera {
  cancelar(): void;
}

/** Começa a esperar o servidor ficar pronto. Uma espera só termina uma vez: pronto, desistência, mudança de lugar ou `cancelar`. */
export function esperarIndexacao(opcoes: OpcoesDaEspera): Espera {
  let ativa = true;
  let pararDeOuvir: () => void = () => undefined;
  const encerrar = (): void => {
    if (!ativa) return;
    ativa = false;
    pararDeOuvir();
    clearTimeout(prazo);
  };
  const conferir = (): void => {
    if (!ativa) return;
    if (!opcoes.continuaValida()) return encerrar();
    const estado = opcoes.estado();
    if (estado === 'pronto') {
      encerrar();
      // Fora da notificação da loja: a ação despacha no editor e pode mexer na loja.
      queueMicrotask(() => opcoes.aoFicarPronto());
      return;
    }
    if (estado === null || !A_CAMINHO.has(estado)) {
      encerrar();
      opcoes.aoDesistir('saiu-do-caminho');
    }
  };
  const prazo = setTimeout(() => {
    if (!ativa) return;
    encerrar();
    opcoes.aoDesistir('prazo');
  }, opcoes.prazoMs ?? PRAZO_DA_INDEXACAO_MS);
  pararDeOuvir = opcoes.assinar(conferir);
  return { cancelar: encerrar };
}
