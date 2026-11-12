import { describe, expect, it } from 'vitest';
import { percentil } from '../../apoio/estatistica';

describe('percentil (posto mais próximo)', () => {
  it('p95 de 20 valores é o 19º', () => {
    const valores = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(percentil(valores, 95)).toBe(19);
  });

  it('não depende da ordem de entrada e não altera a lista', () => {
    const valores = [50, 10, 40, 20, 30];
    expect(percentil(valores, 50)).toBe(30);
    expect(percentil(valores, 100)).toBe(50);
    expect(valores).toEqual([50, 10, 40, 20, 30]);
  });

  it('um valor só é todos os percentis; lista vazia dá NaN', () => {
    expect(percentil([7], 95)).toBe(7);
    expect(percentil([], 95)).toBeNaN();
  });
});
