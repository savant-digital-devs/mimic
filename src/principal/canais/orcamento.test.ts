import { describe, expect, it, vi } from 'vitest';
import { cabeNoOrcamento } from './orcamento';

const LIMITE = 1_048_576;
/** Rede de segurança contra regressão patológica (não é o que o teste prova): bem acima de qualquer carga de máquina. */
const TETO_DE_SANIDADE_MS = 2000;

/**
 * O custo se prova por contagem, não por relógio: o teste conta quantas leituras o medidor faz no valor hostil
 * (Proxy) e exige que fiquem dentro do que o orçamento permite. Determinístico, não depende da carga da máquina.
 */
interface Sonda<T extends object> {
  proxy: T;
  leituras: () => number;
  listagens: () => number;
}

function sondar<T extends object>(alvo: T): Sonda<T> {
  let leituras = 0;
  let listagens = 0;
  const proxy = new Proxy(alvo, {
    get(a, chave, receptor) {
      leituras += 1;
      return Reflect.get(a, chave, receptor);
    },
    ownKeys(a) {
      listagens += 1;
      return Reflect.ownKeys(a);
    },
  });
  return { proxy, leituras: () => leituras, listagens: () => listagens };
}

function comTetoDeSanidade(fn: () => boolean): boolean {
  const inicio = performance.now();
  const resposta = fn();
  expect(performance.now() - inicio).toBeLessThan(TETO_DE_SANIDADE_MS);
  return resposta;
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
    const esparso = sondar(new Array(1e9));
    expect(comTetoDeSanidade(() => cabeNoOrcamento({ texto: esparso.proxy }, LIMITE))).toBe(false);
    // Só o length foi lido: nenhuma listagem de chaves, nenhum elemento.
    expect(esparso.listagens()).toBe(0);
    expect(esparso.leituras()).toBe(1);
  });

  it('array com length no máximo (2**32 - 1) é recusado sem iterar', () => {
    const gigante: unknown[] = [];
    gigante.length = 2 ** 32 - 1;
    const sonda = sondar(gigante);
    expect(comTetoDeSanidade(() => cabeNoOrcamento(sonda.proxy, LIMITE))).toBe(false);
    expect(sonda.listagens()).toBe(0);
    expect(sonda.leituras()).toBe(1);
  });

  it('array esparso abaixo do limite conta pelo length, não pelos elementos presentes', () => {
    const esparso: unknown[] = [];
    esparso.length = 900_000;
    esparso[0] = 'x';
    expect(cabeNoOrcamento(esparso, 800_000)).toBe(false);
  });

  it('string de 2 MiB é recusada', () => {
    const texto = 'a'.repeat(2 * 1_048_576);
    const byteLength = vi.spyOn(Buffer, 'byteLength');
    try {
      expect(comTetoDeSanidade(() => cabeNoOrcamento({ texto }, LIMITE))).toBe(false);
      // O length já recusou: o texto nunca foi convertido para medir bytes.
      expect(byteLength.mock.calls.some(([arg]) => arg === texto)).toBe(false);
    } finally {
      byteLength.mockRestore();
    }
  });

  it('objeto com 10 mil níveis é recusado sem estourar a pilha', () => {
    let fundo: Record<string, unknown> = {};
    const raiz = fundo;
    for (let i = 0; i < 10_000; i += 1) {
      const filho: Record<string, unknown> = {};
      fundo.a = filho;
      fundo = filho;
    }
    expect(comTetoDeSanidade(() => cabeNoOrcamento(raiz, LIMITE))).toBe(false);
  });

  it('a profundidade máxima corta a descida: só ~32 níveis são visitados em 10 mil', () => {
    let leituras = 0;
    const embrulhar = (alvo: object): object =>
      new Proxy(alvo, {
        get(a, chave, receptor) {
          leituras += 1;
          return Reflect.get(a, chave, receptor);
        },
      });
    let fundo: Record<string, unknown> = {};
    const niveis: Record<string, unknown>[] = [fundo];
    for (let i = 0; i < 10_000; i += 1) {
      const filho: Record<string, unknown> = {};
      fundo.a = filho;
      fundo = filho;
      niveis.push(filho);
    }
    // Cada nível é embrulhado de baixo para cima, para o pai apontar para o proxy do filho.
    let abaixo: object | undefined;
    for (let i = niveis.length - 1; i >= 0; i -= 1) {
      const nivel = niveis[i] as Record<string, unknown>;
      if (abaixo) nivel.a = abaixo;
      abaixo = embrulhar(nivel);
    }
    expect(cabeNoOrcamento(abaixo, LIMITE)).toBe(false);
    expect(leituras).toBeLessThanOrEqual(40);
  });

  it('array aninhado em 10 mil níveis também', () => {
    let valor: unknown[] = [];
    for (let i = 0; i < 10_000; i += 1) valor = [valor];
    expect(cabeNoOrcamento(valor, LIMITE)).toBe(false);
  });

  it('objeto com muitas chaves é recusado e para de ler ao estourar o orçamento', () => {
    const muitas: Record<string, number> = {};
    for (let i = 0; i < 20_000; i += 1) muitas[`chave${i}`] = i;
    const sonda = sondar(muitas);
    // Limitação do Proxy: ele vê as leituras de valor, não a enumeração interna do for...in; o que se prova é o corte por leituras.
    // Orçamento pequeno de propósito: a regra é a mesma do limite de 1 MiB e o Proxy fica barato.
    expect(comTetoDeSanidade(() => cabeNoOrcamento(sonda.proxy, 8192))).toBe(false);
    // Cada chave custa pelo menos 4 bytes: nunca mais que 8192 / 4 leituras, bem abaixo das 20 mil chaves.
    expect(sonda.leituras()).toBeLessThanOrEqual(8192 / 4);
  });

  describe('objeto com muitas chaves que cabe', () => {
    // 100 chaves de 4 bytes com valor null: 2 (chaves) + 100 * (4 da chave + 4 de custo mínimo + 4 do null) = 1202.
    const objeto: Record<string, null> = {};
    for (let i = 0; i < 100; i += 1) objeto[`c${String(i).padStart(3, '0')}`] = null;
    const CUSTO_REAL = 2 + 100 * (4 + 4 + 4);

    it('objeto com muitas chaves que cabe é aceito (folga de ~20%)', () => {
      expect(cabeNoOrcamento(objeto, CUSTO_REAL + 250)).toBe(true);
      expect(cabeNoOrcamento(objeto, 1321)).toBe(true);
    });

    it('no limite exato do custo passa e um byte abaixo não', () => {
      expect(cabeNoOrcamento(objeto, CUSTO_REAL)).toBe(true);
      expect(cabeNoOrcamento(objeto, CUSTO_REAL - 1)).toBe(false);
    });
  });

  it('Uint8Array, ArrayBuffer e DataView grandes são medidos pelo byteLength', () => {
    expect(cabeNoOrcamento({ b: new Uint8Array(2 * LIMITE) }, LIMITE)).toBe(false);
    expect(cabeNoOrcamento(new ArrayBuffer(2 * LIMITE), LIMITE)).toBe(false);
    expect(cabeNoOrcamento(new DataView(new ArrayBuffer(2 * LIMITE)), LIMITE)).toBe(false);
    expect(cabeNoOrcamento(new Float64Array(LIMITE), LIMITE)).toBe(false);
  });

  it('array denso de 1 milhão de undefined é recusado pelo length, sem enumerar nem empilhar', () => {
    const denso = new Array<undefined>(1_000_000).fill(undefined);
    const sonda = sondar(denso);
    expect(comTetoDeSanidade(() => cabeNoOrcamento({ a: sonda.proxy }, LIMITE))).toBe(false);
    expect(sonda.listagens()).toBe(0);
    expect(sonda.leituras()).toBe(1);
  });

  it('DAG (o mesmo filho referenciado mil vezes, 3 KB no fio) é recusado em poucos ms: cada visita é cobrada', () => {
    const filho = sondar(new Array<undefined>(1000).fill(undefined));
    const dag = new Array<unknown>(1000).fill(filho.proxy);
    expect(comTetoDeSanidade(() => cabeNoOrcamento(dag, LIMITE))).toBe(false);
    // Cada visita custa ~5 mil bytes: o orçamento de 1 MiB acaba em ~210 visitas, não nas 1000 do fio.
    const visitas = filho.listagens();
    expect(visitas).toBeLessThan(250);
  });

  it('o mesmo filho pequeno referenciado poucas vezes passa (cada visita custa, mas o orçamento é de todos)', () => {
    const filho = { a: 1 };
    expect(cabeNoOrcamento([filho, filho, filho], LIMITE)).toBe(true);
  });

  it('DAG pequeno cuja soma das visitas passa do orçamento é recusado', () => {
    const filho = { texto: 'x'.repeat(1000) };
    expect(cabeNoOrcamento(new Array<unknown>(2000).fill(filho), LIMITE)).toBe(false);
  });

  it('muitas chaves com valor undefined são recusadas ao estourar o orçamento', () => {
    const muitas: Record<string, undefined> = {};
    for (let i = 0; i < 20_000; i += 1) muitas[`k${i}`] = undefined;
    const sonda = sondar(muitas);
    expect(comTetoDeSanidade(() => cabeNoOrcamento(sonda.proxy, 8192))).toBe(false);
    expect(sonda.leituras()).toBeLessThanOrEqual(8192 / 4);
  });

  it('propriedade não indexada de array é recusada (string de 100 MB em a.extra não passa por "cabe")', () => {
    const lista: unknown[] = ['a'];
    (lista as unknown as Record<string, unknown>).extra = 'x'.repeat(2 * LIMITE);
    expect(cabeNoOrcamento(lista, LIMITE)).toBe(false);
    const comNome: unknown[] = [];
    (comNome as unknown as Record<string, unknown>).qualquer = 1;
    expect(cabeNoOrcamento(comNome, LIMITE)).toBe(false);
  });

  it('vista pequena sobre buffer grande conta o buffer inteiro', () => {
    const grande = new ArrayBuffer(4 * LIMITE);
    expect(cabeNoOrcamento({ v: new Uint8Array(grande, 0, 10) }, LIMITE)).toBe(false);
    expect(cabeNoOrcamento({ v: new DataView(grande, 8, 4) }, LIMITE)).toBe(false);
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
