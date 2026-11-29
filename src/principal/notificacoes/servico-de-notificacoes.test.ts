import { describe, expect, it, vi } from 'vitest';
import type { Perfil } from '../../compartilhado/identidade';
import { ok, type Resultado } from '../../compartilhado/erros';
import type { ProjetoNaBarra, VisaoDosProjetos, WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import type { Leitura } from '../dados/armazem';
import { NotificacoesPadrao, type Notificacoes } from '../dados/esquemas';
import type { LeitorDeRemoto, RemotoDoProjeto } from '../git/remoto';
import type { EventoDeLog } from '../log/log';
import { AvisosDoAgente } from './avisos-do-agente';
import type { ResultadoDaConsulta } from './consulta-do-github';
import type { ContaParaConsulta } from './contas-a-consultar';
import { RegistroDeAvisos } from './registro-de-avisos';
import { repositoriosDosProjetos } from './repositorios-dos-projetos';
import { ServicoDeNotificacoes } from './servico-de-notificacoes';

// O serviço do sino com o registro e os avisos do agente de verdade, e tudo de fora falso: projetos, perfis, remoto, `gh`,
// navegador e relógio. Nada espera de verdade: as consultas saem por `consultarAgora`.

const MIN = 60_000;
const T0 = Date.parse('2026-11-28T12:00:00Z');
const iso = (ms: number): string => new Date(ms).toISOString();

const PASTA_SAVANT = 'C:\\gh\\savant';
const PERFIS: Perfil[] = [{ nome: 'savant', nomeDoAutor: 'Ana', email: 'ana@savant', ghuser: null, ghdir: PASTA_SAVANT, owners: [] }];

const ws = (id: string, nome: string, perfil: string | null, projetoIds: string[]): WorkspaceNaBarra =>
  ({ id, nome, perfil, projetoIds, icone: 'pasta', cor: 'azul', tema: 'padrao', pastaRaiz: null, indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 } }) as unknown as WorkspaceNaBarra;
const proj = (id: string, workspaceId: string): ProjetoNaBarra =>
  ({ id, pastaId: `${id}-pasta`, nome: `Nome ${id}`, cor: 'azul', caminho: `C:\\${id}`, estado: 'disponivel', motivo: null, interface: {}, workspaceId }) as unknown as ProjetoNaBarra;

interface Cenario {
  /** Projeto → [workspace, dono/nome do origin, branch]. */
  projetos: Record<string, [string, string | null, string | null]>;
  workspaces: [string, string, string | null][];
}

