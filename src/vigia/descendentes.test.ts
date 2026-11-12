import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emExecucao, ObservadorDeDescendentes } from './descendentes';

const SHELL = 100;
const VIGIA = 7;

describe('emExecucao', () => {
  it('só o shell e o próprio vigia no console: parado', () => {
    expect(emExecucao([VIGIA, SHELL], SHELL, VIGIA)).toBe(false);
    expect(emExecucao([SHELL], SHELL, VIGIA)).toBe(false);
    expect(emExecucao([], SHELL, VIGIA)).toBe(false);
  });

  it('qualquer outro PID no console: em execução', () => {
    expect(emExecucao([VIGIA, 555, SHELL], SHELL, VIGIA)).toBe(true);
    expect(emExecucao([555, SHELL], SHELL, VIGIA)).toBe(true);
  });
});

describe('ObservadorDeDescendentes', () => {
  let consoles: Map<number, number[] | 'falha'>;
  let avisos: [number, boolean][];
  let chamadas: number[];
  let observador: ObservadorDeDescendentes;

  beforeEach(() => {
    vi.useFakeTimers();
    consoles = new Map([[SHELL, [VIGIA, SHELL]]]);
    avisos = [];
    chamadas = [];
    observador = new ObservadorDeDescendentes({
      listar: (pid) => {
        chamadas.push(pid);
        const lista = consoles.get(pid);
        if (lista === undefined || lista === 'falha') throw new Error('AttachConsole failed');
        return lista;
      },
      avisar: (pid, valor) => avisos.push([pid, valor]),
      pidProprio: VIGIA,
      intervaloMs: 1000,
      falhasParaDesistir: 3,
    });
  });

  afterEach(() => {
    observador.pararTudo();
    vi.useRealTimers();
  });

  it('avisa o primeiro valor na hora, e depois só as mudanças, a cada intervalo', () => {
    observador.observar(SHELL);
    expect(avisos).toEqual([[SHELL, false]]);
    vi.advanceTimersByTime(3000);
    expect(avisos).toEqual([[SHELL, false]]);
    consoles.set(SHELL, [VIGIA, 555, SHELL]);
    vi.advanceTimersByTime(999);
    expect(avisos).toEqual([[SHELL, false]]);
    vi.advanceTimersByTime(1);
    expect(avisos).toEqual([
      [SHELL, false],
      [SHELL, true],
    ]);
    consoles.set(SHELL, [VIGIA, SHELL]);
    vi.advanceTimersByTime(1000);
    expect(avisos.at(-1)).toEqual([SHELL, false]);
    expect(avisos).toHaveLength(3);
  });

  it('observar de novo o mesmo shell repete o valor atual (o supervisor pode ter perdido o aviso)', () => {
    observador.observar(SHELL);
    observador.observar(SHELL);
    expect(avisos).toEqual([
      [SHELL, false],
      [SHELL, false],
    ]);
    expect(observador.quantos).toBe(1);
  });

  it('falha de consulta (shell saindo) não avisa nada nem derruba os outros; desiste depois de falhas seguidas', () => {
    consoles.set(200, [VIGIA, 200]);
    consoles.set(SHELL, 'falha');
    observador.observar(SHELL);
    observador.observar(200);
    expect(avisos).toEqual([[200, false]]);
    vi.advanceTimersByTime(2000);
    expect(observador.quantos).toBe(1);
    expect(avisos).toEqual([[200, false]]);
    chamadas.length = 0;
    vi.advanceTimersByTime(1000);
    expect(chamadas).toEqual([200]);
  });

  it('uma falha isolada não zera o valor: a consulta seguinte que dá certo só avisa se mudou', () => {
    observador.observar(SHELL);
    consoles.set(SHELL, 'falha');
    vi.advanceTimersByTime(1000);
    consoles.set(SHELL, [VIGIA, SHELL]);
    vi.advanceTimersByTime(1000);
    expect(avisos).toEqual([[SHELL, false]]);
    expect(observador.quantos).toBe(1);
  });

  it('parar deixa de consultar e, sem ninguém observado, o relógio para', () => {
    observador.observar(SHELL);
    observador.parar(SHELL);
    chamadas.length = 0;
    vi.advanceTimersByTime(5000);
    expect(chamadas).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('pararTudo esquece todos', () => {
    consoles.set(200, [VIGIA, 200]);
    observador.observar(SHELL);
    observador.observar(200);
    observador.pararTudo();
    expect(observador.quantos).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
