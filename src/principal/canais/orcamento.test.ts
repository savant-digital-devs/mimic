import { describe, expect, it, vi } from 'vitest';
import { cabeNoOrcamento } from './orcamento';

const LIMITE = 1_048_576;
const TETO_MS = 200;

/** Roda `fn` e devolve a duração em ms. */
function medir(fn: () => void): number {
  const inicio = performance.now();
  fn();
  return performance.now() - inicio;
}

describe('cabeNoOrcamento: valores normais', () => {
  it.each([
    ['objeto simples', { texto: 'oi', n: 3, ok: true, nada: null }],
    ['lista de textos', { args: ['a', 'b'] }],
    ['vazio', {}],
    ['indefinido', undefined],
    ['Uint8Array pequeno', { bytes: new Uint8Array(10) }],
  ])('aceita %s', (_nome, valor) => {
    expect(cabeNoOrcamento(valor, LIMITE)).toBe(true);
  });

  it('conta bytes UTF-8, não caracteres', () => {
    expect(cabeNoOrcamento({ t: '€'.repeat(30) }, 64)).toBe(false);
    expect(cabeNoOrcamento({ t: 'x'.repeat(30) }, 64)).toBe(true);
  });

  it('texto logo abaixo do limite passa e acima não', () => {
    expect(cabeNoOrcamento({ texto: 'x'.repeat(1_048_000) }, LIMITE)).toBe(true);
    expect(cabeNoOrcamento({ texto: 'x'.repeat(LIMITE) }, LIMITE)).toBe(false);
  });
});

describe('cabeNoOrcamento: entradas hostis são recusadas rápido e sem alocar', () => {
  it('nunca chama JSON.stringify', () => {
    const espiao = vi.spyOn(JSON, 'stringify');
    try {
      cabeNoOrcamento({ a: [1, 2, 3], b: 'x' }, LIMITE);
      cabeNoOrcamento(new Array(1e9), LIMITE);
      expect(espiao).not.toHaveBeenCalled();
    } finally {
      espiao.mockRestore();
    }
  });

  it('array esparso de 1e9 posições (poucos bytes no IPC) é recusado pelo length', () => {
    const esparso = new Array(1e9);
    let resposta = true;
    expect(medir(() => (resposta = cabeNoOrcamento({ texto: esparso }, LIMITE)))).toBeLessThan(TETO_MS);
    expect(resposta).toBe(false);
  });

  it('array com length no máximo (2**32 - 1) é recusado sem iterar', () => {
    const gigante: unknown[] = [];
    gigante.length = 2 ** 32 - 1;
    let resposta = true;
    expect(medir(() => (resposta = cabeNoOrcamento(gigante, LIMITE)))).toBeLessThan(TETO_MS);
    expect(resposta).toBe(false);
  });

  it('array esparso abaixo do limite conta pelo length, não pelos elementos presentes', () => {
    const esparso: unknown[] = [];
    esparso.length = 900_000;
    esparso[0] = 'x';
    expect(cabeNoOrcamento(esparso, 800_000)).toBe(false);
  });

  it('string de 2 MiB é recusada', () => {
    const texto = 'a'.repeat(2 * 1_048_576);
    let resposta = true;
    expect(medir(() => (resposta = cabeNoOrcamento({ texto }, LIMITE)))).toBeLessThan(TETO_MS);
    expect(resposta).toBe(false);
  });

  it('objeto com 10 mil níveis é recusado sem estourar a pilha', () => {
    let fundo: Record<string, unknown> = {};
    const raiz = fundo;
    for (let i = 0; i < 10_000; i += 1) {
      const filho: Record<string, unknown> = {};
      fundo.a = filho;
      fundo = filho;
    }
    let resposta = true;
    expect(medir(() => (resposta = cabeNoOrcamento(raiz, LIMITE)))).toBeLessThan(TETO_MS);
    expect(resposta).toBe(false);
  });

  it('array aninhado em 10 mil níveis também', () => {
    let valor: unknown[] = [];
    for (let i = 0; i < 10_000; i += 1) valor = [valor];
    expect(cabeNoOrcamento(valor, LIMITE)).toBe(false);
  });

  it('objeto com muitas chaves é recusado', () => {
    const muitas: Record<string, number> = {};
    for (let i = 0; i < 300_000; i += 1) muitas[`chave${i}`] = i;
    let resposta = true;
    expect(medir(() => (resposta = cabeNoOrcamento(muitas, LIMITE)))).toBeLessThan(TETO_MS);
    expect(resposta).toBe(false);
  });

  it('Uint8Array, ArrayBuffer e DataView grandes são medidos pelo byteLength', () => {
    expect(cabeNoOrcamento({ b: new Uint8Array(2 * LIMITE) }, LIMITE)).toBe(false);
    expect(cabeNoOrcamento(new ArrayBuffer(2 * LIMITE), LIMITE)).toBe(false);
    expect(cabeNoOrcamento(new DataView(new ArrayBuffer(2 * LIMITE)), LIMITE)).toBe(false);
    expect(cabeNoOrcamento(new Float64Array(LIMITE), LIMITE)).toBe(false);
  });

  it.each([
    ['Map', new Map()],
    ['Set', new Set()],
    ['Date', new Date()],
    ['Error', new Error('x')],
    ['função', () => 1],
    ['símbolo', Symbol('x')],
    ['bigint', 10n],
    ['instância de classe', new (class Coisa {})()],
  ])('recusa tipo que o contrato não usa: %s', (_nome, valor) => {
    expect(cabeNoOrcamento({ v: valor }, LIMITE)).toBe(false);
  });
});