function montar(cenario: Cenario, inicial: Notificacoes = NotificacoesPadrao) {
  const relogio = { agora: T0 };
  let id = 0;
  const idNovo = () => `aviso-${(id += 1)}`;
  const ouvintesDosProjetos: ((v: VisaoDosProjetos) => void)[] = [];
  const montarVisao = (): VisaoDosProjetos => ({
    projetos: Object.entries(cenario.projetos).map(([pid, [wid]]) => proj(pid, wid)),
    ativoId: null,
    workspaces: cenario.workspaces.map(([wid, nome, perfil]) => ws(wid, nome, perfil, Object.entries(cenario.projetos).filter(([, [w]]) => w === wid).map(([pid]) => pid))),
    workspaceAtivoId: cenario.workspaces[0]?.[0] ?? null,
  });
  let visao = montarVisao();
  const projetos = {
    visao: () => visao,
    aoMudar: (fn: (v: VisaoDosProjetos) => void) => {
      ouvintesDosProjetos.push(fn);
      return () => undefined;
    },
    raizDe: (pid: string) => (cenario.projetos[pid] ? `C:\\${pid}` : null),
    ativar: vi.fn<(pid: string) => Promise<Resultado<void>>>(async () => ok(undefined)),
  };
  const mudarProjetos = () => {
    visao = montarVisao();
    for (const fn of ouvintesDosProjetos) fn(visao);
  };
  const pastas = { savant: PASTA_SAVANT };
  const ouvintesDosPerfis: (() => void)[] = [];
  const perfis = {
    lista: () => PERFIS,
    pastaDaConta: (nome: string | null) => (nome === 'savant' ? pastas.savant : null),
    pastaVazia: () => 'C:\\dados\\vazia',
    aoMudar: (fn: () => void) => {
      ouvintesDosPerfis.push(fn);
      return () => undefined;
    },
  };
  /** O `ghdir` do perfil savant passa a ser outra pasta (outra conta). */
  const mudarPastaDoSavant = (pasta: string) => {
    pastas.savant = pasta;
    for (const fn of ouvintesDosPerfis) fn();
  };
  const remoto: LeitorDeRemoto = {
    ler: async (raiz): Promise<RemotoDoProjeto> => {
      const pid = raiz.slice(3);
      const origem = cenario.projetos[pid]?.[1] ?? null;
      if (origem === null) return { tipo: 'sem-remoto' };
      const [dono = '', nome = ''] = origem.split('/');
      return { tipo: 'github', dono, nome, prefixo: '' };
    },
    branches: async () => [],
  };
  const repositorios = repositoriosDosProjetos({ remoto, branch: (pid) => cenario.projetos[pid]?.[2] ?? 'main', pastasDeProjeto: () => [] });
  const respostas = new Map<string, ResultadoDaConsulta>();
  const consultar = vi.fn(async (conta: ContaParaConsulta): Promise<ResultadoDaConsulta> => respostas.get(conta.chave) ?? { tipo: 'sem-rede' });
  const abrirLink = vi.fn<(url: string) => Promise<Resultado<void>>>(async () => ok(undefined));
  const registrar = vi.fn<(evento: EventoDeLog) => void>();
  const terminais = new Set<string>();
  const armazem = {
    valor: structuredClone(inicial),
    async ler(): Promise<Leitura<Notificacoes>> {
      return { valor: this.valor, descartados: [] };
    },
    alterar(fn: (v: Notificacoes) => Notificacoes) {
      this.valor = fn(this.valor);
    },
  };
  const registro = new RegistroDeAvisos({ armazem, segredo: { carregar: async () => ({ segredo: Buffer.alloc(32, 3), novo: false }) }, agora: () => relogio.agora, idNovo });
  const agente = new AvisosDoAgente({ agora: () => relogio.agora, idNovo });
  const servico = new ServicoDeNotificacoes({
    registro,
    agente,
    projetos,
    perfis,
    repositorios,
    branch: (pid) => cenario.projetos[pid]?.[2] ?? null,
    terminalExiste: (tid) => terminais.has(tid),
    consultar,
    abrirLink,
    online: () => true,
    registrar,
    agora: () => relogio.agora,
    agendar: () => () => undefined,
    aleatorio: () => 0,
  });
  return { servico, relogio, respostas, consultar, abrirLink, registrar, projetos, mudarProjetos, mudarPastaDoSavant, terminais, agente, cenario };
}

/** O corpo da consulta: PRs "minhas" com um review de outra pessoa cada (ou o que vier em `extra`). */
function corpo(login: string, prs: { dono: string; nome: string; numero: number; branch?: string; review?: { id: string; estado: string; quando: number }; extra?: Record<string, unknown> }[], fechadas: unknown[] = []): unknown {
  return {
    data: {
      viewer: { login },
      pedidos: { nodes: [] },
      minhas: {
        nodes: prs.map((pr) => ({
          id: `PR_${pr.numero}_${pr.nome}`,
          number: pr.numero,
          repository: { name: pr.nome, owner: { login: pr.dono } },
          headRefName: pr.branch ?? 'qualquer',
          reviews: { nodes: pr.review ? [{ id: pr.review.id, state: pr.review.estado, submittedAt: iso(pr.review.quando), author: { login: 'outra-pessoa' } }] : [] },
          ...pr.extra,
        })),
      },
      revisadas: { nodes: [] },
      fechadas: { nodes: fechadas },
    },
  };
}

const okCom = (data: number, valor: unknown): ResultadoDaConsulta => ({ tipo: 'ok', data, corpo: valor });

