import { describe, expect, it, vi } from 'vitest';
import { INTERFACE_PADRAO } from '../../compartilhado/projetos/interface-do-projeto';
import type { ResultadoDaVerificacao } from '../arquivos/verificar-pasta';
import { ProjetosPadrao, type ProjetoGravado, type Projetos } from '../dados/esquemas';
import { ServicoDeProjetos, type DependenciasDoServico } from './servico';

vi.mock('../log/log', () => ({ registrar: vi.fn(), registrarErro: vi.fn() }));

// F-17, R-17.5 e R-17.10: ativar workspace, sucessão ao fechar, mover e configurar. Serviço com sonda e armazém falsos.

type Workspace = Projetos['workspaces'][number];
const workspace = (id: string, extra: Partial<Workspace> = {}): Workspace => ({
  id,
  nome: id.toUpperCase(),
  icone: 'pasta',
  cor: 'c1',
  tema: 'padrao',
  perfil: null,
  aberto: true,
  pastaRaiz: null,
  ultimoProjetoAtivoId: null,
  ...extra,
});
const projeto = (id: string, workspaceId: string | null, extra: Partial<ProjetoGravado> = {}): ProjetoGravado => ({
  id,
  nomeExibicao: id,
  cor: 'c1',
  aberto: true,
  interface: { ...INTERFACE_PADRAO, arvore: { ...INTERFACE_PADRAO.arvore } },
  task: { modelo: 'tipo-identificador', vinculos: {} },
  pastas: [{ id: `${id}-pasta`, caminho: `C:\\${id}`, ultimaChave: null }],
  config: {},
  workspaceId,
  ...extra,
});

const disponivel = (caminho: string): ResultadoDaVerificacao => ({ estado: 'disponivel', chave: caminho.toLowerCase(), exibicao: caminho, real: caminho });

async function montar(dados: { workspaces: Workspace[]; projetos: ProjetoGravado[]; ativo: string | null; workspaceAtivo: string | null }, indisponiveis: string[] = [], iniciar = true) {
  const alterar = vi.fn();
  let contador = 0;
  const inicial: Projetos = { ...ProjetosPadrao, projetoAtivoId: dados.ativo, workspaceAtivoId: dados.workspaceAtivo, workspaces: dados.workspaces, projetos: dados.projetos };
  const deps: DependenciasDoServico = {
    armazem: { alterar },
    inicial,
    descartados: [],
    somenteMemoria: false,
    sonda: { verificar: (caminho) => Promise.resolve(indisponiveis.includes(caminho) ? { estado: 'indisponivel', codigo: 'NAO_ENCONTRADO' } : disponivel(caminho)) },
    tipoDeUnidade: () => Promise.resolve('fixa'),
    chaveDaPastaDeDados: 'c:\\dados-do-mimic',
    terminais: { listar: () => [], encerrar: () => Promise.resolve() } as unknown as DependenciasDoServico['terminais'],
    avisar: () => undefined,
    novoId: () => `novo${++contador}`,
  };
  const servico = new ServicoDeProjetos(deps);
  if (iniciar) await servico.iniciar();
  alterar.mockClear();
  /** O que a última gravação levou ao disco. */
  const gravado = (): Projetos => (alterar.mock.lastCall![0] as (v: Projetos) => Projetos)({} as Projetos);
  return { servico, alterar, gravado };
}

const doisWorkspaces = () =>
  montar({
    workspaces: [workspace('w1', { ultimoProjetoAtivoId: 'a2' }), workspace('w2', { cor: 'c2' })],
    projetos: [projeto('a1', 'w1'), projeto('a2', 'w1', { cor: 'c2' }), projeto('b1', 'w2'), projeto('b2', 'w2', { cor: 'c2' })],
    ativo: 'a1',
    workspaceAtivo: 'w1',
  });

