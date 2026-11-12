import { describe, expect, it } from 'vitest';
import { lerPastasLentas, PRAZO_MAXIMO_DA_PASTA_LENTA_MS, prazoDaVerificacao } from './pastas-lentas';

// D-128 (rodada 1 da tarefa 11): no artefato de teste, a sonda demora o tempo pedido para responder sobre certas pastas, e o
// principal estende o prazo delas, para o estado "verificando" ficar observável. Aqui só a leitura do valor (JSON
// `{ "<caminho>": <ms> }`) e o prazo; quem lê a variável de ambiente, e só sob __MIMIC_TESTE__, são a sonda e o principal.

describe('lerPastasLentas', () => {
  it('lê o objeto caminho → ms', () => {
    const lentas = lerPastasLentas(JSON.stringify({ 'C:\\t\\lenta': 20_000, 'D:\\x': 1 }));
    expect([...lentas]).toEqual([
      ['C:\\t\\lenta', 20_000],
      ['D:\\x', 1],
    ]);
  });

  it('ausente, vazio, JSON inválido ou que não é objeto: nenhuma pasta lenta', () => {
    expect(lerPastasLentas(undefined).size).toBe(0);
    expect(lerPastasLentas('').size).toBe(0);
    expect(lerPastasLentas('{').size).toBe(0);
    expect(lerPastasLentas('[1,2]').size).toBe(0);
    expect(lerPastasLentas('"C:\\\\x"').size).toBe(0);
    expect(lerPastasLentas('null').size).toBe(0);
  });

  it('descarta valores que não são inteiros de 1 ms ao teto, e caminho vazio', () => {
    const lentas = lerPastasLentas(JSON.stringify({ a: 0, b: -5, c: 1.5, d: '100', e: PRAZO_MAXIMO_DA_PASTA_LENTA_MS + 1, f: PRAZO_MAXIMO_DA_PASTA_LENTA_MS, '': 10 }));
    expect([...lentas]).toEqual([['f', PRAZO_MAXIMO_DA_PASTA_LENTA_MS]]);
  });

  it('compara o caminho exatamente (como a lista de pastas mudas)', () => {
    const lentas = lerPastasLentas(JSON.stringify({ 'C:\\t\\lenta': 50 }));
    expect(lentas.has('C:\\t\\lenta')).toBe(true);
    expect(lentas.has('C:\\t\\lenta\\')).toBe(false);
    expect(lentas.has('c:\\t\\lenta')).toBe(false);
  });
});

describe('prazoDaVerificacao', () => {
  it('pasta lenta: o prazo normal começa a contar depois da demora; as outras ficam no prazo normal', () => {
    const lentas = new Map([['C:\\t\\lenta', 20_000]]);
    expect(prazoDaVerificacao('C:\\t\\lenta', 2_000, lentas)).toBe(22_000);
    expect(prazoDaVerificacao('C:\\t\\outra', 2_000, lentas)).toBe(2_000);
    expect(prazoDaVerificacao('C:\\t\\lenta', 2_000, new Map())).toBe(2_000);
  });
});
