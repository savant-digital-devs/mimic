import type { TipoDeItem } from '../../compartilhado/arvore/contrato';

/** O pedido de menu que a árvore faz e o menu atende; `ancora` é a linha (ou a área) que recebe o foco ao fechar. */
export type PedidoDeMenu = {
  alvo: { tipo: 'item'; relativo: string; tipoDoItem: TipoDeItem; nome: string } | { tipo: 'vazio' };
  ancora: HTMLElement;
  ponto?: { x: number; y: number };
};
