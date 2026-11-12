import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comPrazo } from './prazo';

vi.mock('../log/log', () => ({ registrar: vi.fn() }));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('comPrazo com operação que lança de forma síncrona', () => {
  it('rejeita e não deixa relógio nem abort fantasma', async () => {
    const operacao = (): never => {
      throw new Error('falha síncrona');
    };
    await expect(comPrazo(operacao as never)).rejects.toThrow('falha síncrona');
    expect(vi.getTimerCount()).toBe(0);
  });
});
