import { describe, expect, it, vi } from 'vitest';
import { INTERFACE_PADRAO } from '../../compartilhado/projetos/interface-do-projeto';
import type { Aviso } from '../../compartilhado/projetos/visao';
import { AVISO_DA_MIGRACAO_PARA_WORKSPACES } from '../../compartilhado/textos';
import type { ResultadoDaVerificacao } from '../arquivos/verificar-pasta';
import { ProjetosPadrao, type ProjetoGravado, type Projetos } from '../dados/esquemas';
import { ServicoDeProjetos, type DependenciasDoServico, type ResultadosParaCriar } from './servico';

vi.mock('../log/log', () => ({ registrar: vi.fn(), registrarErro: vi.fn() }));

// F-17 (R-17.7, R-17.9, R-17.10, R-17.15, R-17.19, R-17.20): classificar a pasta, criar workspace a partir do resultado da
// procura, adicionar a, perfil, fechar workspace e o aviso da migração. Serviço com sonda, armazém e resultados falsos.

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

const disponivel = (caminho: string, chave = caminho.toLowerCase()): ResultadoDaVerificacao => ({ estado: 'disponivel', chave, exibicao: caminho, real: caminho });

interface Montagem {
  workspaces?: Workspace[];
  projetos?: ProjetoGravado[];
  ativo?: string | null;
  workspaceAtivo?: string | null;
  /** Caminhos que a sonda não acha (pasta renomeada por fora). */
  sumidos?: string[];
  /** Caminho → chave real (junção). */
  juncoes?: Record<string, string>;
  resultados?: Record<string, { raiz: string; pastas: string[] }>;
  extra?: Partial<Projetos>;
  deps?: Partial<DependenciasDoServico>;
}

async function montar(m: Montagem = {}) {
  const alterar = vi.fn();
  const avisos: Array<Omit<Aviso, 'id'>> = [];
  const encerrados: string[] = [];
  let contador = 0;
  const inicial: Projetos = { ...ProjetosPadrao, projetoAtivoId: m.ativo ?? null, workspaceAtivoId: m.workspaceAtivo ?? null, workspaces: m.workspaces ?? [], projetos: m.projetos ?? [], ...m.extra };
  const resultados: ResultadosParaCriar = {
    tomar: (id) => {
      const r = m.resultados?.[id] ?? null;
      if (m.resultados) delete m.resultados[id];
      return r;
    },
  };
  const deps: DependenciasDoServico = {
    armazem: { alterar },
    inicial,
    descartados: [],
    somenteMemoria: false,
    sonda: {
      verificar: (caminho) =>
        Promise.resolve(m.sumidos?.includes(caminho) ? { estado: 'indisponivel', codigo: 'NAO_ENCONTRADO' } : disponivel(caminho, m.juncoes?.[caminho])),
    },
    tipoDeUnidade: () => Promise.resolve('fixa'),
    chaveDaPastaDeDados: 'c:\\dados-do-mimic',
    terminais: {
      listar: (projetoId: string) => [{ id: `t-${projetoId}` }],
      encerrar: (id: string) => {
        encerrados.push(id);
        return Promise.resolve();
      },
    } as unknown as DependenciasDoServico['terminais'],
    avisar: (aviso) => void avisos.push(aviso),
    novoId: () => `novo${++contador}`,
    resultados,
    contemRepositorio: () => Promise.resolve(false),
    ...m.deps,
  };
  const servico = new ServicoDeProjetos(deps);
  await servico.iniciar();
  alterar.mockClear();
  avisos.length = 0;
  /** O que a última gravação levou ao disco. */
  const gravado = (): Projetos => (alterar.mock.lastCall![0] as (v: Projetos) => Projetos)({} as Projetos);
  return { servico, alterar, gravado, avisos, encerrados, deps };
}

/** "Geral" com a1 e a2 (a1 ativo) e "w2" com b1. */
const geralEOutro = (extra: Montagem = {}) =>
  montar({
    workspaces: [workspace('geral', { nome: 'Geral', ultimoProjetoAtivoId: 'a1' }), workspace('w2', { cor: 'c2', ultimoProjetoAtivoId: 'b1' })],
    projetos: [projeto('a1', 'geral'), projeto('a2', 'geral', { cor: 'c2' }), projeto('b1', 'w2')],
    ativo: 'a1',
    workspaceAtivo: 'geral',
    ...extra,
  });

