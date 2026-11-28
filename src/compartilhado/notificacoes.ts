// Notificações (F-18, D-316). Puro: sem Node, sem DOM e sem zod (a interface importa daqui, D-139).

/** Os eventos de PR que viram aviso (D-316, decisões 2 a 4). */
export type TipoDeEvento =
  | 'pedido-de-review'
  | 'mudancas-pedidas'
  | 'verificacao-falhou'
  | 'resposta'
  | 'aprovacao'
  | 'comentario'
  | 'verificacao-passou'
  | 'mesclada'
  | 'fechada';

/** D-316, decisão 8: o rótulo do aviso agrupado é o do tipo de maior prioridade, nesta ordem. */
export const PRIORIDADE_DOS_EVENTOS: readonly TipoDeEvento[] = [
  'pedido-de-review',
  'mudancas-pedidas',
  'verificacao-falhou',
  'resposta',
  'aprovacao',
  'comentario',
  'verificacao-passou',
  'mesclada',
  'fechada',
];
