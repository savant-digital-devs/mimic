import { beforeEach, describe, expect, it } from 'vitest';
import { AvisosDoAgente } from './avisos-do-agente';

const T1 = { id: 't1', projetoId: 'p1' };
const T2 = { id: 't2', projetoId: 'p1' };
const T3 = { id: 't3', projetoId: 'p2' };

describe('AvisosDoAgente', () => {
  let instante: number;
  let mudancas: number;
  let avisos: AvisosDoAgente;

  beforeEach(() => {
    instante = 1000;
    mudancas = 0;
    let proximo = 0;
    avisos = new AvisosDoAgente({ agora: () => instante, idNovo: () => `a${++proximo}` });
    avisos.aoMudar(() => mudancas++);
  });

  it('CA-18.3: waiting fora da tela gera um aviso; busy para idle fora da tela gera um aviso; waiting com o terminal visível e a janela em foco não gera', () => {
    avisos.status(T1, 'waiting');
    expect(avisos.avisos()).toEqual([{ id: 'a1', terminalId: 't1', projetoId: 'p1', quando: 1000, lido: false }]);
    expect(mudancas).toBe(1);

    avisos.status(T2, 'busy');
    expect(avisos.avisos()).toHaveLength(1);
    instante = 2000;
    avisos.status(T2, 'idle');
    expect(avisos.avisos().map((a) => a.terminalId).sort()).toEqual(['t1', 't2']);

    // idle sem ter passado por busy (o Claude acabou de abrir) não é fim de turno.
    avisos.status(T3, 'idle');
    expect(avisos.avisos().some((a) => a.terminalId === 't3')).toBe(false);

    avisos.visivel('t3', true);
    avisos.status(T3, 'waiting');
    avisos.status(T3, 'busy');
    avisos.status(T3, 'idle');
    expect(avisos.avisos().some((a) => a.terminalId === 't3')).toBe(false);
  });

  it('CA-18.3: o terminal ficar visível com a janela em foco tira o aviso; visível sem foco não tira', () => {
    avisos.status(T1, 'waiting');
    avisos.visivel('t1', false);
    expect(avisos.avisos()).toHaveLength(1);
    // Visível sem foco também conta como fora da tela para um aviso novo.
    avisos.status(T1, 'busy');
    avisos.status(T1, 'waiting');
    expect(avisos.avisos()).toHaveLength(1);
    avisos.visivel('t2', true);
    expect(avisos.avisos()).toHaveLength(1);
    const antes = mudancas;
    avisos.visivel('t1', true);
    expect(avisos.avisos()).toEqual([]);
    expect(mudancas).toBe(antes + 1);
    avisos.visivel(null, true);
    expect(mudancas).toBe(antes + 1);
  });

  it('CA-18.16: o aviso some quando o terminal sai, quando o projeto fecha e quando o status volta a busy', () => {
    avisos.status(T1, 'waiting');
    avisos.status(T2, 'waiting');
    avisos.status(T3, 'waiting');
    avisos.status(T1, 'busy');
    expect(avisos.avisos().map((a) => a.terminalId).sort()).toEqual(['t2', 't3']);
    avisos.terminalSaiu('t2');
    expect(avisos.avisos().map((a) => a.terminalId)).toEqual(['t3']);
    avisos.projetoFechou('p2');
    expect(avisos.avisos()).toEqual([]);
    // O status de um terminal que saiu é esquecido: idle depois não vira fim de turno.
    avisos.status(T2, 'idle');
    expect(avisos.avisos()).toEqual([]);
    const antes = mudancas;
    avisos.terminalSaiu('nenhum');
    avisos.projetoFechou('nenhum');
    expect(mudancas).toBe(antes);
  });

  it('dois waiting seguidos: um aviso', () => {
    avisos.status(T1, 'waiting');
    instante = 5000;
    avisos.status(T1, 'waiting');
    expect(avisos.avisos()).toEqual([{ id: 'a1', terminalId: 't1', projetoId: 'p1', quando: 5000, lido: false }]);
    // busy tira; o aviso novo de busy->idle, seguido de waiting, também continua um só (só o horário muda).
    avisos.status(T1, 'busy');
    expect(avisos.avisos()).toEqual([]);
    avisos.status(T1, 'idle');
    expect(avisos.avisos()).toEqual([{ id: 'a2', terminalId: 't1', projetoId: 'p1', quando: 5000, lido: false }]);
    instante = 9000;
    avisos.status(T1, 'waiting');
    expect(avisos.avisos()).toEqual([{ id: 'a2', terminalId: 't1', projetoId: 'p1', quando: 9000, lido: false }]);
  });

  it('status null (o Claude saiu, a sessão foi limpa) tira o aviso do terminal', () => {
    avisos.status(T1, 'waiting');
    avisos.status(T2, 'waiting');
    const antes = mudancas;
    avisos.status(T1, null);
    expect(avisos.avisos().map((a) => a.terminalId)).toEqual(['t2']);
    expect(mudancas).toBe(antes + 1);
    avisos.status(T1, null);
    expect(mudancas).toBe(antes + 1);
  });

  it('marcarLido marca só o aviso que existe', () => {
    avisos.status(T1, 'waiting');
    expect(avisos.marcarLido('a1')).toBe(true);
    expect(avisos.marcarLido('zzz')).toBe(false);
    expect(avisos.avisos()).toEqual([{ id: 'a1', terminalId: 't1', projetoId: 'p1', quando: 1000, lido: true }]);
    const desligar = avisos.aoMudar(() => {
      throw new Error('desligado');
    });
    desligar();
    avisos.terminalSaiu('t1');
    expect(avisos.avisos()).toEqual([]);
  });
});