describe('classificar no serviço (R-17.7, mudança de R-01.4)', () => {
  it('classificarPasta: cada ramo e a recusa de R-01.4 fora da procura (pelo serviço)', async () => {
    const comRepos = new Set(['C:\\codigo']);
    const m = await montar({
      workspaces: [workspace('w1', { pastaRaiz: 'C:\\Raiz' })],
      projetos: [projeto('api', 'w1', { pastas: [{ id: 'f', caminho: 'C:\\codigo\\api', ultimaChave: null }] })],
      ativo: 'api',
      workspaceAtivo: 'w1',
      deps: { contemRepositorio: (real) => Promise.resolve(comRepos.has(real)) },
    });
    // Contém o projeto aberto e outros repositórios: vai para a procura, sem recusa.
    expect(await m.servico.classificar('C:\\codigo')).toEqual({ tipo: 'procura' });
    // Contém o projeto aberto e nenhum repositório: recusada como antes, com o aviso de F-01.
    comRepos.clear();
    expect(await m.servico.classificar('C:\\codigo')).toMatchObject({ tipo: 'recusa', motivo: 'contém o projeto api' });
    expect(m.avisos).toEqual([{ nivel: 'erro', texto: 'Não é possível abrir C:\\codigo como projeto: contém o projeto api' }]);
    // Dentro de projeto aberto recusa sempre, também com repositórios dentro.
    comRepos.add('C:\\codigo\\api\\src');
    expect(await m.servico.classificar('C:\\codigo\\api\\src')).toMatchObject({ tipo: 'recusa', motivo: 'está dentro do projeto api' });
    // A mesma pasta de um aberto é projeto (ativa o existente); a raiz do workspace aberto, pela caixa diferente também.
    expect(await m.servico.classificar('C:\\CODIGO\\api')).toEqual({ tipo: 'projeto' });
    expect(await m.servico.classificar('C:\\raiz')).toEqual({ tipo: 'raiz-aberta', workspaceId: 'w1' });
    expect(await m.servico.classificar('C:\\')).toMatchObject({ tipo: 'recusa', motivo: 'é a raiz de um disco' });
    expect(await m.servico.classificar('C:\\livre')).toEqual({ tipo: 'projeto' });
    expect(m.alterar).not.toHaveBeenCalled();
  });

  it('a raiz que é a própria pasta de um projeto do workspace (aberto ou fechado) classifica como a pasta do projeto (R-01.3, R-01.8)', async () => {
    // O "Novo workspace" de pasta única grava a pasta como raiz (D-315, item 7): reabrir a pasta do projeto ativa o projeto
    // aberto (CA-01.3) ou o devolve ao workspace com nome e cor lembrados (CA-01.10), em vez de só ativar o workspace.
    const m = await montar({
      workspaces: [workspace('w1', { pastaRaiz: 'C:\\x', ultimoProjetoAtivoId: 'y' }), workspace('w2', { pastaRaiz: 'C:\\loja' }), workspace('w3', { pastaRaiz: 'C:\\casa' })],
      projetos: [projeto('x', 'w1'), projeto('y', 'w1'), projeto('loja', 'w2', { aberto: false }), projeto('dentro', 'w3')],
      ativo: 'y',
      workspaceAtivo: 'w1',
    });
    expect(await m.servico.classificar('C:\\X')).toEqual({ tipo: 'projeto' });
    expect(await m.servico.classificar('C:\\loja')).toEqual({ tipo: 'projeto' });
    // A raiz que não é pasta de projeto nenhum continua ativando o workspace (CA-17.25).
    expect(await m.servico.classificar('C:\\casa')).toEqual({ tipo: 'raiz-aberta', workspaceId: 'w3' });
  });
});

