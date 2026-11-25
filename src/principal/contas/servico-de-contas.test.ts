import { describe, expect, it, vi } from 'vitest';
import type { IdDoProvedor } from '../../compartilhado/contas/contrato';
import type { LoginLido, RegistroDeContas } from '../dados/contas-salvas';
import type { PedidoDeUso, RespostaDeUso } from '../rede/uso-das-contas';
import { criarServicoDeContas, INTERVALO_MINIMO_MS, VALIDADE_DA_LEITURA_MS, type ProcessoDeLogin } from './servico-de-contas';

vi.mock('../log/log', () => ({ registrar: () => undefined }));

const LOGIN: LoginLido = { token: 'tok', contaDoProvedor: null, expiraEm: null, email: 'eu@exemplo.dev', plano: 'Max 5x' };
const USO_DO_CLAUDE = { five_hour: { utilization: 30, resets_at: null }, seven_day: { utilization: 10, resets_at: null } };
const USO_DO_CODEX = { plan_type: 'plus', rate_limit: { primary_window: { used_percent: 5 }, secondary_window: { used_percent: 1 } } };

function montar(opcoes: { logins?: Record<string, LoginLido>; programa?: string | null; uso?: (p: PedidoDeUso) => RespostaDeUso } = {}) {
  let registro: RegistroDeContas = { contas: [], ativas: {} };
  const logins = new Map(Object.entries(opcoes.logins ?? { 'C:\\home\\.claude': LOGIN }));
  let relogio = 1_000_000;
  const pedidos: PedidoDeUso[] = [];
  const loginsAbertos: Array<{ programa: string; args: readonly string[]; variaveis: Record<string, string>; terminar: (codigo: number) => void; parado: boolean }> = [];
  const apagadas: string[] = [];
  const servico = criarServicoDeContas({
    arquivo: { ler: () => structuredClone(registro), gravar: (r) => (registro = structuredClone(r)) },
    pastaDoSistema: (p: IdDoProvedor) => (p === 'claude' ? 'C:\\home\\.claude' : 'C:\\home\\.codex'),
    perfilDoSistema: 'C:\\home\\.claude.json',
    pastaPropria: (id) => `C:\\dados\\contas\\${id}`,
    criarPasta: (id) => Promise.resolve(`C:\\dados\\contas\\${id}`),
    apagarPasta: (id) => {
      apagadas.push(id);
      return Promise.resolve();
    },
    lerLogin: (_p, pasta) => Promise.resolve(logins.get(pasta) ?? null),
    pedirUso: (pedido) => {
      pedidos.push(pedido);
      return Promise.resolve(opcoes.uso?.(pedido) ?? { tipo: 'ok', corpo: pedido.provedor === 'claude' ? USO_DO_CLAUDE : USO_DO_CODEX });
    },
    localizar: () => Promise.resolve(opcoes.programa === undefined ? 'C:\\bin\\claude.exe' : opcoes.programa),
    subirLogin: (programa, args, variaveis) => {
      const retornos: Array<(c: number | null) => void> = [];
      const aberto = { programa, args, variaveis, parado: false, terminar: (codigo: number) => retornos.forEach((r) => r(codigo)) };
      loginsAbertos.push(aberto);
      const processo: ProcessoDeLogin = { aoTerminar: (r) => retornos.push(r), parar: () => (aberto.parado = true) };
      return processo;
    },
    agora: () => relogio,
  });
  return { servico, pedidos, logins, loginsAbertos, apagadas, registro: () => registro, passar: (ms: number) => (relogio += ms) };
}