describe('ativarWorkspace (R-17.5)', () => {
  it('ativar vai ao último projeto ativo, senão ao primeiro; indisponível ativa assim mesmo', async () => {
    const m = await montar(
      {
        workspaces: [workspace('w1', { ultimoProjetoAtivoId: 'a2' }), workspace('w2', { ultimoProjetoAtivoId: 'b2' }), workspace('w3')],
        projetos: [projeto('a1', 'w1'), projeto('a2', 'w1'), projeto('b1', 'w2'), projeto('b2', 'w2'), projeto('c1', 'w3')],
        ativo: 'a1',
        workspaceAtivo: 'w1',
      },
      ['C:\\b2'],
    );
    // O último ativo de w1 é a2, não o a1 que está ativo agora.
    expect(await m.servico.ativarWorkspace('w2')).toEqual({ ok: true, valor: undefined });
    // b2 está indisponível: ativa assim mesmo (R-01.11).
    expect(m.servico.visao()).toMatchObject({ ativoId: 'b2', workspaceAtivoId: 'w2' });
    expect(m.servico.visao().projetos.find((p) => p.id === 'b2')?.estado).toBe('indisponivel');
    expect(m.alterar).toHaveBeenCalledTimes(1);
    await m.servico.ativarWorkspace('w1');
    expect(m.servico.visao()).toMatchObject({ ativoId: 'a2', workspaceAtivoId: 'w1' });
    // Sem último projeto ativo: o primeiro da lista.
    await m.servico.ativarWorkspace('w3');
    expect(m.servico.visao()).toMatchObject({ ativoId: 'c1', workspaceAtivoId: 'w3' });
    // O último que não é mais do workspace (foi movido): o primeiro da lista.
    await m.servico.moverProjeto('a2', 'w3');
    await m.servico.ativarWorkspace('w1');
    expect(m.servico.visao()).toMatchObject({ ativoId: 'a1', workspaceAtivoId: 'w1' });
    expect(m.gravado().workspaces.find((w) => w.id === 'w1')?.ultimoProjetoAtivoId).toBe('a1');
  });

  it('id desconhecido, workspace fechado e entrada inválida são recusados sem gravar', async () => {
    const m = await montar({ workspaces: [workspace('w1'), workspace('f', { aberto: false })], projetos: [projeto('a1', 'w1')], ativo: 'a1', workspaceAtivo: 'w1' });
    for (const id of ['nao-existe', 'f']) expect(await m.servico.ativarWorkspace(id)).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(await m.servico.ativarWorkspace(42 as unknown as string)).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(m.alterar).not.toHaveBeenCalled();
  });

  it('o "Geral" que só existe na visão é gravado junto, com o tema do ativo, numa gravação só', async () => {
    const tema = { ...INTERFACE_PADRAO, arvore: { ...INTERFACE_PADRAO.arvore }, tema: 'free' as const };
    const m = await montar({ workspaces: [], projetos: [projeto('a', null, { interface: tema }), projeto('b', null)], ativo: 'a', workspaceAtivo: null }, [], false);
    expect(m.servico.visao().workspaces.map((w) => w.id)).toEqual(['geral']);
    expect(await m.servico.ativarWorkspace('geral')).toEqual({ ok: true, valor: undefined });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    const disco = m.gravado();
    expect(disco.workspaces).toEqual([workspace('geral', { nome: 'Geral', tema: 'free', ultimoProjetoAtivoId: 'a' })]);
    expect(disco).toMatchObject({ workspaceAtivoId: 'geral', projetoAtivoId: 'a' });
    expect(disco.projetos.map((p) => p.workspaceId)).toEqual(['geral', 'geral']);
  });

  it('o tema do "Geral" sintético passa por temaValido: tema desconhecido do projeto vira Padrão', async () => {
    const hostil = { ...INTERFACE_PADRAO, arvore: { ...INTERFACE_PADRAO.arvore }, tema: 'inexistente' } as unknown as ProjetoGravado['interface'];
    const m = await montar({ workspaces: [], projetos: [projeto('a', null, { interface: hostil })], ativo: 'a', workspaceAtivo: null }, [], false);
    expect(m.servico.visao().workspaces[0]?.tema).toBe('padrao');
    await m.servico.ativarWorkspace('geral');
    expect(m.gravado().workspaces[0]?.tema).toBe('padrao');
  });
});