describe('adicionarProjeto ("Adicionar a", R-17.7)', () => {
  it('abre no workspace pedido, ou no ativo com null; workspace desconhecido é NAO_ENCONTRADO', async () => {
    const m = await geralEOutro();
    expect(await m.servico.adicionarProjeto('C:\\nova', 'w2')).toEqual({ ok: true, valor: { projetoId: 'novo1' } });
    expect(m.gravado().projetos.find((p) => p.id === 'novo1')).toMatchObject({ workspaceId: 'w2', aberto: true });
    expect(m.servico.visao()).toMatchObject({ ativoId: 'novo1', workspaceAtivoId: 'w2' });
    expect(await m.servico.adicionarProjeto('C:\\outra', null)).toEqual({ ok: true, valor: { projetoId: 'novo3' } });
    expect(m.gravado().projetos.find((p) => p.id === 'novo3')?.workspaceId).toBe('w2');
    expect(await m.servico.adicionarProjeto('C:\\mais', 'nao-existe')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('sem workspace gravado, adicionar ao "Geral" da visão o grava na mesma gravação', async () => {
    const m = await montar({ projetos: [projeto('a1', null)], ativo: 'a1' });
    const geral = m.servico.visao().workspaces[0]!.id;
    expect(await m.servico.adicionarProjeto('C:\\nova', geral)).toMatchObject({ ok: true });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    expect(m.gravado().workspaces.map((w) => w.id)).toEqual([geral]);
    expect(m.gravado().projetos.map((p) => p.workspaceId)).toEqual([geral, geral]);
  });
});

describe('criarWorkspace (R-17.9)', () => {
  it('CA-17.14: criar a partir de projetos em Geral move com o mesmo id', async () => {
    const m = await geralEOutro({ resultados: { r1: { raiz: 'C:\\raiz', pastas: ['C:\\a1', 'C:\\x', 'C:\\nova'] } } });
    const r = await m.servico.criarWorkspace({ nome: '  Loja  ', icone: 'pasta', tema: 'free', perfil: 'savant' }, { resultadoId: 'r1', indices: [0, 2] });
    expect(r).toEqual({ ok: true, valor: { workspaceId: 'novo1', pulados: 0 } });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    const g = m.gravado();
    // O mesmo id: abas e terminais do projeto seguem com ele (nenhum terminal encerrado).
    expect(g.projetos.find((p) => p.id === 'a1')).toMatchObject({ workspaceId: 'novo1', aberto: true });
    expect(g.projetos.find((p) => p.pastas[0]?.caminho === 'C:\\nova')).toMatchObject({ workspaceId: 'novo1', aberto: true, nomeExibicao: 'nova' });
    expect(g.projetos.filter((p) => p.aberto)).toHaveLength(4);
    expect(m.encerrados).toEqual([]);
    expect(g.workspaces.find((w) => w.id === 'novo1')).toEqual({
      id: 'novo1',
      nome: 'Loja',
      icone: 'pasta',
      cor: 'c3',
      tema: 'free',
      perfil: 'savant',
      aberto: true,
      pastaRaiz: 'C:\\raiz',
      ultimoProjetoAtivoId: 'a1',
    });
    // "Geral" esquece o último ativo que saiu dele; o workspace novo fica ativo no primeiro projeto dele.
    expect(g.workspaces.find((w) => w.id === 'geral')?.ultimoProjetoAtivoId).toBeNull();
    expect(m.servico.visao()).toMatchObject({ ativoId: 'a1', workspaceAtivoId: 'novo1' });
    expect(m.servico.visao().projetos.find((p) => p.caminho === 'C:\\nova')?.estado).toBe('disponivel');
    // O resultado é de uso único.
    expect(await m.servico.criarWorkspace({ nome: 'De novo' }, { resultadoId: 'r1', indices: [] })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('CA-17.14: o "Geral" que só existe na visão é gravado na mesma gravação de criar', async () => {
    const m = await montar({ projetos: [projeto('a1', null), projeto('a2', null)], ativo: 'a1', resultados: { r1: { raiz: 'C:\\raiz', pastas: ['C:\\a2'] } } });
    expect(await m.servico.criarWorkspace({ nome: 'Loja' }, { resultadoId: 'r1', indices: [0] })).toEqual({ ok: true, valor: { workspaceId: 'novo1', pulados: 0 } });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    const g = m.gravado();
    expect(g.workspaces.map((w) => w.id)).toEqual(['geral', 'novo1']);
    expect(g.projetos.map((p) => [p.id, p.workspaceId])).toEqual([
      ['a1', 'geral'],
      ['a2', 'novo1'],
    ]);
  });

  it('criar com pasta renomeada por fora pula com aviso e não cria indisponível', async () => {
    const m = await geralEOutro({ sumidos: ['C:\\sumiu'], resultados: { r1: { raiz: 'C:\\raiz', pastas: ['C:\\sumiu', 'C:\\boa'] } } });
    expect(await m.servico.criarWorkspace({ nome: 'Loja' }, { resultadoId: 'r1', indices: [0, 1] })).toEqual({ ok: true, valor: { workspaceId: 'novo1', pulados: 1 } });
    const g = m.gravado();
    expect(g.projetos.some((p) => p.pastas.some((pasta) => pasta.caminho === 'C:\\sumiu'))).toBe(false);
    expect(g.projetos.filter((p) => p.workspaceId === 'novo1').map((p) => p.nomeExibicao)).toEqual(['boa']);
    expect(m.servico.visao().projetos.filter((p) => p.estado === 'indisponivel')).toEqual([]);
    expect(m.avisos).toEqual([{ nivel: 'erro', texto: 'Não foi possível ler C:\\sumiu: arquivo não encontrado' }]);
  });

  it('CA-17.19: caminho por junção de um projeto já aberto não abre duas vezes', async () => {
    const juncoes = { 'C:\\atalho': 'c:\\b1', 'C:\\outro-atalho': 'c:\\b1' };
    const m = await geralEOutro({ juncoes, resultados: { r1: { raiz: 'C:\\raiz', pastas: ['C:\\atalho', 'C:\\nova', 'C:\\nova\\dentro'] } } });
    // b1 está em w2 (não é "Geral"): fica onde está, e a pasta aninhada na outra marcada também sai.
    expect(await m.servico.criarWorkspace({ nome: 'Loja' }, { resultadoId: 'r1', indices: [0, 1, 2] })).toEqual({ ok: true, valor: { workspaceId: 'novo1', pulados: 2 } });
    const g = m.gravado();
    expect(g.projetos.find((p) => p.id === 'b1')?.workspaceId).toBe('w2');
    expect(g.projetos.filter((p) => p.aberto)).toHaveLength(4);
    expect(m.avisos.map((a) => a.texto)).toEqual(['Não é possível abrir C:\\nova\\dentro como projeto: está dentro do projeto nova']);
    // Pelo "Adicionar a" também: a junção ativa o existente, sem projeto novo.
    const antes = m.gravado().projetos.length;
    expect(await m.servico.adicionarProjeto('C:\\outro-atalho', 'novo1')).toEqual({ ok: true, valor: { projetoId: 'b1' } });
    expect(m.gravado().projetos).toHaveLength(antes);
    expect(m.servico.visao().projetos.filter((p) => p.id === 'b1')).toHaveLength(1);
  });

  it('sem itens cria vazio e sem pasta-raiz; nome, índices e resultado inválidos não gravam', async () => {
    const m = await geralEOutro({ resultados: { r1: { raiz: 'C:\\raiz', pastas: ['C:\\nova'] } } });
    expect(await m.servico.criarWorkspace({ nome: 'x'.repeat(41) }, null)).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await m.servico.criarWorkspace({ nome: '   ' }, null)).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await m.servico.criarWorkspace({ nome: 'A', perfil: 'a\u0007' }, null)).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await m.servico.criarWorkspace({ nome: 'A' }, { resultadoId: 'r1', indices: [0, 0] })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await m.servico.criarWorkspace({ nome: 'A' }, { resultadoId: 'r1', indices: [-1] })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await m.servico.criarWorkspace({ nome: 'A' }, { resultadoId: 'r1', indices: [5] })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await m.servico.criarWorkspace({ nome: 'A' }, { resultadoId: 'r-outro', indices: [] })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(m.alterar).not.toHaveBeenCalled();
    expect(await m.servico.criarWorkspace({ nome: 'Vazio' }, null)).toEqual({ ok: true, valor: { workspaceId: 'novo1', pulados: 0 } });
    expect(m.gravado().workspaces.find((w) => w.id === 'novo1')).toMatchObject({ pastaRaiz: null, ultimoProjetoAtivoId: null, perfil: null, tema: 'padrao', icone: 'pasta' });
    expect(m.servico.visao()).toMatchObject({ ativoId: null, workspaceAtivoId: 'novo1' });
  });
});

describe('criarWorkspace com a pasta escolhida (R-17.7, R-17.9, R-17.20)', () => {
  it('cria o workspace e o projeto da pasta numa gravação só, com a pasta como raiz', async () => {
    const m = await geralEOutro();
    expect(await m.servico.criarWorkspace({ nome: 'nova' }, { pasta: 'C:\\nova' })).toEqual({ ok: true, valor: { workspaceId: 'novo1', pulados: 0 } });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    const g = m.gravado();
    const novo = g.projetos.find((p) => p.pastas[0]?.caminho === 'C:\\nova');
    expect(novo).toMatchObject({ workspaceId: 'novo1', aberto: true, nomeExibicao: 'nova' });
    expect(g.workspaces.find((w) => w.id === 'novo1')).toMatchObject({ pastaRaiz: 'C:\\nova', ultimoProjetoAtivoId: novo!.id });
    expect(m.servico.visao()).toMatchObject({ ativoId: novo!.id, workspaceAtivoId: 'novo1' });
  });

  it('pasta que sumiu: nada é gravado e nenhum workspace sobra', async () => {
    const m = await geralEOutro({ sumidos: ['C:\\sumiu'] });
    expect(await m.servico.criarWorkspace({ nome: 'sumiu' }, { pasta: 'C:\\sumiu' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(m.alterar).not.toHaveBeenCalled();
    expect(m.servico.visao().workspaces.map((w) => w.id)).toEqual(['geral', 'w2']);
  });

  it('pasta recusada por R-01.4: aviso de recusa, nada é gravado', async () => {
    const m = await geralEOutro();
    expect(await m.servico.criarWorkspace({ nome: 'dentro' }, { pasta: 'C:\\b1\\dentro' })).toMatchObject({ ok: false });
    expect(m.alterar).not.toHaveBeenCalled();
    expect(m.avisos.map((a) => a.texto)).toEqual(['Não é possível abrir C:\\b1\\dentro como projeto: está dentro do projeto b1']);
    expect(m.servico.visao().workspaces.map((w) => w.id)).toEqual(['geral', 'w2']);
  });

  it('pasta já aberta em outro workspace: ativa o existente (R-01.3) e não cria workspace', async () => {
    const m = await geralEOutro();
    expect(await m.servico.criarWorkspace({ nome: 'b1' }, { pasta: 'C:\\b1' })).toEqual({ ok: true, valor: { workspaceId: 'w2', pulados: 1 } });
    expect(m.servico.visao()).toMatchObject({ ativoId: 'b1', workspaceAtivoId: 'w2' });
    expect(m.servico.visao().workspaces.map((w) => w.id)).toEqual(['geral', 'w2']);
  });

  it('pasta de um projeto em "Geral": move com o mesmo id para o workspace novo', async () => {
    const m = await geralEOutro();
    expect(await m.servico.criarWorkspace({ nome: 'a2' }, { pasta: 'C:\\a2' })).toEqual({ ok: true, valor: { workspaceId: 'novo1', pulados: 0 } });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    expect(m.gravado().projetos.find((p) => p.id === 'a2')?.workspaceId).toBe('novo1');
    expect(m.servico.visao()).toMatchObject({ ativoId: 'a2', workspaceAtivoId: 'novo1' });
  });

  it('pasta vazia é entrada inválida', async () => {
    const m = await geralEOutro();
    expect(await m.servico.criarWorkspace({ nome: 'x' }, { pasta: '' })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(m.alterar).not.toHaveBeenCalled();
  });
});

describe('definirPerfil (R-17.10)', () => {
  it('grava o nome ou "Nenhum" numa gravação; o mesmo valor não grava; nome inválido e workspace desconhecido recusam', async () => {
    const m = await geralEOutro();
    expect(await m.servico.definirPerfil('w2', 'savant')).toEqual({ ok: true, valor: undefined });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    expect(m.gravado().workspaces.find((w) => w.id === 'w2')?.perfil).toBe('savant');
    expect(await m.servico.definirPerfil('w2', 'savant')).toEqual({ ok: true, valor: undefined });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    expect(await m.servico.definirPerfil('w2', null)).toEqual({ ok: true, valor: undefined });
    expect(m.gravado().workspaces.find((w) => w.id === 'w2')?.perfil).toBeNull();
    expect(await m.servico.definirPerfil('w2', 'x'.repeat(201))).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await m.servico.definirPerfil('w2', 'a\nb')).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await m.servico.definirPerfil('nao-existe', 'savant')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });
});

describe('fecharWorkspace (R-17.15)', () => {
  it('fecha o workspace e todos os projetos numa gravação; o seguinte fica ativo no último projeto dele; terminais encerram', async () => {
    const m = await geralEOutro({ extra: { workspacesGuardados: [{ pastaRaiz: 'C:\\velha', nome: 'Velha', icone: 'pasta', cor: 'c1', tema: 'padrao', perfil: null }] } });
    expect(await m.servico.fecharWorkspace('geral')).toEqual({ ok: true, valor: undefined });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    const g = m.gravado();
    expect(g.projetos.filter((p) => p.aberto).map((p) => p.id)).toEqual(['b1']);
    expect(g.workspaces.find((w) => w.id === 'geral')?.aberto).toBe(false);
    expect(g).toMatchObject({ projetoAtivoId: 'b1', workspaceAtivoId: 'w2' });
    // Guardar por pasta-raiz é da parte 2 (D-313): a lista fica como estava.
    expect(g.workspacesGuardados).toEqual([{ pastaRaiz: 'C:\\velha', nome: 'Velha', icone: 'pasta', cor: 'c1', tema: 'padrao', perfil: null }]);
    await vi.waitFor(() => expect(m.encerrados.sort()).toEqual(['t-a1', 't-a2']));
    expect(m.servico.visao().projetos.map((p) => p.id)).toEqual(['b1']);
    // O último: nenhum ativo.
    expect(await m.servico.fecharWorkspace('w2')).toEqual({ ok: true, valor: undefined });
    expect(m.servico.visao()).toMatchObject({ projetos: [], workspaces: [], ativoId: null, workspaceAtivoId: null });
    expect(await m.servico.fecharWorkspace('w2')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('fechar um workspace que não é o ativo não muda o ativo', async () => {
    const m = await geralEOutro();
    expect(await m.servico.fecharWorkspace('w2')).toEqual({ ok: true, valor: undefined });
    expect(m.gravado()).toMatchObject({ projetoAtivoId: 'a1', workspaceAtivoId: 'geral' });
  });
});

describe('CA-17.31: uma gravação por operação, antes ou depois', () => {
  it('CA-17.31: falha de gravação no meio de criar, mover e fechar deixa o antes ou o depois', async () => {
    const m = await geralEOutro({ resultados: { r1: { raiz: 'C:\\raiz', pastas: ['C:\\a2', 'C:\\nova'] }, r2: { raiz: 'C:\\raiz', pastas: ['C:\\a2', 'C:\\nova'] } } });
    const antes = JSON.stringify(m.servico.visao());
    const falhar = () =>
      m.alterar.mockImplementationOnce(() => {
        throw new Error('disco cheio');
      });
    // Cada operação que falha na gravação deixa o antes inteiro em memória (e o disco não recebeu nada).
    falhar();
    expect(await m.servico.criarWorkspace({ nome: 'Loja' }, { resultadoId: 'r1', indices: [0, 1] })).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    falhar();
    expect(await m.servico.moverProjeto('a1', 'w2')).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    falhar();
    expect(await m.servico.fecharWorkspace('geral')).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    expect(JSON.stringify(m.servico.visao())).toBe(antes);
    expect(m.encerrados).toEqual([]);
    // Sem falha, cada uma é uma gravação só, com o depois inteiro.
    m.alterar.mockClear();
    const criado = await m.servico.criarWorkspace({ nome: 'Loja' }, { resultadoId: 'r2', indices: [0, 1] });
    if (!criado.ok) throw new Error('criar falhou');
    expect(m.alterar).toHaveBeenCalledTimes(1);
    expect(m.gravado().projetos.filter((p) => p.workspaceId === criado.valor.workspaceId).map((p) => p.nomeExibicao)).toEqual(['a2', 'nova']);
    expect(m.gravado().workspaces.some((w) => w.id === criado.valor.workspaceId)).toBe(true);
    m.alterar.mockClear();
    expect(await m.servico.moverProjeto('a1', 'w2')).toMatchObject({ ok: true });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    m.alterar.mockClear();
    expect(await m.servico.fecharWorkspace('w2')).toMatchObject({ ok: true });
    expect(m.alterar).toHaveBeenCalledTimes(1);
    const g = m.gravado();
    expect(g.workspaces.find((w) => w.id === 'w2')?.aberto).toBe(false);
    expect(g.projetos.filter((p) => p.workspaceId === 'w2').every((p) => !p.aberto)).toBe(true);
  });
});

describe('migração: perfil e aviso único (R-17.19)', () => {
  const migrado = (perfil: () => string | null) =>
    montar({
      workspaces: [workspace('geral', { nome: 'Geral' })],
      projetos: [projeto('a1', 'geral'), projeto('a2', 'geral')],
      ativo: 'a1',
      workspaceAtivo: 'geral',
      extra: { avisoDeWorkspacesPendente: true },
      deps: { perfilPreSelecionadoDaMigracao: perfil },
    });

  it('CA-17.13 (serviço): pré-seleção do perfil e aviso único só na primeira partida', async () => {
    const perfil = vi.fn(() => 'savant');
    const alterar = vi.fn();
    const avisos: Array<Omit<Aviso, 'id'>> = [];
    const inicial: Projetos = { ...ProjetosPadrao, projetoAtivoId: 'a1', workspaceAtivoId: 'geral', workspaces: [workspace('geral', { nome: 'Geral' })], projetos: [projeto('a1', 'geral')], avisoDeWorkspacesPendente: true };
    const deps = (dados: Projetos): DependenciasDoServico => ({
      armazem: { alterar },
      inicial: dados,
      descartados: [],
      somenteMemoria: false,
      sonda: { verificar: (c) => Promise.resolve(disponivel(c)) },
      tipoDeUnidade: () => Promise.resolve('fixa'),
      chaveDaPastaDeDados: 'c:\\dados-do-mimic',
      terminais: { listar: () => [], encerrar: () => Promise.resolve() } as unknown as DependenciasDoServico['terminais'],
      avisar: (aviso) => void avisos.push(aviso),
      novoId: () => 'id',
      perfilPreSelecionadoDaMigracao: perfil,
    });
    await new ServicoDeProjetos(deps(inicial)).iniciar();
    const primeira = (alterar.mock.calls[0]![0] as (v: Projetos) => Projetos)({} as Projetos);
    expect(primeira.workspaces[0]?.perfil).toBe('savant');
    expect(primeira.avisoDeWorkspacesPendente).toBe(false);
    expect(avisos).toEqual([{ nivel: 'aviso', texto: AVISO_DA_MIGRACAO_PARA_WORKSPACES }]);
    expect(AVISO_DA_MIGRACAO_PARA_WORKSPACES).toBe('Agora o Mimic agrupa projetos em workspaces. Seus projetos estão em Geral; use Abrir pasta… para montar um workspace ou Mover para… em cada projeto');
    // Segunda partida, sobre o que foi gravado: nem aviso, nem nova pré-seleção.
    alterar.mockClear();
    const segunda = new ServicoDeProjetos(deps(primeira));
    await segunda.iniciar();
    expect(avisos).toHaveLength(1);
    expect(perfil).toHaveBeenCalledTimes(1);
    expect(segunda.visao().workspaces[0]?.perfil).toBe('savant');
  });

  it('sem perfil que case, a função que falha ou devolve nome inválido: "Nenhum", e o aviso sai do mesmo jeito', async () => {
    for (const perfil of [() => null, () => { throw new Error('perfis ilegíveis'); }, () => 'a\u0000b']) {
      const m = await migrado(perfil);
      expect(m.servico.visao().workspaces[0]?.perfil).toBeNull();
    }
  });
});

describe('gravação que falha não tem efeito', () => {
  const falharUma = (alterar: ReturnType<typeof vi.fn>) =>
    alterar.mockImplementationOnce(() => {
      throw new Error('disco cheio');
    });

  it('fechar: INESPERADO, o projeto continua aberto e disponível, e nenhum terminal encerra', async () => {
    const m = await geralEOutro();
    const antes = JSON.stringify(m.servico.visao());
    falharUma(m.alterar);
    expect(await m.servico.fechar('a2')).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    expect(JSON.stringify(m.servico.visao())).toBe(antes);
    expect(m.servico.raizDe('a2', 'a2-pasta')).toBe('C:\\a2');
    await new Promise((pronto) => setTimeout(pronto, 10));
    expect(m.encerrados).toEqual([]);
    // Sem falha, fecha como sempre.
    expect(await m.servico.fechar('a2')).toEqual({ ok: true, valor: undefined });
    await vi.waitFor(() => expect(m.encerrados).toEqual(['t-a2']));
  });

  it('abrir e adicionar: INESPERADO, nenhum projeto novo nem vivo, e o ativo não muda', async () => {
    const m = await geralEOutro();
    const antes = JSON.stringify(m.servico.visao());
    falharUma(m.alterar);
    expect(await m.servico.abrirCaminho('C:\\nova')).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    falharUma(m.alterar);
    expect(await m.servico.adicionarProjeto('C:\\nova', 'w2')).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    // A pasta de um aberto que não é o ativo: ativar falha junto.
    falharUma(m.alterar);
    expect(await m.servico.abrirCaminho('C:\\b1')).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    expect(JSON.stringify(m.servico.visao())).toBe(antes);
    expect(m.servico.raizDe('novo1', 'novo2')).toBeNull();
    expect(await m.servico.abrirCaminho('C:\\nova')).toMatchObject({ ok: true, valor: { projetoId: expect.any(String) } });
  });

  it('partida: a gravação que falha deixa o saneado e a migração em memória e o aviso sai uma vez', async () => {
    const alterar = vi.fn(() => {
      throw new Error('disco cheio');
    });
    const avisos: Array<Omit<Aviso, 'id'>> = [];
    const servico = new ServicoDeProjetos({
      armazem: { alterar },
      inicial: { ...ProjetosPadrao, projetoAtivoId: 'sumiu', workspaceAtivoId: 'geral', workspaces: [workspace('geral', { nome: 'Geral' })], projetos: [projeto('a1', 'geral')], avisoDeWorkspacesPendente: true },
      descartados: [],
      somenteMemoria: false,
      sonda: { verificar: (c) => Promise.resolve(disponivel(c)) },
      tipoDeUnidade: () => Promise.resolve('fixa'),
      chaveDaPastaDeDados: 'c:\\dados-do-mimic',
      terminais: { listar: () => [], encerrar: () => Promise.resolve() } as unknown as DependenciasDoServico['terminais'],
      avisar: (aviso) => void avisos.push(aviso),
      novoId: () => 'id',
      perfilPreSelecionadoDaMigracao: () => 'savant',
    });
    await servico.iniciar();
    expect(alterar).toHaveBeenCalled();
    // O ativo gravado que não existe foi trocado (saneamento) e "Geral" tem o perfil, só em memória.
    expect(servico.visao()).toMatchObject({ ativoId: 'a1', workspaces: [{ id: 'geral', perfil: 'savant' }] });
    expect(avisos.filter((a) => a.texto === AVISO_DA_MIGRACAO_PARA_WORKSPACES)).toHaveLength(1);
  });
});

describe('abrir pelo caminho com o projeto num workspace fechado (plano 18a, tarefa 14)', () => {
  it('sem workspace ativo, o registro fechado reabre em "Geral" e o workspace fechado continua fechado (visão e carga concordam)', async () => {
    const m = await montar({
      workspaces: [workspace('w2', { aberto: false })],
      projetos: [projeto('b1', 'w2', { aberto: false })],
      ativo: null,
      workspaceAtivo: null,
    });
    const aberto = await m.servico.abrirCaminho('C:\\b1');
    expect(aberto).toEqual({ ok: true, valor: { projetoId: 'b1' } });
    const gravado = m.gravado();
    expect(gravado.projetos.find((p) => p.id === 'b1')!.workspaceId).not.toBe('w2');
    expect(gravado.workspaces.find((w) => w.id === 'w2')!.aberto).toBe(false);
    const visao = m.servico.visao();
    expect(visao.workspaces.map((w) => w.nome)).toEqual(['Geral']);
    expect(visao.workspaces[0]!.projetoIds).toEqual(['b1']);
  });
});
