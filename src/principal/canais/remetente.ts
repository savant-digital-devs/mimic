import { remetenteDaInterface } from '../janela/origem-da-interface';
import type { EventoDoIpc } from './registrar';

/** Só o quadro de topo da janela do Mimic, servido por app://, pode usar os canais (subquadros e outras origens não). */
export function quadroPrincipalDaInterface(evento: EventoDoIpc): boolean {
  const quadro = evento.senderFrame;
  return quadro !== null && quadro.parent === null && remetenteDaInterface(quadro.url);
}
