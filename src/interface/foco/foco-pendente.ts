// Pedido de foco para depois do próximo desenho: trocar de visão, mostrar a árvore ou trocar de projeto muda a loja, e o
// destino só existe (ou só deixa de estar `inert`) quando o React termina de aplicar a mudança. Quem pede chama `pedirFoco`;
// a AreaPrincipal chama `cumprirFocoPendente` depois de cada desenho, e um quadro de animação tenta de novo se ainda faltar.
import type { Regiao } from '../estado/regiao';
import { focarRegiao } from './focar';

export interface PedidoDeFoco {
  regiao: Regiao;
  /** O `data-foco` lembrado naquela região, se houver. */
  elemento: string | null;
}

let pendente: PedidoDeFoco | null = null;
let quadro = 0;

/** Tenta o pedido em andamento; se o destino já existe, foca e encerra o pedido. */
export function cumprirFocoPendente(): void {
  if (!pendente) return;
  if (focarRegiao(pendente.regiao, pendente.elemento)) pendente = null;
}

export function pedirFoco(pedido: PedidoDeFoco): void {
  pendente = pedido;
  cumprirFocoPendente();
  if (!pendente) return;
  cancelAnimationFrame(quadro);
  // Dois quadros: o primeiro aplica a mudança da loja; o segundo pega o terminal que acabou de abrir. Depois disso, desiste.
  quadro = requestAnimationFrame(() => {
    cumprirFocoPendente();
    if (pendente) quadro = requestAnimationFrame(() => {
      cumprirFocoPendente();
      pendente = null;
    });
  });
}
