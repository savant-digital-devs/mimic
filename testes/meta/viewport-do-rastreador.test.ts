import { describe, expect, it } from 'vitest';
import { metricasDoViewport, tamanhoDoRastreio } from '../apoio/viewport';

// O rastreador emula a área de conteúdo no tamanho exato (plano 03, I17), porque a janela real é limitada pela tela: num 1080p a
// 125% a área útil é cerca de 1536 × 864 e 1920 × 1080 não caberia.

describe('viewport do rastreador', () => {
  it('as três larguras usam as alturas do plano: 800 × 500, 1280 × 800 e 1920 × 1080; outra largura, 16:10', () => {
    expect([800, 1280, 1920, 1000].map(tamanhoDoRastreio)).toEqual([
      { largura: 800, altura: 500 },
      { largura: 1280, altura: 800 },
      { largura: 1920, altura: 1080 },
      { largura: 1000, altura: 625 },
    ]);
    expect(() => tamanhoDoRastreio(0)).toThrow(/Largura/);
    expect(() => tamanhoDoRastreio(800.5)).toThrow(/Largura/);
  });

  it('a emulação fixa o tamanho em px CSS com escala 1, tela do mesmo tamanho e área de desktop, independente da tela real', () => {
    expect(metricasDoViewport(1920, 1080)).toEqual({ width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false, screenWidth: 1920, screenHeight: 1080, positionX: 0, positionY: 0 });
  });
});
