// A posição e a resposta ao teclado do `Menu` (D-128, R-06.9), puras: o componente mede e foca, isto decide. Sem DOM, para
// ser testado sem janela.
import { teclaDoMenu } from './teclado-de-lista';

/** Folga entre o menu e a âncora, e entre o menu e as bordas da janela (px). */
export const FOLGA_DO_MENU = 8;

interface Medidas {
  /** Abrir neste ponto da janela (espaço vazio da árvore) em vez de ao lado da âncora. */
  ponto?: { x: number; y: number } | undefined;
  /** A caixa da âncora (`getBoundingClientRect`). */
  ancora: { right: number; top: number };
  /** Largura e altura do próprio menu. */
  menu: { largura: number; altura: number };
  /** Largura e altura da janela. */
  janela: { largura: number; altura: number };
}

/**
 * Num ponto: a posição sai do ponto, limitada às bordas da janela com a folga (D-128). Sem ponto: à direita da âncora, na
 * altura dela. Nos dois casos, sem passar das bordas de cima e de baixo.
 */
export function posicaoDoMenu({ ponto, ancora, menu, janela }: Medidas): { x: number; y: number } {
  let x: number;
  let topo: number;
  if (ponto !== undefined) {
    x = Math.max(FOLGA_DO_MENU, Math.min(ponto.x, janela.largura - FOLGA_DO_MENU - menu.largura));
    topo = ponto.y;
  } else {
    x = ancora.right + FOLGA_DO_MENU;
    topo = ancora.top;
  }
  const y = Math.max(FOLGA_DO_MENU, Math.min(topo, janela.altura - FOLGA_DO_MENU - menu.altura));
  return { x, y };
}

interface TeclaNoMenu {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

interface Efeitos {
  /** De onde o menu abriu: recebe o foco ao fechar pelo teclado e ao escolher. */
  ancora: { focus(): void };
  aoFechar(): void;
  aoEscolher(id: string): void;
  focarItem(indice: number): void;
}

/**
 * A tecla no menu: Esc e Tab devolvem o foco à âncora e fecham; setas, Home e End movem o foco; Enter e Espaço devolvem o
 * foco à âncora e escolhem. Com Ctrl, Alt ou Meta, ou tecla sem ação, não faz nada. Devolve se a tecla foi tratada (o
 * componente então impede o padrão e a propagação).
 */
export function teclaNoMenu(tecla: TeclaNoMenu, atual: number, itens: readonly { id: string }[], efeitos: Efeitos): boolean {
  if (tecla.ctrlKey || tecla.altKey || tecla.metaKey) return false;
  const resultado = teclaDoMenu(tecla.key, atual, itens.length);
  if (!resultado) return false;
  if (resultado.tipo === 'fechar') {
    efeitos.ancora.focus();
    efeitos.aoFechar();
  } else if (resultado.tipo === 'mover') {
    efeitos.focarItem(resultado.indice);
  } else {
    efeitos.ancora.focus();
    efeitos.aoEscolher(itens[resultado.indice]!.id);
  }
  return true;
}