describe('fechar e a sucessão do ativo (R-17.5)', () => {
  it('fechar o ativo ativa o anterior do mesmo workspace; sem nenhum, workspace vazio continua ativo', async () => {
    const m = await montar({
      workspaces: [workspace('w1'), workspace('w2')],
      projetos: [projeto('x', 'w2'), projeto('a1', 'w1'), projeto('a2', 'w1'), projeto('a3', 'w1')],
      ativo: 'a2',
      workspaceAtivo: 'w1',
    });
    // a2 tem anterior (a1): o anterior vence o seguinte, e o x de w2 nunca entra na conta.
    await m.servico.fechar('a2');
    expect(m.servico.visao()).toMatchObject({ ativoId: 'a1', workspaceAtivoId: 'w1' });
    expect(m.gravado().workspaces.find((w) => w.id === 'w1')?.ultimoProjetoAtivoId).toBe('a1');
    // a1 não tem anterior: o seguinte.
    await m.servico.fechar('a1');
    expect(m.servico.visao()).toMatchObject({ ativoId: 'a3', workspaceAtivoId: 'w1' });
    // O último do workspace: fica vazio e continua o ativo, mesmo havendo projeto em w2.
    await m.servico.fechar('a3');
    expect(m.servico.visao()).toMatchObject({ ativoId: null, workspaceAtivoId: 'w1' });
    expect(m.gravado()).toMatchObject({ projetoAtivoId: null, workspaceAtivoId: 'w1' });
    expect(m.gravado().workspaces.find((w) => w.id === 'w1')?.ultimoProjetoAtivoId).toBeNull();
    expect(m.servico.visao().workspaces.map((w) => w.id)).toEqual(['w1', 'w2']);
  });

  it('fechar um projeto que não é o ativo não troca o ativo e esquece o último ativo que apontava para ele', async () => {
    const m = await doisWorkspaces();
    await m.servico.fechar('a2');
    expect(m.servico.visao()).toMatchObject({ ativoId: 'a1', workspaceAtivoId: 'w1' });
    expect(m.gravado().workspaces.find((w) => w.id === 'w1')?.ultimoProjetoAtivoId).toBeNull();
  });

  it('ativar um projeto de outro workspace leva o workspace ativo junto e lembra o projeto', async () => {
    const m = await doisWorkspaces();
    await m.servico.ativar('b2');
    expect(m.servico.visao()).toMatchObject({ ativoId: 'b2', workspaceAtivoId: 'w2' });
    expect(m.gravado().workspaces.find((w) => w.id === 'w2')?.ultimoProjetoAtivoId).toBe('b2');
  });

  it('um projeto aberto agora cai no workspace ativo', async () => {
    const m = await doisWorkspaces();
    await m.servico.ativarWorkspace('w2');
    const r = await m.servico.abrirCaminho('C:\\novo');
    expect(r).toEqual({ ok: true, valor: { projetoId: 'novo1' } });
    expect(m.servico.visao().projetos.find((p) => p.id === 'novo1')?.workspaceId).toBe('w2');
    expect(m.gravado().workspaces.find((w) => w.id === 'w2')?.ultimoProjetoAtivoId).toBe('novo1');
  });
});

