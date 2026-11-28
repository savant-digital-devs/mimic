import { describe, expect, it } from 'vitest';
import type { Perfil } from '../../compartilhado/identidade';
import type { ContextoDoGh, ExecutorDoGh } from './executor-do-gh';
import { criarServicoDeContasDoGithub } from './servico-de-contas-do-github';

const SAVANT: Perfil = { nome: 'savant', nomeDoAutor: 'Eu', email: 'eu@savant.dev', ghuser: 'eu-savant', ghdir: 'C:\\Users\\eu\\.gh-savant', owners: [] };
const PESSOAL: Perfil = { nome: 'pessoal', nomeDoAutor: 'Eu', email: 'eu@pessoal.dev', ghuser: null, ghdir: null, owners: [] };

function montar() {
  const chamadas: Array<{ operacao: string } & ContextoDoGh> = [];
  const logins: Array<string | null> = [];
  const executar: ExecutorDoGh = (_gh, pedido, contexto) => {
    chamadas.push({ operacao: pedido.operacao, ...contexto });
    const login = contexto.pasta === null ? 'padrao' : 'eu-savant';
    return Promise.resolve({ tipo: 'saiu', codigo: 0, saida: JSON.stringify({ hosts: { 'github.com': [{ login, active: true, state: 'success' }] } }), erro: '' });
  };
  const servico = criarServicoDeContasDoGithub({
    executar,
    localizarGh: () => Promise.resolve('C:\\gh\\gh.exe'),
    perfis: { lista: () => [SAVANT, PESSOAL], pastaDaConta: (nome) => (nome === 'savant' ? SAVANT.ghdir : nome === 'pessoal' ? null : 'C:\\dados\\gh-vazio') },
    iniciarLogin: (_gh, pasta) => {
      logins.push(pasta);
      return { cancelar: () => undefined };
    },
    abrirNoNavegador: () => undefined,
  });
  return { servico, chamadas, logins };
}

describe('contas do GitHub por perfil (F-17)', () => {
  it('lista as contas da pasta padrão e da pasta de cada perfil com ghdir, na fila interativa', async () => {
    const t = montar();
    const estado = await t.servico.estado();
    expect(estado.perfis).toEqual([
      { perfil: null, contas: [{ login: 'padrao', ativa: true, valida: true }] },
      { perfil: 'savant', contas: [{ login: 'eu-savant', ativa: true, valida: true }] },
    ]);
    expect(t.chamadas.every((c) => c.fila === 'interativa')).toBe(true);
  });

  it('a barra de status (soPadrao) consulta só a pasta padrão', async () => {
    const t = montar();
    expect((await t.servico.estado({ soPadrao: true })).perfis).toEqual([{ perfil: null, contas: [{ login: 'padrao', ativa: true, valida: true }] }]);
    expect(t.chamadas).toEqual([{ operacao: 'contas-do-gh', pasta: null, fila: 'interativa' }]);
  });

  it('conectar e sair vão à pasta do perfil; perfil que sumiu é recusado sem rodar o gh', async () => {
    const t = montar();
    await t.servico.conectar('savant');
    expect(t.logins).toEqual(['C:\\Users\\eu\\.gh-savant']);
    await t.servico.sair('savant', 'eu-savant');
    expect(t.chamadas).toEqual([{ operacao: 'sair-da-conta-do-gh', pasta: 'C:\\Users\\eu\\.gh-savant', fila: 'interativa' }]);
    t.chamadas.length = 0;
    await t.servico.sair('sumiu', 'x');
    expect(t.chamadas).toEqual([]);
    expect((await t.servico.estado()).erro).toBe('Perfil sumiu não encontrado');
  });
});
