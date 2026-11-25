import { describe, expect, it } from 'vitest';
import { lerContasDoGh } from '../github/contas-do-gh';
import type { ExecutorDoGh, PedidoAoGh, RespostaDoGh } from '../github/executor-do-gh';
import { criarGhDaAtualizacao, traduzirResposta } from './gh-da-atualizacao';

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
const NAO_ACHOU = saiu(1, '', 'gh: Not Found (HTTP 404)');

function montar(quemEnxerga: string) {
  const chamadas: string[] = [];
  const executar: ExecutorDoGh = (_gh, pedido: PedidoAoGh, conta) => {
    chamadas.push(`${pedido.operacao}${conta ? ` como ${conta}` : ''}`);
    if (pedido.operacao === 'contas-do-gh') return Promise.resolve(saiu(0, CONTAS));
    const quem = conta ?? 'trabalho';
    return Promise.resolve(quem === quemEnxerga ? saiu(0, '[]') : NAO_ACHOU);
  };
  const gh = criarGhDaAtualizacao(executar, () => Promise.resolve('C:\\gh\\gh.exe'), 'C:\\dados\\atualizacao',() => Promise.resolve());
  return { gh, chamadas };
}

describe('contas do gh na atualização (D-281)', () => {
  it('lê as contas sem token, a ativa primeiro, marcando a que não vale mais', () => {
    expect(lerContasDoGh(saiu(1, CONTAS))).toEqual([
      { login: 'trabalho', ativa: true, valida: true },
      { login: 'savant', ativa: false, valida: true },
      { login: 'velha', ativa: false, valida: false },
    ]);
    expect(lerContasDoGh(saiu(0, 'não é json'))).toEqual([]);
  });

  it('a conta ativa não enxerga o repositório privado: tenta as outras válidas e lembra a que funcionou', async () => {
    const t = montar('savant');
    expect(await t.gh.lancamentos()).toEqual({ tipo: 'ok', texto: '[]' });
    expect(t.chamadas).toEqual(['lancamentos-do-mimic', 'contas-do-gh', 'lancamentos-do-mimic como savant']);
    t.chamadas.length = 0;
    await t.gh.lancamentos();
    expect(t.chamadas).toEqual(['lancamentos-do-mimic como savant']);
    await t.gh.baixar({ etiqueta: 'v0.18.0-alpha.3', versao: '0.18.0-alpha.3', publicadoEm: 0, arquivo: 'Mimic-0.1.0-8c266b3-windows-x64.zip', tamanho: 1, sha256: 'a'.repeat(64), commit: '8c266b3' });
    expect(t.chamadas.at(-1)).toBe('baixar-do-mimic como savant');
  });

  it('nenhuma conta enxerga: sem-acesso (não é falha)', async () => {
    expect(await montar('ninguem').gh.lancamentos()).toEqual({ tipo: 'sem-acesso' });
    expect(traduzirResposta(NAO_ACHOU)).toEqual({ tipo: 'sem-acesso' });
  });
});
