import { describe, expect, it, vi } from 'vitest';
import { FOLGA_DO_MENU, posicaoDoMenu, teclaNoMenu } from './comportamento-do-menu';

// Plano 04, tarefa 4 (dívida D-143): o menu aberto num ponto (R-02.11, D-128) e a volta do foco à âncora (R-06.9). O
// componente `Menu` mede e foca; a decisão é de `comportamento-do-menu.ts`.

const JANELA = { largura: 1280, altura: 800 };
const MENU = { largura: 210, altura: 120 };
const ANCORA = { right: 300, top: 100 };

function efeitosFalsos() {
  const ordem: string[] = [];
  return {
    ordem,
    efeitos: {
      ancora: { focus: vi.fn(() => ordem.push('ancora.focus')) },
      aoFechar: vi.fn(() => ordem.push('aoFechar')),
      aoEscolher: vi.fn((id: string) => ordem.push(`aoEscolher:${id}`)),
      focarItem: vi.fn((i: number) => ordem.push(`focarItem:${i}`)),
    },
  };
}

const tecla = (key: string, m: Partial<{ ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({ key, ctrlKey: false, altKey: false, metaKey: false, ...m });
const ITENS = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

describe('CA-02.9: menu aberto num ponto', () => {
  it('com o ponto perto da borda direita o menu fica dentro da janela com 8 px de folga', () => {
    expect(FOLGA_DO_MENU).toBe(8);
    const { x, y } = posicaoDoMenu({ ponto: { x: 1250, y: 200 }, ancora: ANCORA, menu: MENU, janela: JANELA });
    expect(x).toBe(1280 - 8 - 210);
    expect(x + MENU.largura).toBe(JANELA.largura - 8);
    expect(y).toBe(200);
  });

  it('Esc devolve o foco à âncora', () => {
    const { ordem, efeitos } = efeitosFalsos();
    expect(teclaNoMenu(tecla('Escape'), 1, ITENS, efeitos)).toBe(true);
    expect(efeitos.ancora.focus).toHaveBeenCalledTimes(1);
    expect(ordem).toEqual(['ancora.focus', 'aoFechar']);
    expect(efeitos.aoEscolher).not.toHaveBeenCalled();
  });
});

describe('menu aberto num ponto', () => {
  it('o ponto longe das bordas é usado como está; perto da borda de baixo e fora à esquerda e em cima, limitado pela folga', () => {
    expect(posicaoDoMenu({ ponto: { x: 400, y: 300 }, ancora: ANCORA, menu: MENU, janela: JANELA })).toEqual({ x: 400, y: 300 });
    expect(posicaoDoMenu({ ponto: { x: 400, y: 790 }, ancora: ANCORA, menu: MENU, janela: JANELA })).toEqual({ x: 400, y: 800 - 8 - 120 });
    expect(posicaoDoMenu({ ponto: { x: -20, y: -5 }, ancora: ANCORA, menu: MENU, janela: JANELA })).toEqual({ x: 8, y: 8 });
    // Janela menor que o menu: a folga da esquerda e de cima vence.
    expect(posicaoDoMenu({ ponto: { x: 50, y: 50 }, ancora: ANCORA, menu: MENU, janela: { largura: 100, altura: 100 } })).toEqual({ x: 8, y: 8 });
  });

  it('sem ponto o menu abre à direita da âncora, na altura dela, sem passar da borda de baixo', () => {
    expect(posicaoDoMenu({ ancora: ANCORA, menu: MENU, janela: JANELA })).toEqual({ x: 308, y: 100 });
    expect(posicaoDoMenu({ ponto: undefined, ancora: { right: 40, top: 760 }, menu: MENU, janela: JANELA })).toEqual({ x: 48, y: 672 });
  });

  it('Tab também devolve o foco e fecha; Enter e Espaço devolvem o foco e escolhem o item com foco', () => {
    const tab = efeitosFalsos();
    teclaNoMenu(tecla('Tab'), 0, ITENS, tab.efeitos);
    expect(tab.ordem).toEqual(['ancora.focus', 'aoFechar']);
    const enter = efeitosFalsos();
    teclaNoMenu(tecla('Enter'), 1, ITENS, enter.efeitos);
    teclaNoMenu(tecla(' '), 2, ITENS, enter.efeitos);
    expect(enter.ordem).toEqual(['ancora.focus', 'aoEscolher:b', 'ancora.focus', 'aoEscolher:c']);
    expect(enter.efeitos.aoFechar).not.toHaveBeenCalled();
  });

  it('as setas movem o foco dando a volta sem tocar na âncora; Ctrl, Alt, Meta e tecla sem ação não são tratadas', () => {
    const { ordem, efeitos } = efeitosFalsos();
    expect(teclaNoMenu(tecla('ArrowDown'), 2, ITENS, efeitos)).toBe(true);
    expect(teclaNoMenu(tecla('ArrowUp'), 0, ITENS, efeitos)).toBe(true);
    expect(teclaNoMenu(tecla('End'), -1, ITENS, efeitos)).toBe(true);
    expect(ordem).toEqual(['focarItem:0', 'focarItem:2', 'focarItem:2']);
    expect(teclaNoMenu(tecla('Escape', { ctrlKey: true }), 0, ITENS, efeitos)).toBe(false);
    expect(teclaNoMenu(tecla('Escape', { altKey: true }), 0, ITENS, efeitos)).toBe(false);
    expect(teclaNoMenu(tecla('Enter', { metaKey: true }), 0, ITENS, efeitos)).toBe(false);
    expect(teclaNoMenu(tecla('x'), 0, ITENS, efeitos)).toBe(false);
    // Enter com o foco no próprio menu (nenhum item) não escolhe.
    expect(teclaNoMenu(tecla('Enter'), -1, ITENS, efeitos)).toBe(false);
    expect(ordem).toHaveLength(3);
  });
});
