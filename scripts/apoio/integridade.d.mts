export const EVENTOS_DE_BLOQUEIO: number[];
export interface EventoDeIntegridade {
  id: number;
  hora: string;
  mensagem: string;
}
export function estadoSmartAppControl(): number | null;
export function eventosDeBloqueioDesde(desde: Date): EventoDeIntegridade[];
export function eventosParaPasta(eventos: EventoDeIntegridade[], pasta: string): EventoDeIntegridade[];
