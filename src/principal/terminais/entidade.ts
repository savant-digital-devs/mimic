import type { CodigoComMotivo } from '../../compartilhado/erros';
import type { FaixaDaAba } from '../../compartilhado/terminais/aba';
import type { EstadoTerminal } from '../../terminais/maquina-estados';

export type { EstadoTerminal };

/** Um terminal como o principal o conhece. Nunca carrega conteúdo do terminal, só o que o identifica e o estado. */
export type Terminal = {
  id: string;
  projetoId: string;
  tipo: 'shell';
  comando: { caminho: string; args: string[] };
  envAdicional: Record<string, string>;
  metadados: Record<string, string>;
  estado: EstadoTerminal;
  codigoSaida?: number;
  /** O N de "pwsh N" (R-05.9): o menor número livre entre as abas do projeto quando o terminal foi criado. */
  numero: number;
  /** O shell tem descendente vivo (D-047); só muda para terminal observado (`Supervisor.observar`). */
  emExecucao: boolean;
  /** Sessão do Claude Code rodando na aba (D-308), lida do arquivo do próprio Claude Code; `null` se não há. Nunca vai a log nem à interface. */
  sessaoClaude: string | null;
  /** Faixa da aba recriada na partida (R-19.6, R-19.7): some ao retomar, ao dispensar e quando algo roda na aba. */
  faixa: FaixaDaAba;
  /**
   * R-17.12, R-17.13: o perfil do workspace (só o nome; `null` em "Nenhum") com que o ambiente do shell foi montado. Ausente até o
   * shell ser pedido; o terminal fica com ele até ser reiniciado, mesmo que o perfil do workspace mude. Nunca vai a log nem à interface.
   */
  perfilDeOrigem?: string | null;
  /** Só no estado `falha`: se o shell não chegou a iniciar ou se o processo de terminais caiu, e o código do `<motivo>`. */
  falha?: { causa: 'inicio' | 'queda'; codigo: CodigoComMotivo };
};