/** Liga, faz a linha de base das contas com resposta e avança o relógio. */
async function comLinhaDeBase(m: ReturnType<typeof montar>, logins: Record<string, string>) {
  for (const [chave, login] of Object.entries(logins)) m.respostas.set(chave, okCom(T0, corpo(login, [])));
  await m.servico.iniciar();
  await m.servico.consultarAgora();
  m.relogio.agora = T0 + 2 * MIN;
}

const CENARIO_BASE = (): Cenario => ({
  workspaces: [
    ['ws1', 'Trabalho', 'savant'],
    ['ws2', 'Pessoal', null],
  ],
  projetos: { p1: ['ws1', 'org/api', 'main'], p2: ['ws2', 'org/web', 'main'] },
});

describe('ServicoDeNotificacoes', () => {
  it('CA-18.19: aviso de repositório aberto cai no workspace dele, de repositório não aberto em Outros repositórios (<login>), a versão em Mimic', async () => {
    const m = montar(CENARIO_BASE());
    await comLinhaDeBase(m, { [PASTA_SAVANT]: 'ana-savant' });
    m.respostas.set(
      PASTA_SAVANT,
      okCom(T0 + 2 * MIN, corpo('ana-savant', [
        { dono: 'org', nome: 'api', numero: 7, review: { id: 'R1', estado: 'APPROVED', quando: T0 + MIN } },
        { dono: 'org', nome: 'zzz', numero: 3, review: { id: 'R2', estado: 'CHANGES_REQUESTED', quando: T0 + MIN + 1000 } },
      ])),
    );
    await m.servico.consultarAgora();
    m.servico.versaoNova('2.0.0');
    m.servico.agenteMudou({ id: 't1', projetoId: 'p2' }, 'waiting');

    const visao = m.servico.visao();
    expect(visao.grupos.map((g) => [g.id, g.tipo, g.rotulo])).toEqual([
      ['ws1', 'workspace', 'Trabalho'],
      ['ws2', 'workspace', 'Pessoal'],
      [expect.stringMatching(/^outros-/), 'outros', 'Outros repositórios (ana-savant)'],
      ['mimic', 'mimic', 'Mimic'],
    ]);
    expect(visao.grupos[0]!.avisos).toEqual([expect.objectContaining({ tipo: 'aprovacao', repositorio: 'org/api', pr: 7, projeto: 'p1', lido: false })]);
    expect(visao.grupos[1]!.avisos).toEqual([expect.objectContaining({ tipo: 'agente', projeto: 'p2' })]);
    expect(visao.grupos[2]!.avisos).toEqual([expect.objectContaining({ tipo: 'mudancas-pedidas', repositorio: 'org/zzz', pr: 3, projeto: null })]);
    expect(visao.grupos[3]!.avisos).toEqual([expect.objectContaining({ tipo: 'versao', versao: '2.0.0' })]);
    expect(visao.naoLidos).toBe(4);
    expect(visao.buscando).toBe(false);
  });

  it('dentro do grupo, do mais recente ao mais antigo', async () => {
    const m = montar(CENARIO_BASE());
    await comLinhaDeBase(m, { [PASTA_SAVANT]: 'ana-savant' });
    m.respostas.set(
      PASTA_SAVANT,
      okCom(T0 + 20 * MIN, corpo('ana-savant', [
        { dono: 'org', nome: 'api', numero: 1, review: { id: 'R1', estado: 'APPROVED', quando: T0 + MIN } },
        { dono: 'org', nome: 'api', numero: 2, review: { id: 'R2', estado: 'APPROVED', quando: T0 + 10 * MIN } },
      ])),
    );
    await m.servico.consultarAgora();
    expect(m.servico.visao().grupos[0]!.avisos.map((a) => a.pr)).toEqual([2, 1]);

  });

  it('aviso guardado de conta que não casa mais (segredo novo, conta removida) vai a Outros repositórios sem login e o clique escolhe só pelo origin', async () => {
    const guardado = (id: string, nome: string, pr: number) => ({ id, tipo: 'github' as const, contaChave: 'A'.repeat(22), dono: 'org', nome, pr, contagens: { aprovacao: 1 }, inicio: iso(T0 - MIN), atualizado: iso(T0 - MIN), lido: false });
    const m = montar(
      {
        workspaces: [
          ['ws2', 'Pessoal', null],
          ['ws1', 'Trabalho', 'savant'],
        ],
        projetos: { p2: ['ws2', 'org/web', 'main'], p3: ['ws1', 'org/web', 'main'] },
      },
      { ...structuredClone(NotificacoesPadrao), avisos: [guardado('velho-1', 'zzz', 5), guardado('velho-2', 'web', 6)] },
    );
    await comLinhaDeBase(m, { [PASTA_SAVANT]: 'ana-savant', padrao: 'ana' });
    expect(m.servico.visao().grupos.map((g) => [g.id, g.rotulo, g.avisos.map((a) => a.id)])).toEqual([
      ['ws2', 'Pessoal', ['velho-2']],
      [expect.stringMatching(/^outros-/), 'Outros repositórios', ['velho-1']],
    ]);
    expect(await m.servico.abrir('velho-2')).toEqual({ tipo: 'pr-no-projeto', workspaceId: 'ws2', projetoId: 'p2' });
    expect(await m.servico.abrir('velho-1')).toEqual({ tipo: 'navegador', aberto: true });
    expect(m.abrirLink).toHaveBeenCalledWith('https://github.com/org/zzz/pull/5');
  });

  it('CA-18.8: dois projetos na mesma branch em repositórios diferentes: abrir ativa o do repositório da PR; sem projeto, abrirLink recebe https://github.com/dono/repo/pull/7', async () => {
    const m = montar({
      workspaces: [['ws1', 'Trabalho', 'savant']],
      projetos: { p1: ['ws1', 'org/api', 'feat/x'], p4: ['ws1', 'org/outro', 'feat/x'] },
    });
    await comLinhaDeBase(m, { [PASTA_SAVANT]: 'ana-savant' });
    m.respostas.set(
      PASTA_SAVANT,
      okCom(T0 + 2 * MIN, corpo('ana-savant', [
        { dono: 'org', nome: 'outro', numero: 7, branch: 'feat/x', review: { id: 'R1', estado: 'APPROVED', quando: T0 + MIN } },
        { dono: 'dono', nome: 'repo', numero: 7, review: { id: 'R2', estado: 'APPROVED', quando: T0 + MIN } },
      ])),
    );
    await m.servico.consultarAgora();
    const avisos = m.servico.visao().grupos.flatMap((g) => g.avisos);
    const doOutro = avisos.find((a) => a.repositorio === 'org/outro')!;
    const semProjeto = avisos.find((a) => a.repositorio === 'dono/repo')!;

    expect(await m.servico.abrir(doOutro.id)).toEqual({ tipo: 'pr-no-projeto', workspaceId: 'ws1', projetoId: 'p4' });
    expect(m.projetos.ativar).toHaveBeenCalledWith('p4');
    expect(m.servico.visao().grupos.flatMap((g) => g.avisos).find((a) => a.id === doOutro.id)?.lido).toBe(true);

    expect(await m.servico.abrir(semProjeto.id)).toEqual({ tipo: 'navegador', aberto: true });
    expect(m.abrirLink).toHaveBeenCalledWith('https://github.com/dono/repo/pull/7');
    expect(m.projetos.ativar).toHaveBeenCalledTimes(1);
  });

  it('conta que sai de todos os workspaces vira desconhecida: Outros repositórios sem login', async () => {
    const m = montar(CENARIO_BASE());
    await comLinhaDeBase(m, { [PASTA_SAVANT]: 'ana-savant' });
    m.respostas.set(PASTA_SAVANT, okCom(T0 + 2 * MIN, corpo('ana-savant', [{ dono: 'org', nome: 'zzz', numero: 3, review: { id: 'R1', estado: 'APPROVED', quando: T0 + MIN } }])));
    await m.servico.consultarAgora();
    expect(m.servico.visao().grupos.map((g) => g.rotulo)).toEqual(['Outros repositórios (ana-savant)']);

    m.cenario.workspaces = [['ws2', 'Pessoal', null]];
    m.cenario.projetos = { p2: ['ws2', 'org/web', 'main'] };
    m.mudarProjetos();
    expect(m.servico.visao().grupos.map((g) => g.rotulo)).toEqual(['Outros repositórios']);
  });

  it('ghdir apontado para outra conta (ou outro login na mesma pasta): o aviso antigo é aberto só pelo origin', async () => {
    const cenario: Cenario = {
      workspaces: [
        ['ws2', 'Pessoal', null],
        ['ws1', 'Trabalho', 'savant'],
      ],
      projetos: { p2: ['ws2', 'org/web', 'main'], p3: ['ws1', 'org/web', 'main'] },
    };
    // Outro login na mesma pasta: a `contaChave` antiga deixa de valer para a conta da pasta.
    const mesmaPasta = montar(structuredClone(cenario));
    await comLinhaDeBase(mesmaPasta, { [PASTA_SAVANT]: 'ana-savant' });
    mesmaPasta.respostas.set(PASTA_SAVANT, okCom(T0 + 2 * MIN, corpo('ana-savant', [{ dono: 'org', nome: 'web', numero: 9, review: { id: 'R1', estado: 'APPROVED', quando: T0 + MIN } }])));
    await mesmaPasta.servico.consultarAgora();
    const doAna = mesmaPasta.servico.visao().grupos.flatMap((g) => g.avisos)[0]!;
    expect(await mesmaPasta.servico.abrir(doAna.id)).toEqual({ tipo: 'pr-no-projeto', workspaceId: 'ws1', projetoId: 'p3' });
    mesmaPasta.respostas.set(PASTA_SAVANT, okCom(T0 + 6 * MIN, corpo('bia', [])));
    mesmaPasta.relogio.agora = T0 + 6 * MIN;
    await mesmaPasta.servico.consultarAgora();
    expect(await mesmaPasta.servico.abrir(doAna.id)).toEqual({ tipo: 'pr-no-projeto', workspaceId: 'ws2', projetoId: 'p2' });

    // O `ghdir` do perfil passa a ser outra pasta: a conta antiga sai, e o aviso dela também é aberto só pelo origin.
    const outraPasta = montar(structuredClone(cenario));
    await comLinhaDeBase(outraPasta, { [PASTA_SAVANT]: 'ana-savant' });
    outraPasta.respostas.set(PASTA_SAVANT, okCom(T0 + 2 * MIN, corpo('ana-savant', [{ dono: 'org', nome: 'web', numero: 9, review: { id: 'R1', estado: 'APPROVED', quando: T0 + MIN } }])));
    await outraPasta.servico.consultarAgora();
    const aviso = outraPasta.servico.visao().grupos.flatMap((g) => g.avisos)[0]!;
    outraPasta.mudarPastaDoSavant('C:\\gh\\outra');
    expect(await outraPasta.servico.abrir(aviso.id)).toEqual({ tipo: 'pr-no-projeto', workspaceId: 'ws2', projetoId: 'p2' });
  });

  it('abrir escolhe primeiro o projeto do workspace da conta do aviso', async () => {
    // p2 (Pessoal, conta padrão) vem antes na ordem; p3 é do workspace da conta savant; p5 também, na branch da PR.
    const m = montar({
      workspaces: [
        ['ws2', 'Pessoal', null],
        ['ws1', 'Trabalho', 'savant'],
      ],
      projetos: { p2: ['ws2', 'org/web', 'feat/pr'], p3: ['ws1', 'org/web', 'main'], p5: ['ws1', 'org/web', 'feat/pr'] },
    });
    await comLinhaDeBase(m, { [PASTA_SAVANT]: 'ana-savant', padrao: 'ana' });
    m.respostas.set(PASTA_SAVANT, okCom(T0 + 2 * MIN, corpo('ana-savant', [{ dono: 'org', nome: 'web', numero: 9, branch: 'feat/pr', review: { id: 'R1', estado: 'APPROVED', quando: T0 + MIN } }])));
    m.respostas.set('padrao', okCom(T0 + 2 * MIN, corpo('ana', [{ dono: 'org', nome: 'web', numero: 4, branch: 'outra', review: { id: 'R2', estado: 'APPROVED', quando: T0 + MIN } }])));
    await m.servico.consultarAgora();
    const avisos = m.servico.visao().grupos.flatMap((g) => g.avisos);
    // O aviso cai no workspace do primeiro projeto aberto do repositório (p2), qualquer que seja a conta.
    expect(m.servico.visao().grupos.map((g) => g.id)).toEqual(['ws2']);

    // Da conta savant: o workspace dela primeiro e, dentro dele, a branch da PR.
    expect(await m.servico.abrir(avisos.find((a) => a.pr === 9)!.id)).toEqual({ tipo: 'pr-no-projeto', workspaceId: 'ws1', projetoId: 'p5' });
    // Da conta padrão: o workspace dela (Pessoal).
    expect(await m.servico.abrir(avisos.find((a) => a.pr === 4)!.id)).toEqual({ tipo: 'pr-no-projeto', workspaceId: 'ws2', projetoId: 'p2' });
  });

  it('CA-18.20: abrir um aviso de terminal já fechado dá terminal-fechado e não ativa nada', async () => {
    const m = montar(CENARIO_BASE());
    await m.servico.iniciar();
    m.terminais.add('t1');
    m.terminais.add('t2');
    m.servico.agenteMudou({ id: 't1', projetoId: 'p2' }, 'waiting');
    m.servico.agenteMudou({ id: 't2', projetoId: 'p1' }, 'waiting');
    const [doT2, doT1] = m.servico.visao().grupos.flatMap((g) => g.avisos).sort((a, b) => a.projeto!.localeCompare(b.projeto!));

    expect(await m.servico.abrir(doT2!.id)).toEqual({ tipo: 'terminal', workspaceId: 'ws1', projetoId: 'p1', terminalId: 't2' });
    expect(m.projetos.ativar).toHaveBeenCalledWith('p1');

    m.terminais.delete('t1');
    m.servico.terminalSaiu('t1');
    expect(m.servico.visao().grupos.flatMap((g) => g.avisos).map((a) => a.id)).not.toContain(doT1!.id);
    expect(await m.servico.abrir(doT1!.id)).toEqual({ tipo: 'terminal-fechado' });
    expect(m.projetos.ativar).toHaveBeenCalledTimes(1);
    expect(await m.servico.abrir('nunca-existiu')).toEqual({ tipo: 'nao-encontrado' });
  });

  it('CA-18.12: sem gh ou sem login, o erro da conta aparece e os avisos de agente continuam', async () => {
    const m = montar(CENARIO_BASE());
    m.respostas.set(PASTA_SAVANT, { tipo: 'sem-login' });
    m.respostas.set('padrao', { tipo: 'sem-gh' });
    await m.servico.iniciar();
    expect(m.servico.visao().buscando).toBe(true);
    m.servico.agenteMudou({ id: 't1', projetoId: 'p1' }, 'waiting');
    await m.servico.consultarAgora();

    const visao = m.servico.visao();
    expect(visao.erros).toEqual([
      { chave: expect.stringMatching(/^[A-Za-z0-9_-]{1,64}$/), codigo: 'sem-login', login: null, perfil: 'savant', ate: null },
      { chave: expect.stringMatching(/^[A-Za-z0-9_-]{1,64}$/), codigo: 'sem-gh', login: null, perfil: null, ate: null },
    ]);
    expect(JSON.stringify(visao)).not.toContain(PASTA_SAVANT.replaceAll('\\', '\\\\'));
    expect(visao.grupos.flatMap((g) => g.avisos)).toEqual([expect.objectContaining({ tipo: 'agente', projeto: 'p1' })]);
    expect(visao.buscando).toBe(false);

    // Limite: o erro diz até quando, com o login da última resposta boa; a rede caída não muda nada; a resposta boa limpa.
    m.respostas.set(PASTA_SAVANT, okCom(T0, corpo('ana-savant', [])));
    m.relogio.agora = T0 + 6 * MIN;
    await m.servico.consultarAgora();
    expect(m.servico.visao().erros.map((e) => e.codigo)).toEqual(['sem-gh']);
    expect(m.servico.visao().linhasDeBase).toEqual([{ login: 'ana-savant', data: T0 }]);
    m.respostas.set(PASTA_SAVANT, { tipo: 'limite', ate: T0 + 60 * MIN });
    m.relogio.agora = T0 + 12 * MIN;
    await m.servico.consultarAgora();
    expect(m.servico.visao().erros[0]).toMatchObject({ codigo: 'limite', login: 'ana-savant', perfil: 'savant', ate: T0 + 60 * MIN });
  });

  it('CA-18.17: verificação que passa e PR mesclada ficam só no sino', async () => {
    const m = montar(CENARIO_BASE());
    await comLinhaDeBase(m, { [PASTA_SAVANT]: 'ana-savant' });
    const mudou = vi.fn();
    m.servico.aoMudar(mudou);
    m.respostas.set(
      PASTA_SAVANT,
      okCom(T0 + 2 * MIN, corpo('ana-savant', [{ dono: 'org', nome: 'api', numero: 7, extra: { commits: { nodes: [{ commit: { oid: 'b'.repeat(40), statusCheckRollup: { state: 'SUCCESS' } } }] } } }], [
        { id: 'PR_m', number: 8, repository: { name: 'api', owner: { login: 'org' } }, state: 'MERGED', mergedAt: iso(T0 + MIN) },
      ])),
    );
    await m.servico.consultarAgora();
    const tipos = m.servico.visao().grupos.flatMap((g) => g.avisos).map((a) => a.tipo).sort();
    expect(tipos).toEqual(['mesclada', 'verificacao-passou']);
    expect(mudou).toHaveBeenCalled();
    // Nenhuma outra saída: nada ao navegador, nada ativado, e o log só com a operação e o código.
    expect(m.abrirLink).not.toHaveBeenCalled();
    expect(m.projetos.ativar).not.toHaveBeenCalled();
    for (const [evento] of m.registrar.mock.calls) expect(evento).toEqual({ nivel: expect.any(String), origem: 'notificacoes', codigo: 'notificacoes.consulta', dados: { estado: expect.any(String) } });
  });

  it('nenhum login, título ou nome vai ao registrar', async () => {
    const m = montar(CENARIO_BASE());
    const canario = (prefixo: string) => ({ title: `${prefixo}-TITULO-CANARIO`, body: `${prefixo}-CORPO-CANARIO`, author: { login: 'outra-pessoa', name: `${prefixo}-NOME-CANARIO` } });
    const comCanarios = (data: number) =>
      okCom(data, corpo('login-canario', [{ dono: 'org', nome: 'api', numero: 7, review: { id: 'R1', estado: 'APPROVED', quando: T0 + MIN }, extra: canario('pr') }]));
    m.respostas.set(PASTA_SAVANT, comCanarios(T0));
    m.respostas.set('padrao', { tipo: 'sem-login' });
    await m.servico.iniciar();
    await m.servico.consultarAgora();
    m.relogio.agora = T0 + 6 * MIN;
    m.respostas.set(PASTA_SAVANT, comCanarios(T0 + 2 * MIN));
    await m.servico.consultarAgora();
    m.respostas.set(PASTA_SAVANT, { tipo: 'sem-acesso' });
    m.relogio.agora = T0 + 12 * MIN;
    await m.servico.consultarAgora();

    expect(m.registrar).toHaveBeenCalled();
    const log = JSON.stringify(m.registrar.mock.calls);
    for (const proibido of ['canario', 'CANARIO', 'outra-pessoa', 'savant', 'gh\\\\', 'org/api', 'Nome p']) expect(log).not.toContain(proibido);
  });

  it('versão nova antes de o registro carregar é avisada logo depois', async () => {
    const m = montar(CENARIO_BASE());
    m.servico.versaoNova('2.0.0');
    expect(m.servico.visao().grupos).toEqual([]);
    await m.servico.iniciar();
    expect(m.servico.visao().grupos.map((g) => [g.id, g.avisos.map((a) => a.versao)])).toEqual([['mimic', ['2.0.0']]]);
  });

  it('marcarLido, marcarTodos e terminalVisivel com o foco da janela', async () => {
    const m = montar(CENARIO_BASE());
    await m.servico.iniciar();
    m.terminais.add('t1');
    m.servico.janelaComFoco(true);
    m.servico.agenteMudou({ id: 't1', projetoId: 'p1' }, 'waiting');
    m.servico.versaoNova('2.0.0');
    const [primeiro] = m.servico.visao().grupos.flatMap((g) => g.avisos);
    expect(m.servico.marcarLido(primeiro!.id)).toBe(true);
    expect(m.servico.marcarLido('nao-existe')).toBe(false);
    expect(m.servico.visao().naoLidos).toBe(1);
    m.servico.marcarTodos();
    expect(m.servico.visao().naoLidos).toBe(0);

    // O terminal visível com a janela em foco tira o aviso; sem foco, não.
    m.servico.janelaComFoco(false);
    expect(m.servico.terminalVisivel('t1')).toBe(true);
    expect(m.servico.visao().grupos.flatMap((g) => g.avisos).some((a) => a.tipo === 'agente')).toBe(true);
    m.servico.janelaComFoco(true);
    expect(m.servico.visao().grupos.flatMap((g) => g.avisos).some((a) => a.tipo === 'agente')).toBe(false);
    expect(m.servico.terminalVisivel('desconhecido')).toBe(false);
    expect(m.servico.terminalVisivel(null)).toBe(true);
  });

  it('projeto que fecha tira os avisos do agente dele; a lista de contas segue os workspaces', async () => {
    const m = montar(CENARIO_BASE());
    await m.servico.iniciar();
    expect(m.consultar).not.toHaveBeenCalled();
    await m.servico.consultarAgora();
    expect(m.consultar.mock.calls.map(([c]) => c.chave).sort()).toEqual([PASTA_SAVANT, 'padrao'].sort());
    m.servico.agenteMudou({ id: 't1', projetoId: 'p1' }, 'waiting');
    m.cenario.projetos = { p2: ['ws2', 'org/web', 'main'] };
    m.cenario.workspaces = [['ws2', 'Pessoal', null]];
    m.mudarProjetos();
    expect(m.servico.visao().grupos).toEqual([]);
    m.consultar.mockClear();
    m.relogio.agora = T0 + 6 * MIN;
    await m.servico.consultarAgora();
    expect(m.consultar.mock.calls.map(([c]) => c.chave)).toEqual(['padrao']);
  });
});

