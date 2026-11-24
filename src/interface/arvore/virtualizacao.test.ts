import { describe, expect, it } from 'vitest';
import { ALTURA_DA_LINHA, indicesDesenhados, janela } from './virtualizacao';

// Plano 04, tarefa 8 (dívida D-143): a janela de linhas desenhadas da árvore virtualizada (D-146, CA-02.4).

const TOTAL = 20_000;
const ALTURA_TOTAL = TOTAL * ALTURA_DA_LINHA;

describe('CA-02.4: janela da virtualização', () => {
  it('rolagem 0 com altura 240 e total 20.000 dá as linhas 0 a 19 com folga, rolagem no fim dá as últimas e total 0 dá janela vazia', () => {
    // 240 px mostram as linhas 0 a 10 (a 10 cortada); com a folga de 10, vão até a 20.
    expect(janela(0, 240, TOTAL)).toEqual({ inicio: 0, fim: 21, antes: 0, depois: (TOTAL - 21) * ALTURA_DA_LINHA });
    // No fim: as 11 visíveis (19.989 a 19.999) mais 10 de folga acima.
    expect(janela(ALTURA_TOTAL - 240, 240, TOTAL)).toEqual({ inicio: 19_979, fim: TOTAL, antes: 19_979 * ALTURA_DA_LINHA, depois: 0 });
    expect(janela(0, 240, 0)).toEqual({ inicio: 0, fim: 0, antes: 0, depois: 0 });
    expect(janela(500, 240, -3)).toEqual({ inicio: 0, fim: 0, antes: 0, depois: 0 });
  });
});

describe('janela da virtualização', () => {
  it('a altura da linha é a do CSS (22 px)', () => {
    expect(ALTURA_DA_LINHA).toBe(22);
  });

  it('no meio, a linha cortada no topo entra e a folga vai dos dois lados', () => {
    // 1.000 px: a linha 45 está cortada no topo; 1.240 px terminam na 56, que também está cortada.
    expect(janela(1_000, 240, TOTAL)).toEqual({ inicio: 35, fim: 67, antes: 35 * 22, depois: (TOTAL - 67) * 22 });
    expect(janela(50, 44, 100, 0)).toEqual({ inicio: 2, fim: 5, antes: 44, depois: 95 * 22 });
    expect(janela(44, 44, 100, 0)).toEqual({ inicio: 2, fim: 4, antes: 44, depois: 96 * 22 });
  });

  it('antes, as desenhadas e depois somam sempre a altura de todas as linhas', () => {
    for (const rolagem of [0, 1, 21, 22, 5_000, 123_456, ALTURA_TOTAL - 240, ALTURA_TOTAL, ALTURA_TOTAL * 2]) {
      const j = janela(rolagem, 240, TOTAL);
      expect(j.antes + (j.fim - j.inicio) * ALTURA_DA_LINHA + j.depois, String(rolagem)).toBe(ALTURA_TOTAL);
      expect(j.fim - j.inicio, String(rolagem)).toBeLessThanOrEqual(32);
      expect(j.fim - j.inicio, String(rolagem)).toBeGreaterThan(0);
    }
  });

  it('rolagem além do fim, rolagem negativa e altura negativa ficam dentro dos limites', () => {
    expect(janela(ALTURA_TOTAL * 10, 240, TOTAL)).toEqual({ inicio: 19_989, fim: TOTAL, antes: 19_989 * 22, depois: 0 });
    expect(janela(-500, 240, TOTAL)).toEqual(janela(0, 240, TOTAL));
    expect(janela(0, -100, 100)).toEqual({ inicio: 0, fim: 10, antes: 0, depois: 90 * 22 });
    expect(janela(0, 240, 1)).toEqual({ inicio: 0, fim: 1, antes: 0, depois: 0 });
    expect(janela(0, 0, 5, 0)).toEqual({ inicio: 0, fim: 0, antes: 0, depois: 5 * 22 });
  });

  it('a linha com foco fora da janela é desenhada no lugar dela na ordem, antes ou depois; dentro dela, só uma vez', () => {
    const j = { inicio: 10, fim: 13 };
    const dentro = [10, 11, 12].map((indice) => ({ indice, fora: false }));
    expect(indicesDesenhados(j, 2)).toEqual([{ indice: 2, fora: true }, ...dentro]);
    expect(indicesDesenhados(j, 19_999)).toEqual([...dentro, { indice: 19_999, fora: true }]);
    expect(indicesDesenhados(j, 13)).toEqual([...dentro, { indice: 13, fora: true }]);
    expect(indicesDesenhados(j, 11)).toEqual(dentro);
    expect(indicesDesenhados(j, 10)).toEqual(dentro);
    expect(indicesDesenhados(j, -1)).toEqual(dentro);
    expect(indicesDesenhados({ inicio: 0, fim: 0 }, -1)).toEqual([]);
  });
});
