import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgendaDasContas, INTERVALO_MS, TETO_POR_JANELA } from './agenda-das-contas';
import type { ContaParaConsulta } from './contas-a-consultar';
import type { ResultadoDaConsulta } from './consulta-do-github';

const T0 = Date.UTC(2026, 10, 28, 12, 0, 0);
const S = 1000;

function conta(chave: string): ContaParaConsulta {
  return { chave, pasta: chave === 'padrao' ? null : chave, perfil: chave, owners: [] };
}

const A = conta('C:\\gh\\a');
const B = conta('C:\\gh\\b');
const C = conta('C:\\gh\\c');

interface Cenario {
  agenda: AgendaDasContas;
  /** Instante (relativo a T0) de cada consulta que saiu, por chave. */
  saidas: Map<string, number[]>;
  resultados: Array<{ chave: string; resultado: ResultadoDaConsulta }>;
  /** O que a próxima consulta de cada chave devolve (padrão: ok). */
  responder: Map<string, () => ResultadoDaConsulta | Promise<ResultadoDaConsulta>>;
  aleatorios: number[];
}

function montar(): Cenario {
  const saidas = new Map<string, number[]>();
  const resultados: Cenario['resultados'] = [];
  const responder: Cenario['responder'] = new Map();
  const aleatorios: number[] = [];
  const agenda = new AgendaDasContas({
    consultar: (c) => {
      saidas.set(c.chave, [...(saidas.get(c.chave) ?? []), Date.now() - T0]);
      const fn = responder.get(c.chave);
      return Promise.resolve(fn ? fn() : { tipo: 'ok', data: Date.now(), corpo: {} });
    },
    aoResultado: (c, resultado) => resultados.push({ chave: c.chave, resultado }),
    agora: () => Date.now(),
    agendar: (fn, ms) => {
      const t = setTimeout(fn, ms);
      return () => clearTimeout(t);
    },
    aleatorio: () => aleatorios.shift() ?? 0.5,
  });
  return { agenda, saidas, resultados, responder, aleatorios };
}

const avancar = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** Maior número de consultas da lista em qualquer janela de 5 min. */
function maiorJanela(instantes: number[]): number {
  let maior = 0;
  for (const inicio of instantes) maior = Math.max(maior, instantes.filter((t) => t >= inicio && t < inicio + INTERVALO_MS).length);
  return maior;
}

