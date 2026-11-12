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
};
