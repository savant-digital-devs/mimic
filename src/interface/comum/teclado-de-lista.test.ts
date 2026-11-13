import { describe, expect, it } from 'vitest';
import { proximoNaArmadilha, teclaDoMenu } from './teclado-de-lista';

// Plano 03, tarefa 13: o teclado do menu desenhado e a armadilha de foco do diálogo (R-06.6, R-06.9). Puro: sem DOM.

describe('teclaDoMenu', () => {
  it('setas andam e dão a volta; Home e End vão às pontas', () => {
    expect(teclaDoMenu('ArrowDown', 0, 3)).toEqual({ tipo: 'mover', indice: 1 });
    expect(teclaDoMenu('ArrowDown', 2, 3)).toEqual({ tipo: 'mover', indice: 0 });
    expect(teclaDoMenu('ArrowUp', 0, 3)).toEqual({ tipo: 'mover', indice: 2 });
    expect(teclaDoMenu('ArrowUp', 2, 3)).toEqual({ tipo: 'mover', indice: 1 });
    expect(teclaDoMenu('Home', 2, 3)).toEqual({ tipo: 'mover', indice: 0 });
    expect(teclaDoMenu('End', 0, 3)).toEqual({ tipo: 'mover', indice: 2 });
  });

  it('com um item só, as setas ficam nele', () => {
    expect(teclaDoMenu('ArrowDown', 0, 1)).toEqual({ tipo: 'mover', indice: 0 });
    expect(teclaDoMenu('ArrowUp', 0, 1)).toEqual({ tipo: 'mover', indice: 0 });
  });

  it('Enter e Espaço escolhem o item atual', () => {
    expect(teclaDoMenu('Enter', 1, 3)).toEqual({ tipo: 'escolher', indice: 1 });
    expect(teclaDoMenu(' ', 1, 3)).toEqual({ tipo: 'escolher', indice: 1 });
  });

  it('Esc fecha devolvendo o foco à origem; Tab fecha também', () => {
    expect(teclaDoMenu('Escape', 1, 3)).toEqual({ tipo: 'fechar' });
    expect(teclaDoMenu('Tab', 1, 3)).toEqual({ tipo: 'fechar' });
  });

  it('outras teclas não são do menu', () => {
    expect(teclaDoMenu('a', 0, 3)).toBeNull();
    expect(teclaDoMenu('ArrowLeft', 0, 3)).toBeNull();
    expect(teclaDoMenu('F10', 0, 3)).toBeNull();
  });

  it('foco fora de um item (o próprio menu): a seta para baixo vai ao primeiro e a para cima ao último', () => {
    expect(teclaDoMenu('ArrowDown', -1, 3)).toEqual({ tipo: 'mover', indice: 0 });
    expect(teclaDoMenu('ArrowUp', -1, 3)).toEqual({ tipo: 'mover', indice: 2 });
    expect(teclaDoMenu('Enter', -1, 3)).toBeNull();
  });
});

describe('proximoNaArmadilha: Tab e Shift+Tab presos no diálogo', () => {
  it('Tab no último volta ao primeiro; Shift+Tab no primeiro vai ao último', () => {
    expect(proximoNaArmadilha(2, 3, false)).toBe(0);
    expect(proximoNaArmadilha(0, 3, true)).toBe(2);
  });

  it('no meio, o navegador cuida (null)', () => {
    expect(proximoNaArmadilha(0, 3, false)).toBeNull();
    expect(proximoNaArmadilha(1, 3, true)).toBeNull();
  });

  it('foco fora dos focáveis (no próprio diálogo): Tab vai ao primeiro, Shift+Tab ao último', () => {
    expect(proximoNaArmadilha(-1, 3, false)).toBe(0);
    expect(proximoNaArmadilha(-1, 3, true)).toBe(2);
  });

  it('um só focável: fica nele; nenhum: null', () => {
    expect(proximoNaArmadilha(0, 1, false)).toBe(0);
    expect(proximoNaArmadilha(0, 1, true)).toBe(0);
    expect(proximoNaArmadilha(-1, 0, false)).toBeNull();
  });
});
