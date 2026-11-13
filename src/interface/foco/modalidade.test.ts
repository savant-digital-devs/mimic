import { describe, expect, it } from 'vitest';
import { criarModalidade, opcoesDeFoco } from './modalidade';

describe('modalidade da última entrada (R-06.3, R-06.16)', () => {
  it('começa sem entrada, e o foco movido pelo Mimic fica com a regra do navegador', () => {
    const modalidade = criarModalidade();
    expect(modalidade.atual()).toBeNull();
    expect(opcoesDeFoco(modalidade.atual())).toBeUndefined();
  });

  it('tecla, inclusive atalho com Ctrl, conta como teclado: o foco que o atalho move mostra o anel', () => {
    const modalidade = criarModalidade();
    modalidade.registrar('pointerdown');
    modalidade.registrar('keydown');
    expect(modalidade.atual()).toBe('teclado');
    expect(opcoesDeFoco(modalidade.atual())).toEqual({ focusVisible: true });
  });

  it('clique depois da tecla volta ao ponteiro: o foco movido fica com a regra do navegador, sem forçar o anel', () => {
    const modalidade = criarModalidade();
    modalidade.registrar('keydown');
    modalidade.registrar('pointerdown');
    expect(modalidade.atual()).toBe('ponteiro');
    expect(opcoesDeFoco(modalidade.atual())).toBeUndefined();
  });

  it('outros eventos não mudam a modalidade', () => {
    const modalidade = criarModalidade();
    modalidade.registrar('keydown');
    modalidade.registrar('focusin');
    expect(modalidade.atual()).toBe('teclado');
  });
});