describe('AgendaDasContas', () => {
  let c: Cenario;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(T0);
    c = montar();
  });

  afterEach(() => {
    c.agenda.encerrar();
    vi.useRealTimers();
  });

  it('escalonadas: 3 contas começam em 0, 100 e 200 s', async () => {
    c.agenda.definirContas([A, B, C]);
    expect(c.agenda.estado(A.chave)).toEqual({ primeira: true, limiteAte: null });
    await avancar(250 * S);
    expect(c.saidas.get(A.chave)).toEqual([0]);
    expect(c.saidas.get(B.chave)).toEqual([100 * S]);
    expect(c.saidas.get(C.chave)).toEqual([200 * S]);
    expect(c.agenda.estado(A.chave).primeira).toBe(false);
    expect(c.agenda.estado(C.chave).primeira).toBe(false);

    // Depois, cada uma a cada 5 min a partir da sua; definir as mesmas contas de novo não reinicia nada.
    c.agenda.definirContas([A, B, C]);
    await avancar(400 * S);
    expect(c.saidas.get(A.chave)).toEqual([0, 300 * S, 600 * S]);
    expect(c.saidas.get(B.chave)).toEqual([100 * S, 400 * S]);
    expect(c.saidas.get(C.chave)).toEqual([200 * S, 500 * S]);
    expect(c.resultados).toHaveLength(7);
  });

  it('CA-18.18: retomou com 3 contas consulta cada uma uma vez em até 30 s', async () => {
    c.agenda.definirContas([A, B, C]);
    await avancar(210 * S);
    c.aleatorios.push(0.1, 0.5, 0.9);
    c.agenda.retomou();
    await avancar(30 * S);
    expect(c.saidas.get(A.chave)).toEqual([0, 213 * S]);
    expect(c.saidas.get(B.chave)).toEqual([100 * S, 225 * S]);
    expect(c.saidas.get(C.chave)).toEqual([200 * S, 237 * S]);
    // Depois, o ciclo segue a partir da consulta da retomada.
    await avancar(270 * S);
    expect(c.saidas.get(A.chave)).toEqual([0, 213 * S]);
    await avancar(3 * S);
    expect(c.saidas.get(A.chave)).toEqual([0, 213 * S, 513 * S]);
  });

  it('CA-18.18: retomou seguido de redeVoltou não duplica a já marcada: no máximo adianta, uma por conta', async () => {
    c.agenda.definirContas([A, B, C]);
    await avancar(210 * S);
    c.aleatorios.push(0.1, 0.5, 0.9);
    c.agenda.retomou();
    c.aleatorios.push(0.99, 0, 0.99);
    c.agenda.redeVoltou();
    await avancar(30 * S);
    expect(c.saidas.get(A.chave)).toEqual([0, 213 * S]);
    expect(c.saidas.get(B.chave)).toEqual([100 * S, 210 * S]);
    expect(c.saidas.get(C.chave)).toEqual([200 * S, 237 * S]);
  });

  it('retomou e redeVoltou 10 vezes com um 429 pendente: nenhuma conta passa de 4 em 5 min e nada sai antes do fim da espera', async () => {
    // A recebe 429 com espera de 200 s na primeira; B nunca tem limite.
    let primeiraDeA = true;
    c.responder.set(A.chave, () => {
      if (!primeiraDeA) return { tipo: 'ok', data: Date.now(), corpo: {} };
      primeiraDeA = false;
      return { tipo: 'limite', ate: Date.now() + 200 * S };
    });
    c.agenda.definirContas([A, B]);
    await avancar(1);
    expect(c.agenda.estado(A.chave)).toEqual({ primeira: true, limiteAte: T0 + 200 * S });

    for (let i = 0; i < 10; i++) {
      c.aleatorios.push(0, 0);
      if (i % 2 === 0) c.agenda.retomou();
      else c.agenda.redeVoltou();
      await c.agenda.consultarAgora();
      await avancar(5 * S);
    }
    await avancar(20 * 60 * S);

    const deA = c.saidas.get(A.chave) ?? [];
    const deB = c.saidas.get(B.chave) ?? [];
    expect(deA[0]).toBe(0);
    expect(deA.slice(1).every((t) => t >= 200 * S)).toBe(true);
    expect(deA[1]).toBe(200 * S);
    expect(maiorJanela(deA)).toBeLessThanOrEqual(TETO_POR_JANELA);
    expect(maiorJanela(deB)).toBe(TETO_POR_JANELA);
    expect(c.agenda.estado(A.chave).primeira).toBe(false);
  });

  it('CA-18.9: 429 com retry-after 120 não deixa consulta sair antes de 120 s', async () => {
    c.responder.set(A.chave, () => ({ tipo: 'limite', ate: Date.now() + 120 * S }));
    c.agenda.definirContas([A]);
    await avancar(1);
    c.responder.delete(A.chave);
    c.aleatorios.push(0);
    c.agenda.retomou();
    await c.agenda.consultarAgora();
    await avancar(119 * S);
    expect(c.saidas.get(A.chave)).toEqual([0]);
    await avancar(1 * S);
    expect(c.saidas.get(A.chave)).toEqual([0, 120 * S]);
    expect(c.agenda.estado(A.chave)).toEqual({ primeira: false, limiteAte: null });
    expect(c.resultados.map((r) => r.resultado.tipo)).toEqual(['limite', 'ok']);
  });

  it('CA-18.10: tirar os workspaces de uma conta para as consultas dela e descarta o resultado em andamento', async () => {
    let soltar: (r: ResultadoDaConsulta) => void = () => undefined;
    c.responder.set(A.chave, () => new Promise<ResultadoDaConsulta>((r) => (soltar = r)));
    c.agenda.definirContas([A, B]);
    await avancar(1);
    expect(c.saidas.get(A.chave)).toEqual([0]);

    c.agenda.definirContas([B]);
    soltar({ tipo: 'ok', data: Date.now(), corpo: {} });
    await avancar(20 * 60 * S);
    expect(c.resultados.some((r) => r.chave === A.chave)).toBe(false);
    expect(c.saidas.get(A.chave)).toEqual([0]);
    expect((c.saidas.get(B.chave) ?? []).length).toBeGreaterThan(1);

    // Sai com consulta só marcada (sem andamento): nada dela sai depois.
    c.agenda.definirContas([B, C]);
    await avancar(1);
    c.agenda.definirContas([B]);
    await avancar(20 * 60 * S);
    expect(c.saidas.get(C.chave)).toBeUndefined();
  });

  it('consulta que lança vira inesperada e a agenda segue; encerrar para tudo', async () => {
    c.responder.set(A.chave, () => Promise.reject(new Error('x')));
    c.agenda.definirContas([A]);
    await avancar(1);
    expect(c.resultados).toEqual([{ chave: A.chave, resultado: { tipo: 'inesperada' } }]);
    c.agenda.encerrar();
    c.agenda.retomou();
    await c.agenda.consultarAgora();
    await avancar(20 * 60 * S);
    expect(c.saidas.get(A.chave)).toEqual([0]);
  });
});