describe('moverProjeto (R-17.10)', () => {
  it('dois moverPara seguidos: uma gravação, um workspace', async () => {
    const m = await doisWorkspaces();
    const [um, dois] = await Promise.all([m.servico.moverProjeto('a2', 'w2'), m.servico.moverProjeto('a2', 'w2')]);
    expect([um, dois]).toEqual([
      { ok: true, valor: undefined },
      { ok: true, valor: undefined },
    ]);
    expect(m.alterar).toHaveBeenCalledTimes(1);
    expect(m.servico.visao().projetos.filter((p) => p.id === 'a2').map((p) => p.workspaceId)).toEqual(['w2']);
    expect(m.servico.visao().workspaces.map((w) => [w.id, w.projetoIds])).toEqual([
      ['w1', ['a1']],
      ['w2', ['a2', 'b1', 'b2']],
    ]);
    // Para outro destino em seguida: mais uma gravação, e vale o último.
    await m.servico.moverProjeto('a2', 'w1');
    expect(m.alterar).toHaveBeenCalledTimes(2);
    expect(m.servico.visao().projetos.find((p) => p.id === 'a2')?.workspaceId).toBe('w1');
  });

  it('mover o ativo o mantém ativo e leva o workspace ativo junto; o último ativo da origem deixa de apontar para ele', async () => {
    const m = await doisWorkspaces();
    await m.servico.moverProjeto('a1', 'w2');
    expect(m.servico.visao()).toMatchObject({ ativoId: 'a1', workspaceAtivoId: 'w2' });
    expect(m.gravado().workspaces.find((w) => w.id === 'w2')?.ultimoProjetoAtivoId).toBe('a1');
    await m.servico.moverProjeto('a2', 'w2');
    expect(m.gravado().workspaces.find((w) => w.id === 'w1')?.ultimoProjetoAtivoId).toBeNull();
  });

  it('mover o ativo do "Geral" sintético grava o Geral e o destino na mesma gravação', async () => {
    const m = await montar({ workspaces: [], projetos: [projeto('a', null)], ativo: 'a', workspaceAtivo: null }, [], false);
    expect(await m.servico.moverProjeto('a', 'geral')).toEqual({ ok: true, valor: undefined });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    expect(m.gravado().workspaces.map((w) => w.id)).toEqual(['geral']);
  });

  it('projeto fechado ou desconhecido, workspace desconhecido ou fechado e entrada inválida são recusados sem gravar', async () => {
    const m = await montar({
      workspaces: [workspace('w1'), workspace('f', { aberto: false })],
      projetos: [projeto('a', 'w1'), projeto('z', 'w1', { aberto: false })],
      ativo: 'a',
      workspaceAtivo: 'w1',
    });
    for (const [p, w] of [['z', 'w1'], ['nada', 'w1'], ['a', 'nada'], ['a', 'f']] as const) {
      expect(await m.servico.moverProjeto(p, w)).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    }
    expect(await m.servico.moverProjeto('a', 7 as unknown as string)).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(m.alterar).not.toHaveBeenCalled();
  });
});

