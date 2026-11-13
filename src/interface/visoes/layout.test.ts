import { describe, expect, it } from 'vitest';
import type { Visao } from '../estado/contrato';
import { distribuir, larguraDoEditor, LADO_MINIMO, PASSO_DA_DIVISORIA, posicaoDaDivisoria } from './layout';

// R-06.5 (parte sem o painel de contexto) e CA-D.2, com a tabela "Layout em 800 px" de docs/produto/tokens.md.

describe('posicaoDaDivisoria (CA-D.2)', () => {
  const largura = 1000;
  /** Largura do editor, em px, para a fração devolvida. */
  const px = (fracao: number) => Math.round(fracao * largura);

  it('setas movem em passos de 16 px', () => {
    expect(PASSO_DA_DIVISORIA).toBe(16);
    expect(px(posicaoDaDivisoria(0.5, 'ArrowRight', largura))).toBe(516);
    expect(px(posicaoDaDivisoria(0.5, 'ArrowLeft', largura))).toBe(484);
    // Dois passos seguidos, partindo da fração devolvida.
    expect(px(posicaoDaDivisoria(posicaoDaDivisoria(0.5, 'ArrowLeft', largura), 'ArrowLeft', largura))).toBe(468);
  });

  it('Home e End vão aos limites de 320 px de cada lado (o terminal fica com o resto, menos a linha de 1 px)', () => {
    expect(LADO_MINIMO).toBe(320);
    expect(px(posicaoDaDivisoria(0.5, 'Home', largura))).toBe(320);
    expect(px(posicaoDaDivisoria(0.5, 'End', largura))).toBe(largura - 1 - 320);
  });

  it('as setas não passam dos limites', () => {
    const noInicio = posicaoDaDivisoria(0.5, 'Home', largura);
    expect(posicaoDaDivisoria(noInicio, 'ArrowLeft', largura)).toBe(noInicio);
    const noFim = posicaoDaDivisoria(0.5, 'End', largura);
    expect(posicaoDaDivisoria(noFim, 'ArrowRight', largura)).toBe(noFim);
    // A 8 px do limite, a seta para no limite.
    expect(px(posicaoDaDivisoria(328 / largura, 'ArrowLeft', largura))).toBe(320);
  });

  it('a fração devolvida cabe na faixa gravada (0,05 a 0,95), mesmo numa área muito larga', () => {
    const larga = 20_000;
    expect(posicaoDaDivisoria(0.5, 'Home', larga)).toBeGreaterThanOrEqual(0.05);
    expect(posicaoDaDivisoria(0.5, 'End', larga)).toBeLessThanOrEqual(0.95);
  });

  it('sem fração gravada (null) a referência é o meio', () => {
    expect(larguraDoEditor(null, largura)).toBe(500);
    expect(px(posicaoDaDivisoria(null, 'ArrowRight', largura))).toBe(516);
  });
});

describe('larguraDoEditor', () => {
  it('aplica os limites de 320 px na tela, não na fração gravada (M-5)', () => {
    expect(larguraDoEditor(0.05, 1000)).toBe(320);
    expect(larguraDoEditor(0.95, 1000)).toBe(1000 - 1 - 320);
    expect(larguraDoEditor(0.4, 1000)).toBe(400);
  });

  it('reabrir com outra largura mantém a proporção dentro dos limites (CA-D.3)', () => {
    expect(larguraDoEditor(0.4, 2000)).toBe(800);
    expect(larguraDoEditor(0.4, 700)).toBe(320);
  });
});

describe('distribuir (R-06.5 sem o painel)', () => {
  it('em 800 px com árvore e Dividir, a árvore some e os dois lados ficam', () => {
    expect(distribuir(800, 1, { visao: 'dividir', arvoreVisivel: true })).toEqual({ larguraDaArvore: null, larguraDaArea: 746, ladosVisiveis: ['editor', 'terminal'] });
  });

  it('em 800 px com escala de 150 %, Dividir mostra só um lado: o do foco', () => {
    expect(distribuir(800, 1.5, { visao: 'dividir', arvoreVisivel: false }).ladosVisiveis).toEqual(['editor']);
    expect(distribuir(800, 1.5, { visao: 'dividir', arvoreVisivel: true, ladoComFoco: 'terminal' }).ladosVisiveis).toEqual(['terminal']);
  });

  it('a árvore encolhe até 160 px antes de se esconder e volta ao alargar', () => {
    // Visão única: 54 + árvore + 320. Com 54 + 214 + 320 = 588 cabe inteira; com 554, encolhe para 180; abaixo de 534, some.
    expect(distribuir(588, 1, { visao: 'editor', arvoreVisivel: true }).larguraDaArvore).toBe(214);
    expect(distribuir(554, 1, { visao: 'editor', arvoreVisivel: true }).larguraDaArvore).toBe(180);
    expect(distribuir(534, 1, { visao: 'editor', arvoreVisivel: true }).larguraDaArvore).toBe(160);
    expect(distribuir(533, 1, { visao: 'editor', arvoreVisivel: true }).larguraDaArvore).toBeNull();
    expect(distribuir(1200, 1, { visao: 'editor', arvoreVisivel: true }).larguraDaArvore).toBe(214);
    // Dividir: 54 + árvore + 641.
    expect(distribuir(54 + 214 + 641, 1, { visao: 'dividir', arvoreVisivel: true }).larguraDaArvore).toBe(214);
    expect(distribuir(54 + 170 + 641, 1, { visao: 'dividir', arvoreVisivel: true }).larguraDaArvore).toBe(170);
    expect(distribuir(54 + 159 + 641, 1, { visao: 'dividir', arvoreVisivel: true }).larguraDaArvore).toBeNull();
  });

  it('árvore escondida pelo usuário não aparece em largura nenhuma', () => {
    expect(distribuir(1920, 1, { visao: 'editor', arvoreVisivel: false }).larguraDaArvore).toBeNull();
  });

  it('em Editor e em Terminal só um lado aparece, mesmo com espaço', () => {
    expect(distribuir(1920, 1, { visao: 'editor', arvoreVisivel: true }).ladosVisiveis).toEqual(['editor']);
    expect(distribuir(1920, 1, { visao: 'terminal', arvoreVisivel: true, ladoComFoco: 'editor' }).ladosVisiveis).toEqual(['terminal']);
  });

  describe('as linhas sem painel da tabela de 800 px de tokens.md', () => {
    // Visão, árvore pedida → árvore, área principal, lados de Dividir ("—" fora de Dividir: o lado da própria visão).
    const linhas: Array<[Visao, boolean, number | null, number, Array<'editor' | 'terminal'>]> = [
      ['editor', true, 214, 532, ['editor']],
      ['editor', false, null, 746, ['editor']],
      ['terminal', true, 214, 532, ['terminal']],
      ['terminal', false, null, 746, ['terminal']],
      ['dividir', true, null, 746, ['editor', 'terminal']],
      ['dividir', false, null, 746, ['editor', 'terminal']],
    ];
    for (const [visao, arvoreVisivel, larguraDaArvore, larguraDaArea, ladosVisiveis] of linhas) {
      it(`${visao}, árvore ${arvoreVisivel ? 'visível' : 'escondida'}`, () => {
        expect(distribuir(800, 1, { visao, arvoreVisivel })).toEqual({ larguraDaArvore, larguraDaArea, ladosVisiveis });
      });
    }
  });
});