describe('servico de contas', () => {
  it('mostra a conta do sistema com login, com plano, e-mail e limites', async () => {
    const t = montar();
    const [conta, ...resto] = await t.servico.listar(false);
    expect(resto).toEqual([]);
    expect(conta).toEqual({
      id: 'claude-padrao',
      provedor: 'claude',
      apelido: 'Conta do sistema',
      padrao: true,
      ativa: true,
      estado: 'conectada',
      email: 'eu@exemplo.dev',
      plano: 'Max 5x',
      sessao: { percentual: 30, reiniciaEm: null },
      semana: { percentual: 10, reiniciaEm: null },
      semanaDoModelo: null,
      lidoEm: 1_000_000,
    });
    expect(t.pedidos).toEqual([{ provedor: 'claude', token: 'tok', contaDoProvedor: null }]);
  });

  it('sem login no sistema, não há conta', async () => {
    expect(await montar({ logins: {} }).servico.listar(false)).toEqual([]);
  });

  it('lê os limites no máximo a cada minuto; "Atualizar" lê de novo, com intervalo mínimo', async () => {
    const t = montar();
    await t.servico.listar(false);
    t.passar(VALIDADE_DA_LEITURA_MS - 1);
    await t.servico.listar(false);
    expect(t.pedidos).toHaveLength(1);
    await t.servico.listar(true);
    expect(t.pedidos).toHaveLength(2);
    t.passar(INTERVALO_MINIMO_MS - 1);
    await t.servico.listar(true);
    expect(t.pedidos).toHaveLength(2);
    t.passar(VALIDADE_DA_LEITURA_MS);
    await t.servico.listar(false);
    expect(t.pedidos).toHaveLength(3);
  });

  it('login recusado é expirada; sem resposta mantém a última leitura', async () => {
    let resposta: RespostaDeUso = { tipo: 'ok', corpo: USO_DO_CLAUDE };
    const t = montar({ uso: () => resposta });
    await t.servico.listar(false);
    resposta = { tipo: 'sem-resposta' };
    t.passar(VALIDADE_DA_LEITURA_MS);
    const [semResposta] = await t.servico.listar(false);
    expect(semResposta).toMatchObject({ estado: 'sem-resposta', sessao: { percentual: 30 }, lidoEm: 1_000_000 });
    resposta = { tipo: 'recusado' };
    t.passar(VALIDADE_DA_LEITURA_MS);
    expect((await t.servico.listar(false))[0]).toMatchObject({ estado: 'expirada', sessao: null, lidoEm: null });
  });

  it('conectar cria a pasta própria, abre o login com a pasta na variável do programa e acompanha até terminar', async () => {
    const t = montar();
    const resultado = await t.servico.conectar('codex', 'Trabalho');
    expect(resultado).toEqual({ ok: true, valor: { id: 'codex-1' } });
    expect(t.loginsAbertos[0]).toMatchObject({ args: ['login'], variaveis: { CODEX_HOME: 'C:\\dados\\contas\\codex-1' } });
    expect((await t.servico.listar(false)).find((c) => c.id === 'codex-1')).toMatchObject({ estado: 'conectando', apelido: 'Trabalho', padrao: false, ativa: true });
    t.logins.set('C:\\dados\\contas\\codex-1', { ...LOGIN, email: 'trabalho@exemplo.dev', plano: 'Plus' });
    t.loginsAbertos[0]!.terminar(0);
    expect((await t.servico.listar(false)).find((c) => c.id === 'codex-1')).toMatchObject({ estado: 'conectada', email: 'trabalho@exemplo.dev', plano: 'Plus', sessao: { percentual: 5, reiniciaEm: null } });
  });

  it('sem o programa instalado, conectar recusa e a conta sem login diz "sem-programa"', async () => {
    const t = montar({ programa: null });
    expect(await t.servico.conectar('codex', 'X')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(t.registro().contas).toEqual([]);
  });

  it('ativar troca a conta do Kaiser; a própria vai por CLAUDE_CONFIG_DIR, a do sistema sem variável', async () => {
    const t = montar();
    await t.servico.conectar('claude', 'Conta 2');
    expect(t.loginsAbertos[0]).toMatchObject({ args: ['auth', 'login'], variaveis: { CLAUDE_CONFIG_DIR: 'C:\\dados\\contas\\claude-1' } });
    expect(t.servico.variaveisDoKaiser()).toEqual({});
    expect(await t.servico.alterar({ id: 'claude-1', acao: 'ativar' })).toEqual({ ok: true, valor: null });
    expect(t.servico.variaveisDoKaiser()).toEqual({ CLAUDE_CONFIG_DIR: 'C:\\dados\\contas\\claude-1' });
    const ativas = (await t.servico.listar(false)).filter((c) => c.ativa).map((c) => c.id);
    expect(ativas).toEqual(['claude-1']);
    await t.servico.alterar({ id: 'claude-padrao', acao: 'ativar' });
    expect(t.servico.variaveisDoKaiser()).toEqual({});
  });

  it('renomeia, inclusive a do sistema', async () => {
    const t = montar();
    await t.servico.alterar({ id: 'claude-padrao', acao: 'renomear', apelido: 'Pessoal' });
    expect((await t.servico.listar(false))[0]?.apelido).toBe('Pessoal');
  });

  it('remover para o login, apaga a pasta e tira a conta; a do sistema não sai', async () => {
    const t = montar();
    await t.servico.conectar('claude', 'Conta 2');
    await t.servico.alterar({ id: 'claude-1', acao: 'ativar' });
    expect(await t.servico.alterar({ id: 'claude-1', acao: 'remover' })).toEqual({ ok: true, valor: null });
    expect(t.loginsAbertos[0]!.parado).toBe(true);
    expect(t.apagadas).toEqual(['claude-1']);
    expect(t.registro()).toEqual({ contas: [], ativas: {} });
    expect(await t.servico.alterar({ id: 'claude-padrao', acao: 'remover' })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await t.servico.alterar({ id: 'nao-existe', acao: 'ativar' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });
});
