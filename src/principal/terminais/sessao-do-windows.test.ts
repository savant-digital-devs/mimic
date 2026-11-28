import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { congelamentoDaSessaoDoWindows, PRAZO_PARA_DESCONGELAR_MS } from './sessao-do-windows';

describe('congelamento na sessão do Windows (D-314)', () => {
  let eventos: string[];
  let controle: ReturnType<typeof congelamentoDaSessaoDoWindows>;

  beforeEach(() => {
    vi.useFakeTimers();
    eventos = [];
    controle = congelamentoDaSessaoDoWindows({ congelar: () => eventos.push('congelar'), descongelar: () => eventos.push('descongelar') });
  });
  afterEach(() => vi.useRealTimers());

  it('o prazo é de 10 s', () => {
    expect(PRAZO_PARA_DESCONGELAR_MS).toBe(10_000);
  });

  it('query-session-end congela na hora; sem session-end nem before-quit em 10 s, descongela', () => {
    controle.consulta();
    expect(eventos).toEqual(['congelar']);
    vi.advanceTimersByTime(9999);
    expect(eventos).toEqual(['congelar']);
    vi.advanceTimersByTime(1);
    expect(eventos).toEqual(['congelar', 'descongelar']);
  });

  it('depois de descongelar, a próxima consulta congela de novo (e descongela de novo se outra vez nada vier)', () => {
    controle.consulta();
    vi.advanceTimersByTime(10_000);
    controle.consulta();
    expect(eventos).toEqual(['congelar', 'descongelar', 'congelar']);
    vi.advanceTimersByTime(10_000);
    expect(eventos).toEqual(['congelar', 'descongelar', 'congelar', 'descongelar']);
  });

  it('session-end dentro do prazo: fica congelado para sempre', () => {
    controle.consulta();
    vi.advanceTimersByTime(5000);
    controle.fim();
    vi.advanceTimersByTime(60_000);
    expect(eventos).not.toContain('descongelar');
    controle.consulta();
    vi.advanceTimersByTime(60_000);
    expect(eventos).not.toContain('descongelar');
  });

  it('before-quit dentro do prazo: fica congelado para sempre', () => {
    controle.consulta();
    vi.advanceTimersByTime(5000);
    controle.saindo();
    vi.advanceTimersByTime(60_000);
    expect(eventos).toEqual(['congelar']);
  });

  it('session-end sem consulta antes também congela', () => {
    controle.fim();
    expect(eventos).toEqual(['congelar']);
  });

  it('duas consultas seguidas: o prazo conta da última', () => {
    controle.consulta();
    vi.advanceTimersByTime(8000);
    controle.consulta();
    vi.advanceTimersByTime(8000);
    expect(eventos).not.toContain('descongelar');
    vi.advanceTimersByTime(2000);
    expect(eventos.filter((e) => e === 'descongelar')).toHaveLength(1);
  });
});
