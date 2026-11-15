import type { CodigoComMotivo } from '../../compartilhado/erros';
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
  /** Só no estado `falha`: se o shell não chegou a iniciar ou se o processo de terminais caiu, e o código do `<motivo>`. */
  falha?: { causa: 'inicio' | 'queda'; codigo: CodigoComMotivo };
};
