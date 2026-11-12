import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { comPrazo } from './prazo';

const registrar = vi.hoisted(() => vi.fn());
vi.mock('../log/log', () => ({ registrar }));

beforeEach(() => {
  vi.useFakeTimers();
  registrar.mockClear();
});
afterEach(() => vi.useRealTimers());

function operacaoDe(ms: number, valor: string): { operacao: (sinal: AbortSignal) => Promise<Resultado<string>>; sinal: () => AbortSignal | undefined } {
  let recebido: AbortSignal | undefined;
  return {
    sinal: () => recebido,
    operacao: (sinal) => {
      recebido = sinal;
      return new Promise((resolver) => setTimeout(() => resolver(ok(valor)), ms));
    },
  };
}

describe('comPrazo', () => {
  it('operação de 2.001 ms estoura: TEMPO_ESGOTADO, sinal abortado, resultado tardio descartado e registrado com a duração', async () => {
    const { operacao, sinal } = operacaoDe(2001, 'tarde');
    const resultado = comPrazo(operacao);
    await vi.advanceTimersByTimeAsync(2000);
    expect(await resultado).toEqual(falha('TEMPO_ESGOTADO'));
    expect(sinal()?.aborted).toBe(true);
    expect(registrar).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(registrar).toHaveBeenCalledTimes(1);
    expect(registrar.mock.calls[0]?.[0]).toMatchObject({ codigo: 'arquivos.resultado_tardio', dados: { duracaoMs: 2001 } });
  });

  it('operação de 1.999 ms devolve o resultado dela, sem abortar', async () => {
    const { operacao, sinal } = operacaoDe(1999, 'a tempo');
    const resultado = comPrazo(operacao);
    await vi.advanceTimersByTimeAsync(1999);
    expect(await resultado).toEqual(ok('a tempo'));
    expect(sinal()?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(registrar).not.toHaveBeenCalled();
  });

  it('respeita um limite diferente do padrão', async () => {
    const { operacao } = operacaoDe(300, 'x');
    const resultado = comPrazo(operacao, 100);
    await vi.advanceTimersByTimeAsync(100);
    expect(await resultado).toEqual(falha('TEMPO_ESGOTADO'));
  });

  it('rejeição tardia, depois do estouro, não vira exceção não tratada', async () => {
    const resultado = comPrazo(() => new Promise<Resultado<string>>((_, rejeitar) => setTimeout(() => rejeitar(new Error('x')), 3000)));
    await vi.advanceTimersByTimeAsync(2000);
    expect(await resultado).toEqual(falha('TEMPO_ESGOTADO'));
    await vi.advanceTimersByTimeAsync(2000);
    expect(registrar).toHaveBeenCalledTimes(1);
  });
});