describe('configurarWorkspace (R-17.10)', () => {
  it('configurar nome valida 1 a 40 e recusa 41', async () => {
    const m = await doisWorkspaces();
    const nome40 = 'n'.repeat(40);
    expect(await m.servico.configurarWorkspace('w1', { nome: `  ${nome40}  ` })).toEqual({ ok: true, valor: undefined });
    expect(m.servico.visao().workspaces[0]?.nome).toBe(nome40);
    expect(m.alterar).toHaveBeenCalledTimes(1);
    for (const nome of ['n'.repeat(41), '', '   ', '\u200b', '\u0007\u0001\u001b', '\u202e\u0000']) {
      expect(await m.servico.configurarWorkspace('w1', { nome })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    }
    expect(m.servico.visao().workspaces[0]?.nome).toBe(nome40);
    expect(m.alterar).toHaveBeenCalledTimes(1);
  });

  it('muda ícone, cor e tema numa gravação; valor igual ao atual não grava', async () => {
    const m = await doisWorkspaces();
    expect(await m.servico.configurarWorkspace('w2', { icone: 'json', cor: 'c5', tema: 'free' })).toEqual({ ok: true, valor: undefined });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    expect(m.servico.visao().workspaces[1]).toMatchObject({ icone: 'json', cor: 'c5', tema: 'free', nome: 'W2' });
    expect(await m.servico.configurarWorkspace('w2', { cor: 'c5' })).toEqual({ ok: true, valor: undefined });
    expect(await m.servico.configurarWorkspace('w2', {})).toEqual({ ok: true, valor: undefined });
    expect(m.alterar).toHaveBeenCalledTimes(1);
  });

  it('recusa ícone fora da lista, cor e tema desconhecidos, campo a mais (perfil, caminho), id desconhecido ou fechado', async () => {
    const m = await montar({ workspaces: [workspace('w1'), workspace('f', { aberto: false })], projetos: [projeto('a', 'w1')], ativo: 'a', workspaceAtivo: 'w1' });
    const invalidos: unknown[] = [{ icone: '../../x' }, { cor: '#ff0000' }, { tema: 'neon' }, { perfil: 'Trabalho' }, { pastaRaiz: 'C:\\x' }, { nome: 5 }];
    for (const parcial of invalidos) {
      expect(await m.servico.configurarWorkspace('w1', parcial as never)).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    }
    for (const id of ['nada', 'f']) expect(await m.servico.configurarWorkspace(id, { nome: 'X' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(m.alterar).not.toHaveBeenCalled();
  });

  it('configurar o "Geral" sintético o grava junto com a mudança', async () => {
    const m = await montar({ workspaces: [], projetos: [projeto('a', null)], ativo: 'a', workspaceAtivo: null }, [], false);
    expect(await m.servico.configurarWorkspace('geral', { nome: 'Casa', cor: 'c3' })).toEqual({ ok: true, valor: undefined });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    expect(m.gravado().workspaces).toEqual([workspace('geral', { nome: 'Casa', cor: 'c3', ultimoProjetoAtivoId: 'a' })]);
    expect(m.gravado().projetos[0]?.workspaceId).toBe('geral');
  });
});

describe('partida com workspaces (CA-17.18, R-17.5, R-01.7)', () => {
  const ultimaGravacao = (alterar: ReturnType<typeof vi.fn>): Projetos | null =>
    alterar.mock.lastCall ? (alterar.mock.lastCall[0] as (v: Projetos) => Projetos)({} as Projetos) : null;

  it('o workspace vazio ativo continua ativo e vazio: nenhum projeto de outro workspace vira o ativo', async () => {
    const m = await montar({ workspaces: [workspace('w1'), workspace('w2')], projetos: [projeto('a1', 'w1')], ativo: null, workspaceAtivo: 'w2' }, [], false);
    await m.servico.iniciar();
    expect(m.servico.visao()).toMatchObject({ ativoId: null, workspaceAtivoId: 'w2' });
    expect(ultimaGravacao(m.alterar)?.projetoAtivoId ?? null).toBeNull();
  });

  it('sem ativo gravado, o ativo sai só do workspace ativo: o último ativo dele, senão o primeiro, lembrado no workspace', async () => {
    const comUltimo = await montar(
      { workspaces: [workspace('w1'), workspace('w2', { ultimoProjetoAtivoId: 'b2' })], projetos: [projeto('a1', 'w1'), projeto('b1', 'w2'), projeto('b2', 'w2')], ativo: null, workspaceAtivo: 'w2' },
      [],
      false,
    );
    await comUltimo.servico.iniciar();
    expect(comUltimo.servico.visao()).toMatchObject({ ativoId: 'b2', workspaceAtivoId: 'w2' });

    const semUltimo = await montar({ workspaces: [workspace('w1'), workspace('w2')], projetos: [projeto('a1', 'w1'), projeto('b1', 'w2')], ativo: null, workspaceAtivo: 'w2' }, [], false);
    await semUltimo.servico.iniciar();
    expect(semUltimo.servico.visao()).toMatchObject({ ativoId: 'b1', workspaceAtivoId: 'w2' });
    // R-17.20: o "último projeto ativo" do workspace acompanha o ativo escolhido (CA-G.9).
    expect(ultimaGravacao(semUltimo.alterar)).toMatchObject({ projetoAtivoId: 'b1', workspaceAtivoId: 'w2' });
    expect(ultimaGravacao(semUltimo.alterar)?.workspaces.find((w) => w.id === 'w2')?.ultimoProjetoAtivoId).toBe('b1');
  });

  it('ativo gravado indisponível: o substituto sai só do workspace ativo; sem disponível nele, o ativo continua (M-1)', async () => {
    const m = await montar(
      { workspaces: [workspace('w1', { ultimoProjetoAtivoId: 'a1' }), workspace('w2')], projetos: [projeto('b1', 'w2'), projeto('a1', 'w1')], ativo: 'a1', workspaceAtivo: 'w1' },
      ['C:\\a1'],
      false,
    );
    await m.servico.iniciar();
    expect(m.servico.visao()).toMatchObject({ ativoId: 'a1', workspaceAtivoId: 'w1' });

    const comVizinho = await montar(
      { workspaces: [workspace('w1', { ultimoProjetoAtivoId: 'a2' }), workspace('w2')], projetos: [projeto('b1', 'w2'), projeto('a1', 'w1'), projeto('a2', 'w1')], ativo: 'a2', workspaceAtivo: 'w1' },
      ['C:\\a2'],
      false,
    );
    await comVizinho.servico.iniciar();
    expect(comVizinho.servico.visao()).toMatchObject({ ativoId: 'a1', workspaceAtivoId: 'w1' });
  });
});
