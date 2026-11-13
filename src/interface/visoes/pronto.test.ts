import { describe, expect, it } from 'vitest';
import { prontoParaMarcar } from './pronto';

// Marca `pronto` (CA-G.4, I-5) com projeto ativo: depois de a barra de projetos e a árvore do ativo estarem desenhadas.

describe('prontoParaMarcar', () => {
  it('disponível com a árvore na tela: só depois da primeira leitura', () => {
    expect(prontoParaMarcar('disponivel', true, false)).toBe(false);
    expect(prontoParaMarcar('disponivel', true, true)).toBe(true);
  });

  it('disponível com a árvore escondida: já no primeiro desenho', () => {
    expect(prontoParaMarcar('disponivel', false, false)).toBe(true);
  });

  it('indisponível: já no primeiro desenho (não há árvore para esperar)', () => {
    expect(prontoParaMarcar('indisponivel', false, false)).toBe(true);
    expect(prontoParaMarcar('indisponivel', true, false)).toBe(true);
  });

  it('verificando: ainda não (o estado final vem a seguir)', () => {
    expect(prontoParaMarcar('verificando', true, false)).toBe(false);
    expect(prontoParaMarcar('verificando', false, false)).toBe(false);
  });
});
