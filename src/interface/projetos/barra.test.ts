import { describe, expect, it } from 'vitest';
import { atalhoDaPosicao, indiceDaTecla, indiceTabulavel } from './barra';

// Plano 03, tarefa 11: os atalhos pela posição (R-06.8) e o foco que anda pelas setas dentro da coluna (um só botão na
// tabulação). Os ícones de projeto saíram da coluna com F-17 (R-17.1): o que cada projeto mostra está no seletor (seletor.ts).

describe('atalhoDaPosicao', () => {
  it('só de 0 a 8', () => {
    expect(atalhoDaPosicao(-1)).toBeNull();
    expect(atalhoDaPosicao(4)?.codigo).toBe('Digit5');
    expect(atalhoDaPosicao(9)).toBeNull();
    expect(atalhoDaPosicao(1.5)).toBeNull();
  });
});

describe('indiceDaTecla (foco que anda pelas setas)', () => {
  it('seta para baixo e para a direita avançam; para cima e para a esquerda voltam; dão a volta nas pontas', () => {
    expect(indiceDaTecla('ArrowDown', 0, 3)).toBe(1);
    expect(indiceDaTecla('ArrowRight', 1, 3)).toBe(2);
    expect(indiceDaTecla('ArrowDown', 2, 3)).toBe(0);
    expect(indiceDaTecla('ArrowUp', 0, 3)).toBe(2);
    expect(indiceDaTecla('ArrowLeft', 2, 3)).toBe(1);
  });

  it('Home e End vão às pontas; outra tecla ou barra vazia não movem', () => {
    expect(indiceDaTecla('Home', 2, 3)).toBe(0);
    expect(indiceDaTecla('End', 0, 3)).toBe(2);
    expect(indiceDaTecla('Enter', 0, 3)).toBeNull();
    expect(indiceDaTecla('a', 0, 3)).toBeNull();
    expect(indiceDaTecla('ArrowDown', 0, 0)).toBeNull();
  });
});

describe('indiceTabulavel (o ícone que fica na tabulação)', () => {
  it('o último focado, se ainda está na barra; senão o ativo; senão o primeiro; barra vazia, nenhum', () => {
    expect(indiceTabulavel(['a', 'b', 'c'], 'b', 'c')).toBe(2);
    expect(indiceTabulavel(['a', 'b', 'c'], 'b', 'sumiu')).toBe(1);
    expect(indiceTabulavel(['a', 'b', 'c'], 'b', null)).toBe(1);
    expect(indiceTabulavel(['a', 'b', 'c'], null, null)).toBe(0);
    expect(indiceTabulavel(['a', 'b', 'c'], 'fechado', null)).toBe(0);
    expect(indiceTabulavel([], null, null)).toBe(-1);
  });
});
