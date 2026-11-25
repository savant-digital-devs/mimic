import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EstadoDoServidor } from '../../compartilhado/linguagem/contrato';
import { esperarIndexacao } from './esperar-indexacao';

// D-273: a ação pedida durante a indexação espera e roda sozinha.

function cenario(inicial: EstadoDoServidor | null) {
  let estado = inicial;
  let valida = true;
  const ouvintes = new Set<() => void>();
  const aoFicarPronto = vi.fn();
  const aoDesistir = vi.fn();
  const espera = esperarIndexacao({
    estado: () => estado,
    assinar: (ouvinte) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    continuaValida: () => valida,
    aoFicarPronto,
    aoDesistir,
    prazoMs: 1000,
  });
  const mudar = (novo: EstadoDoServidor | null): void => {
    estado = novo;
    for (const o of [...ouvintes]) o();
  };
  return { espera, mudar, aoFicarPronto, aoDesistir, ouvintes, sair: () => (valida = false) };
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('esperarIndexacao', () => {
  it('indexando → pronto: roda a ação uma vez e para de ouvir', async () => {
    const c = cenario('carregando');
    c.mudar('carregando');
    expect(c.aoFicarPronto).not.toHaveBeenCalled();
    c.mudar('pronto');
    c.mudar('pronto');
    await Promise.resolve();
    expect(c.aoFicarPronto).toHaveBeenCalledTimes(1);
    expect(c.ouvintes.size).toBe(0);
    vi.advanceTimersByTime(5000);
    expect(c.aoDesistir).not.toHaveBeenCalled();
  });

  it('a pessoa mudou de lugar: some sem rodar nem avisar', async () => {
    const c = cenario('iniciando');
    c.sair();
    c.mudar('pronto');
    await Promise.resolve();
    expect(c.aoFicarPronto).not.toHaveBeenCalled();
    expect(c.aoDesistir).not.toHaveBeenCalled();
    expect(c.ouvintes.size).toBe(0);
  });

  it('o servidor caiu em erro: desiste com o motivo', () => {
    const c = cenario('carregando');
    c.mudar('erro');
    expect(c.aoDesistir).toHaveBeenCalledWith('saiu-do-caminho');
  });

  it('o prazo acaba: desiste por prazo', () => {
    const c = cenario('carregando');
    vi.advanceTimersByTime(1000);
    expect(c.aoDesistir).toHaveBeenCalledWith('prazo');
    expect(c.ouvintes.size).toBe(0);
  });

  it('cancelar (Esc ou outra ação) encerra sem rodar', async () => {
    const c = cenario('carregando');
    c.espera.cancelar();
    c.mudar('pronto');
    vi.advanceTimersByTime(5000);
    await Promise.resolve();
    expect(c.aoFicarPronto).not.toHaveBeenCalled();
    expect(c.aoDesistir).not.toHaveBeenCalled();
  });
});
