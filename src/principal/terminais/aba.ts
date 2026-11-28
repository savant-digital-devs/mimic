// Do terminal como o principal o conhece (`entidade.ts`) para a aba que a interface vê (`compartilhado/terminais/aba.ts`).
// Nada de caminho, comando, ambiente nem PID atravessa (R-05.15); o motivo é o texto fixo da lista da spec.
import { motivoDe } from '../../compartilhado/erros';
import type { AbaDeTerminal } from '../../compartilhado/terminais/aba';
import type { Terminal } from './entidade';

/**
 * O estado `falha` do principal tem duas leituras para quem usa (F-05, "Erros"): o shell que não chegou a iniciar é
 * "falha ao iniciar", com o motivo; o que estava de pé quando o processo de terminais caiu é "encerrado", com outra linha.
 */
export function abaDoTerminal(terminal: Terminal, ativa = false, naoVoltaram = 0, perfilAnterior = false): AbaDeTerminal {
  const porQueda = terminal.estado === 'falha' && terminal.falha?.causa === 'queda';
  const estado = terminal.estado === 'falha' ? (porQueda ? 'encerrado' : 'falha-ao-iniciar') : terminal.estado;
  return {
    id: terminal.id,
    numero: terminal.numero,
    estado,
    emExecucao: terminal.estado === 'vivo' && terminal.emExecucao,
    codigoSaida: terminal.estado === 'encerrado' ? (terminal.codigoSaida ?? null) : null,
    porQueda,
    motivo: estado === 'falha-ao-iniciar' ? motivoDe(terminal.falha?.codigo ?? 'INESPERADO') : null,
    faixa: terminal.faixa,
    ativa,
    naoVoltaram,
    perfilAnterior,
  };
}