describe('repositoriosDosProjetos', () => {
  it('só github; relido quando a branch ou a lista muda', async () => {
    const branches: Record<string, string | null> = { a: 'main', b: 'main' };
    const ler = vi.fn(async (raiz: string): Promise<RemotoDoProjeto> => (raiz === 'C:\\a' ? { tipo: 'github', dono: 'Org', nome: 'Api', prefixo: '' } : { tipo: 'host-nao-permitido' }));
    const repos = repositoriosDosProjetos({ remoto: { ler, branches: async () => [] }, branch: (id) => branches[id] ?? null, pastasDeProjeto: () => ['C:\\a', 'C:\\b'] });
    await repos.atualizar([{ id: 'a', raiz: 'C:\\a' }, { id: 'b', raiz: 'C:\\b' }]);
    expect(repos.de('a')).toEqual({ dono: 'Org', nome: 'Api' });
    expect(repos.de('b')).toBeNull();
    expect(ler).toHaveBeenCalledTimes(2);
    await repos.atualizar([{ id: 'a', raiz: 'C:\\a' }, { id: 'b', raiz: 'C:\\b' }]);
    expect(ler).toHaveBeenCalledTimes(2);
    branches.a = 'feat/y';
    await repos.atualizar([{ id: 'a', raiz: 'C:\\a' }]);
    expect(ler).toHaveBeenCalledTimes(3);
    expect(ler).toHaveBeenLastCalledWith('C:\\a', ['C:\\a', 'C:\\b'], 'feat/y');
    expect(repos.de('b')).toBeNull();
    branches.a = null;
    await repos.atualizar([{ id: 'a', raiz: 'C:\\a' }]);
    expect(repos.de('a')).toBeNull();
  });
});
