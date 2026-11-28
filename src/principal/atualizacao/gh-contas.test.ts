import { describe, expect, it } from 'vitest';
import { lerContasDoGh } from '../github/contas-do-gh';
import type { RespostaDoGh } from '../github/executor-do-gh';

const CONTAS = JSON.stringify({
  hosts: {
    'github.com': [
      { state: 'success', active: true, login: 'trabalho' },
      { state: 'success', active: false, login: 'savant' },
      { state: 'failed', active: false, login: 'velha' },
    ],
  },
});
const saiu = (codigo: number, saida = '', erro = ''): RespostaDoGh => ({ tipo: 'saiu', codigo, saida, erro });

describe('contas do gh (D-281)', () => {
  it('lê as contas sem token, a ativa primeiro, marcando a que não vale mais', () => {
    expect(lerContasDoGh(saiu(1, CONTAS))).toEqual([
      { login: 'trabalho', ativa: true, valida: true },
      { login: 'savant', ativa: false, valida: true },
      { login: 'velha', ativa: false, valida: false },
    ]);
    expect(lerContasDoGh(saiu(0, 'não é json'))).toEqual([]);
  });
});
