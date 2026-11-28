import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResultadoDaVerificacao } from '../arquivos/verificar-pasta';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import { INTERFACE_PADRAO } from '../../compartilhado/projetos/interface-do-projeto';
import type { Aviso } from '../../compartilhado/projetos/visao';
import { ProjetosPadrao, type ProjetoGravado, type Projetos } from '../dados/esquemas';
import { registrar, registrarErro } from '../log/log';
import { ServicoDeProjetos, type DependenciasDoServico } from './servico';

vi.mock('../log/log', () => ({ registrar: vi.fn(), registrarErro: vi.fn() }));

// Serviço de projetos com sonda, unidade, terminais e armazém falsos. Os caminhos são de mentira: nada aqui toca o disco.

const PASTA_DE_DADOS = 'C:\\Users\\eu\\AppData\\Roaming\\Mimic';

/** Chave como a do `chaveDeCaminhoReal`: barras invertidas, sem barra final (exceto na raiz), sem caixa. */
function chaveDe(caminho: string): string {
  const c = caminho.replace(/\//g, '\\');
  return (c.length > 3 && c.endsWith('\\') ? c.slice(0, -1) : c).toLowerCase();
}
function exibicaoDe(caminho: string): string {
  const c = caminho.replace(/\//g, '\\');
  return (c.length > 3 && c.endsWith('\\') ? c.slice(0, -1) : c).replace(/^[a-z]:/, (u) => u.toUpperCase());
}
/** `real` é o caminho real com a caixa gravada em disco; por padrão, o próprio caminho pedido. */
const disponivel = (caminho: string, chave = chaveDe(caminho), real = exibicaoDe(caminho)): ResultadoDaVerificacao => ({
  estado: 'disponivel',
  chave,
  exibicao: exibicaoDe(caminho),
  real,
});
const indisponivel = (codigo: 'NAO_ENCONTRADO' | 'ACESSO_NEGADO' | 'TEMPO_ESGOTADO'): ResultadoDaVerificacao => ({ estado: 'indisponivel', codigo });

interface Segurado {
  soltar(resultado: ResultadoDaVerificacao): void;
}

/** Sonda falsa: por padrão a pasta existe e a chave é o próprio caminho; cada caminho pode ter respostas na fila. */
class SondaFalsa {
  readonly pedidos: string[] = [];
  private readonly fila = new Map<string, (() => Promise<ResultadoDaVerificacao>)[]>();
  private readonly fixas = new Map<string, () => Promise<ResultadoDaVerificacao>>();

  verificar = (caminho: string): Promise<ResultadoDaVerificacao> => {
    this.pedidos.push(caminho);
    const proxima = this.fila.get(chaveDe(caminho))?.shift();
    if (proxima) return proxima();
    const fixa = this.fixas.get(chaveDe(caminho));
    return fixa ? fixa() : Promise.resolve(disponivel(caminho));
  };

  /** Toda verificação de `caminho` devolve `resultado` (depois de `atrasoMs`, no relógio do Vitest). */
  sempre(caminho: string, resultado: ResultadoDaVerificacao, atrasoMs = 0): void {
    this.fixas.set(chaveDe(caminho), () => this.depois(resultado, atrasoMs));
  }

  /** A próxima verificação de `caminho` devolve `resultado` (depois de `atrasoMs`). */
  umaVez(caminho: string, resultado: ResultadoDaVerificacao, atrasoMs = 0): void {
    this.enfileirar(caminho, () => this.depois(resultado, atrasoMs));
  }

  /** A próxima verificação de `caminho` fica pendente até o teste soltar. */
  segurar(caminho: string): Segurado {
    let soltar: (r: ResultadoDaVerificacao) => void = () => undefined;
    const promessa = new Promise<ResultadoDaVerificacao>((resolver) => (soltar = resolver));
    this.enfileirar(caminho, () => promessa);
    return { soltar: (r) => soltar(r) };
  }

  private enfileirar(caminho: string, fn: () => Promise<ResultadoDaVerificacao>): void {
    const chave = chaveDe(caminho);
    this.fila.set(chave, [...(this.fila.get(chave) ?? []), fn]);
  }

  private depois(resultado: ResultadoDaVerificacao, atrasoMs: number): Promise<ResultadoDaVerificacao> {
    if (atrasoMs === 0) return Promise.resolve(resultado);
    return new Promise((resolver) => setTimeout(() => resolver(resultado), atrasoMs));
  }
}

/** O workspace dos projetos de teste (F-17): aberto, ativo. */
const W1: Projetos['workspaces'][number] = { id: 'w1', nome: 'W1', icone: 'pasta', cor: 'c1', tema: 'padrao', perfil: null, aberto: true, pastaRaiz: null, ultimoProjetoAtivoId: null };

function projeto(id: string, caminho: string, extra: Partial<ProjetoGravado> & { ultimaChave?: string | null } = {}): ProjetoGravado {
  const { ultimaChave = null, ...resto } = extra;
  return {
    id,
    nomeExibicao: id,
    cor: null,
    aberto: true,
    interface: { ...INTERFACE_PADRAO, arvore: { ...INTERFACE_PADRAO.arvore } },
    task: { modelo: 'tipo-identificador', vinculos: {} },
    pastas: [{ id: `${id}-pasta`, caminho, ultimaChave }],
    config: {},
    workspaceId: 'w1',
    ...resto,
  };
}

interface Montagem {
  servico: ServicoDeProjetos;
  sonda: SondaFalsa;
  avisos: Omit<Aviso, 'id'>[];
  alterar: ReturnType<typeof vi.fn>;
  terminais: { listar: ReturnType<typeof vi.fn>; encerrar: ReturnType<typeof vi.fn> };
  tipoDeUnidade: ReturnType<typeof vi.fn>;
}

function montar(opcoes: { projetos?: ProjetoGravado[]; workspaces?: Projetos['workspaces']; ativo?: string | null; somenteMemoria?: boolean; sonda?: SondaFalsa } = {}): Montagem {
  const sonda = opcoes.sonda ?? new SondaFalsa();
  const avisos: Omit<Aviso, 'id'>[] = [];
  const alterar = vi.fn();
  const terminais = { listar: vi.fn(() => []), encerrar: vi.fn(() => Promise.resolve()) };
  const tipoDeUnidade = vi.fn<DependenciasDoServico['tipoDeUnidade']>(() => Promise.resolve('fixa'));
  let contador = 0;
  const inicial: Projetos = { ...ProjetosPadrao, projetoAtivoId: opcoes.ativo ?? opcoes.projetos?.[0]?.id ?? null, projetos: opcoes.projetos ?? [], workspaceAtivoId: 'w1', workspaces: opcoes.workspaces ?? [W1] };
  const deps: DependenciasDoServico = {
    armazem: { alterar },
    inicial,
    descartados: [],
    somenteMemoria: opcoes.somenteMemoria ?? false,
    sonda,
    tipoDeUnidade,
    chaveDaPastaDeDados: chaveDe(PASTA_DE_DADOS),
    terminais: terminais as unknown as DependenciasDoServico['terminais'],
    avisar: (aviso) => avisos.push(aviso),
    novoId: () => `novo${++contador}`,
  };
  return { servico: new ServicoDeProjetos(deps), sonda, avisos, alterar, terminais, tipoDeUnidade };
}

const textos = (m: Montagem): string[] => m.avisos.map((a) => a.texto);
const ids = (m: Montagem): string[] => m.servico.visao().projetos.map((p) => p.id);
const doProjeto = (m: Montagem, id: string) => m.servico.visao().projetos.find((p) => p.id === id);

afterEach(() => {
  vi.useRealTimers();
  vi.mocked(registrar).mockClear();
  vi.mocked(registrarErro).mockClear();
});

describe('recusas ao abrir (R-01.4, D-113)', () => {
  let m: Montagem;
  beforeEach(async () => {
    m = montar({ projetos: [projeto('loja', 'C:\\codigo\\loja', { nomeExibicao: 'Loja' })] });
    await m.servico.iniciar();
  });

  it.each([
    ['a raiz de um disco', 'C:\\', 'Não é possível abrir C:\\ como projeto: é a raiz de um disco'],
    ['a raiz de um compartilhamento de rede', '\\\\servidor\\pasta', 'Não é possível abrir \\\\servidor\\pasta como projeto: é a raiz de um disco'],
    ['uma subpasta de um projeto aberto', 'C:\\codigo\\loja\\src', 'Não é possível abrir C:\\codigo\\loja\\src como projeto: está dentro do projeto Loja'],
    ['a pasta-mãe de um projeto aberto', 'C:\\codigo', 'Não é possível abrir C:\\codigo como projeto: contém o projeto Loja'],
    ['a pasta de dados do Mimic', PASTA_DE_DADOS, `Não é possível abrir ${PASTA_DE_DADOS} como projeto: é a pasta de dados do Mimic`],
    ['uma subpasta da pasta de dados', `${PASTA_DE_DADOS}\\dados`, `Não é possível abrir ${PASTA_DE_DADOS}\\dados como projeto: é a pasta de dados do Mimic`],
  ])('%s é recusada com o texto exato e nenhum projeto é criado', async (_nome, caminho, texto) => {
    const r = await m.servico.abrirCaminho(caminho);
    expect(r).toEqual({ ok: true, valor: null });
    expect(textos(m)).toEqual([texto]);
    expect(m.avisos[0]?.nivel).toBe('erro');
    expect(ids(m)).toEqual(['loja']);
    expect(m.servico.visao().ativoId).toBe('loja');
  });

  it('a raiz de uma unidade cuja chave é uma pasta de verdade (subst) não é raiz de disco; grava a pasta real com a caixa do disco', async () => {
    m.sonda.sempre('Z:\\', disponivel('Z:\\', 'c:\\codigo\\outro', 'C:\\Codigo\\Outro'));
    const r = await m.servico.abrirCaminho('Z:\\');
    expect(r.ok && r.valor).toEqual({ projetoId: 'novo1' });
    expect(textos(m)).toEqual([]);
    expect(doProjeto(m, 'novo1')).toMatchObject({ nome: 'Outro', caminho: 'C:\\Codigo\\Outro' });
    expect(ultimoGravado(m).projetos.find((p) => p.id === 'novo1')?.pastas[0]?.caminho).toBe('C:\\Codigo\\Outro');
  });

  it('proj-outro, ao lado de proj, abre', async () => {
    const r = await m.servico.abrirCaminho('C:\\codigo\\loja-outro');
    expect(r).toEqual({ ok: true, valor: { projetoId: 'novo1' } });
    expect(ids(m)).toEqual(['loja', 'novo1']);
    expect(doProjeto(m, 'novo1')).toMatchObject({ nome: 'loja-outro', cor: 'c2', estado: 'disponivel', caminho: 'C:\\codigo\\loja-outro' });
    expect(m.servico.visao().ativoId).toBe('novo1');
  });

  it('pasta-mãe de um projeto indisponível e de um que ainda verifica também é recusada (pela última chave ou pelo caminho)', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('D:\\velho\\loja', indisponivel('NAO_ENCONTRADO'));
    const segurado = sonda.segurar('E:\\lento\\api');
    const n = montar({
      sonda,
      projetos: [projeto('loja', 'D:\\velho\\loja', { nomeExibicao: 'Loja', ultimaChave: 'c:\\codigo\\loja' }), projeto('api', 'E:\\lento\\api', { nomeExibicao: 'Api' })],
    });
    const partida = n.servico.iniciar();
    const r1 = n.servico.abrirCaminho('C:\\codigo');
    segurado.soltar(indisponivel('TEMPO_ESGOTADO'));
    await partida;
    expect(await r1).toEqual({ ok: true, valor: null });
    expect(await n.servico.abrirCaminho('E:\\lento')).toEqual({ ok: true, valor: null });
    expect(textos(n)).toEqual(['Não é possível abrir C:\\codigo como projeto: contém o projeto Loja', 'Não é possível abrir E:\\lento como projeto: contém o projeto Api']);
  });
});

describe('localizar pasta (R-01.11, CA-01.6)', () => {
  async function comIndisponivel(): Promise<Montagem> {
    const sonda = new SondaFalsa();
    sonda.umaVez('D:\\sumiu', indisponivel('NAO_ENCONTRADO'));
    const m = montar({ sonda, projetos: [projeto('loja', 'C:\\codigo\\loja', { nomeExibicao: 'Loja' }), projeto('api', 'D:\\sumiu', { nomeExibicao: 'Api', cor: 'c5' })] });
    await m.servico.iniciar();
    expect(doProjeto(m, 'api')?.estado).toBe('indisponivel');
    return m;
  }

  it.each([
    ['C:\\', 'Não é possível abrir C:\\ como projeto: é a raiz de um disco'],
    ['C:\\codigo\\loja\\src', 'Não é possível abrir C:\\codigo\\loja\\src como projeto: está dentro do projeto Loja'],
    ['C:\\codigo', 'Não é possível abrir C:\\codigo como projeto: contém o projeto Loja'],
    [PASTA_DE_DADOS, `Não é possível abrir ${PASTA_DE_DADOS} como projeto: é a pasta de dados do Mimic`],
    [`${PASTA_DE_DADOS}\\dados`, `Não é possível abrir ${PASTA_DE_DADOS}\\dados como projeto: é a pasta de dados do Mimic`],
  ])('%s é recusada como em abrir e o projeto continua indisponível', async (caminho, texto) => {
    const m = await comIndisponivel();
    expect(await m.servico.localizar('api', caminho)).toEqual({ ok: true, valor: undefined });
    expect(textos(m)).toEqual([texto]);
    expect(doProjeto(m, 'api')).toMatchObject({ estado: 'indisponivel', caminho: 'D:\\sumiu' });
  });

  it('a pasta de outro projeto aberto não é aceita: "já é a pasta do projeto <nome>" (D-138 (5))', async () => {
    const m = await comIndisponivel();
    await m.servico.localizar('api', 'C:\\codigo\\loja');
    expect(textos(m)).toEqual(['Não é possível abrir C:\\codigo\\loja como projeto: já é a pasta do projeto Loja']);
    expect(doProjeto(m, 'api')?.estado).toBe('indisponivel');
  });

  it('o novo caminho mantém id, nome e cor e passa a disponível, com a última chave gravada', async () => {
    const m = await comIndisponivel();
    expect(await m.servico.localizar('api', 'D:\\movida\\api')).toEqual({ ok: true, valor: undefined });
    expect(doProjeto(m, 'api')).toMatchObject({ id: 'api', nome: 'Api', cor: 'c5', estado: 'disponivel', motivo: null, caminho: 'D:\\movida\\api' });
    const gravado = ultimoGravado(m);
    expect(gravado.projetos.find((p) => p.id === 'api')?.pastas[0]).toMatchObject({ caminho: 'D:\\movida\\api', ultimaChave: 'd:\\movida\\api' });
    expect(m.servico.raizDe('api', 'api-pasta')).toBe('D:\\movida\\api');
  });

  it('pasta sem leitura não muda nada e avisa', async () => {
    const m = await comIndisponivel();
    m.sonda.umaVez('D:\\negada', indisponivel('ACESSO_NEGADO'));
    await m.servico.localizar('api', 'D:\\negada');
    expect(textos(m)).toEqual(['Não foi possível ler D:\\negada: acesso negado']);
    expect(doProjeto(m, 'api')).toMatchObject({ estado: 'indisponivel', caminho: 'D:\\sumiu' });
  });
});

/** O valor que o serviço mandou gravar por último (cada `alterar` recebe uma função do valor anterior). */
function ultimoGravado(m: Montagem): Projetos {
  const chamadas = m.alterar.mock.calls;
  const fn = chamadas[chamadas.length - 1]?.[0] as ((v: Projetos) => Projetos) | undefined;
  if (!fn) throw new Error('nada foi gravado');
  return fn({ ...ProjetosPadrao, projetoAtivoId: null, projetos: [] });
}

describe('mesma pasta (R-01.3, D-107)', () => {
  it('duas chamadas simultâneas com a mesma pasta criam um projeto só', async () => {
    const m = montar();
    await m.servico.iniciar();
    const [a, b] = await Promise.all([m.servico.abrirCaminho('C:\\codigo\\loja'), m.servico.abrirCaminho('c:/CODIGO/Loja/')]);
    expect(a).toEqual({ ok: true, valor: { projetoId: 'novo1' } });
    expect(b).toEqual({ ok: true, valor: { projetoId: 'novo1' } });
    expect(ids(m)).toEqual(['novo1']);
  });

  it('a pasta de um projeto ainda verificando espera a verificação e ativa o existente', async () => {
    const sonda = new SondaFalsa();
    const segurado = sonda.segurar('C:\\codigo\\api');
    const m = montar({ sonda, projetos: [projeto('loja', 'C:\\codigo\\loja'), projeto('api', 'C:\\codigo\\api')], ativo: 'loja' });
    const partida = m.servico.iniciar();
    let resolvido = false;
    const pedido = m.servico.abrirCaminho('C:\\codigo\\api').then((r) => {
      resolvido = true;
      return r;
    });
    await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    expect(resolvido).toBe(false);
    expect(doProjeto(m, 'api')?.estado).toBe('verificando');
    segurado.soltar(disponivel('C:\\codigo\\api'));
    await partida;
    expect(await pedido).toEqual({ ok: true, valor: { projetoId: 'api' } });
    expect(ids(m)).toEqual(['loja', 'api']);
    expect(m.servico.visao().ativoId).toBe('api');
  });

  it('a pasta igual à última chave de um projeto indisponível funciona como "Localizar": grava o caminho novo, volta disponível e ativa (D-138 (3))', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('Z:\\loja', indisponivel('NAO_ENCONTRADO'));
    const m = montar({
      sonda,
      projetos: [projeto('api', 'C:\\codigo\\api'), projeto('loja', 'Z:\\loja', { nomeExibicao: 'Loja', cor: 'c4', ultimaChave: 'c:\\codigo\\loja' })],
      ativo: 'api',
    });
    await m.servico.iniciar();
    expect(doProjeto(m, 'loja')?.estado).toBe('indisponivel');
    expect(await m.servico.abrirCaminho('C:\\codigo\\loja')).toEqual({ ok: true, valor: { projetoId: 'loja' } });
    expect(ids(m)).toEqual(['api', 'loja']);
    expect(m.servico.visao().ativoId).toBe('loja');
    expect(doProjeto(m, 'loja')).toMatchObject({ id: 'loja', nome: 'Loja', cor: 'c4', estado: 'disponivel', motivo: null, caminho: 'C:\\codigo\\loja' });
    const gravado = ultimoGravado(m);
    expect(gravado.projetoAtivoId).toBe('loja');
    expect(gravado.projetos.find((p) => p.id === 'loja')?.pastas[0]).toMatchObject({ id: 'loja-pasta', caminho: 'C:\\codigo\\loja', ultimaChave: 'c:\\codigo\\loja' });
    expect(m.servico.raizDe('loja', 'loja-pasta')).toBe('C:\\codigo\\loja');
    expect(textos(m)).toEqual([]);
  });

  it('reencontro do indisponível que já é o ativo: grava o caminho novo, volta disponível e continua o ativo (D-138 (3))', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('Z:\\loja', indisponivel('NAO_ENCONTRADO'));
    const m = montar({ sonda, projetos: [projeto('loja', 'Z:\\loja', { nomeExibicao: 'Loja', ultimaChave: 'c:\\codigo\\loja' })], ativo: 'loja' });
    await m.servico.iniciar();
    expect(m.servico.visao().ativoId).toBe('loja');
    expect(doProjeto(m, 'loja')?.estado).toBe('indisponivel');
    expect(await m.servico.abrirCaminho('C:\\codigo\\loja')).toEqual({ ok: true, valor: { projetoId: 'loja' } });
    expect(m.servico.visao().ativoId).toBe('loja');
    expect(doProjeto(m, 'loja')).toMatchObject({ estado: 'disponivel', caminho: 'C:\\codigo\\loja' });
    expect(ultimoGravado(m).projetos[0]?.pastas[0]).toMatchObject({ caminho: 'C:\\codigo\\loja', ultimaChave: 'c:\\codigo\\loja' });
    expect(textos(m)).toEqual([]);
  });

  describe('o "Localizar" automático do indisponível ainda passa pelas recusas (D-138 (3), R-01.4)', () => {
    /** "Loja" gravado em Z:\loja sem última chave (casa pelo caminho) e indisponível; a sonda devolve agora a chave dada. */
    async function reencontro(chaveNova: string, outro?: ProjetoGravado): Promise<Montagem> {
      const sonda = new SondaFalsa();
      sonda.umaVez('Z:\\loja', indisponivel('NAO_ENCONTRADO'));
      const m = montar({ sonda, projetos: [...(outro ? [outro] : []), projeto('loja', 'Z:\\loja', { nomeExibicao: 'Loja' })], ativo: 'loja' });
      await m.servico.iniciar();
      expect(doProjeto(m, 'loja')?.estado).toBe('indisponivel');
      m.sonda.sempre('Z:\\loja', disponivel('Z:\\loja', chaveNova));
      return m;
    }

    it.each([
      ['a pasta de dados do Mimic', chaveDe(PASTA_DE_DADOS), undefined, 'Não é possível abrir Z:\\loja como projeto: é a pasta de dados do Mimic'],
      ['dentro de outro projeto aberto', 'c:\\codigo\\loja', projeto('codigo', 'C:\\codigo', { nomeExibicao: 'Código' }), 'Não é possível abrir Z:\\loja como projeto: está dentro do projeto Código'],
      ['contém outro projeto aberto', 'c:\\codigo', projeto('api', 'C:\\codigo\\api', { nomeExibicao: 'Api' }), 'Não é possível abrir Z:\\loja como projeto: contém o projeto Api'],
    ])('%s: recusa com o texto exato e o projeto continua indisponível, com o caminho antigo', async (_nome, chaveNova, outro, texto) => {
      const m = await reencontro(chaveNova, outro);
      const gravacoes = m.alterar.mock.calls.length;
      expect(await m.servico.abrirCaminho('Z:\\loja')).toEqual({ ok: true, valor: null });
      expect(textos(m)).toEqual([texto]);
      expect(doProjeto(m, 'loja')).toMatchObject({ estado: 'indisponivel', caminho: 'Z:\\loja' });
      expect(m.alterar.mock.calls.length).toBe(gravacoes);
    });
  });

  it('outro caminho com a mesma chave (junção, nome curto) ativa o existente', async () => {
    const m = montar({ projetos: [projeto('loja', 'C:\\codigo\\loja'), projeto('api', 'C:\\codigo\\api')], ativo: 'api' });
    await m.servico.iniciar();
    m.sonda.sempre('C:\\atalho', disponivel('C:\\atalho', 'c:\\codigo\\loja'));
    expect(await m.servico.abrirCaminho('C:\\atalho')).toEqual({ ok: true, valor: { projetoId: 'loja' } });
    expect(ids(m)).toEqual(['loja', 'api']);
    expect(m.servico.visao().ativoId).toBe('loja');
  });
});

describe('leitura e tipo da unidade ao abrir', () => {
  it('ACESSO_NEGADO avisa "Não foi possível ler <caminho>: acesso negado" e não cria projeto', async () => {
    const m = montar();
    await m.servico.iniciar();
    m.sonda.sempre('C:\\negada', indisponivel('ACESSO_NEGADO'));
    expect(await m.servico.abrirCaminho('C:\\negada')).toEqual({ ok: true, valor: null });
    expect(textos(m)).toEqual(['Não foi possível ler C:\\negada: acesso negado']);
    expect(ids(m)).toEqual([]);
  });

  it('TEMPO_ESGOTADO avisa com o motivo e não cria projeto', async () => {
    const m = montar();
    await m.servico.iniciar();
    m.sonda.sempre('\\\\servidor\\pasta\\proj', indisponivel('TEMPO_ESGOTADO'));
    expect(await m.servico.abrirCaminho('\\\\servidor\\pasta\\proj')).toEqual({ ok: true, valor: null });
    expect(textos(m)).toEqual(['Não foi possível ler \\\\servidor\\pasta\\proj: tempo esgotado']);
    expect(ids(m)).toEqual([]);
  });

  it.each(['rede', 'removivel'] as const)('unidade %s avisa "Pasta em rede ou removível" e o projeto abre', async (tipo) => {
    const m = montar();
    await m.servico.iniciar();
    m.tipoDeUnidade.mockImplementation(() => Promise.resolve(tipo));
    const r = await m.servico.abrirCaminho('E:\\pendrive\\proj');
    expect(r).toEqual({ ok: true, valor: { projetoId: 'novo1' } });
    await vi.waitFor(() => expect(m.avisos).toEqual([{ nivel: 'aviso', texto: 'Pasta em rede ou removível: a atualização automática pode falhar' }]));
    expect(m.tipoDeUnidade).toHaveBeenCalledWith('e:\\pendrive\\proj');
  });

  it('o tipo da unidade não segura abrir nem a fila: o aviso chega depois', async () => {
    const m = montar();
    await m.servico.iniciar();
    let responder: (tipo: 'rede') => void = () => undefined;
    m.tipoDeUnidade.mockImplementation(() => new Promise((r) => (responder = r)));
    expect(await m.servico.abrirCaminho('E:\\a')).toEqual({ ok: true, valor: { projetoId: 'novo1' } });
    expect(await m.servico.abrirCaminho('E:\\b')).toEqual({ ok: true, valor: { projetoId: 'novo3' } });
    expect(m.avisos).toEqual([]);
    responder('rede');
    await vi.waitFor(() => expect(textos(m)).toContain('Pasta em rede ou removível: a atualização automática pode falhar'));
  });

  it('unidade desconhecida abre sem aviso e vai ao log sem caminho', async () => {
    const m = montar();
    await m.servico.iniciar();
    m.tipoDeUnidade.mockImplementation(() => Promise.resolve('desconhecida'));
    expect(await m.servico.abrirCaminho('C:\\codigo\\loja')).toEqual({ ok: true, valor: { projetoId: 'novo1' } });
    await vi.waitFor(() => expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ origem: 'projetos', codigo: 'projetos.unidade_desconhecida' })));
    expect(m.avisos).toEqual([]);
    expect(JSON.stringify(vi.mocked(registrar).mock.calls)).not.toContain('codigo\\\\loja');
  });
});

describe('fechar e reabrir (R-01.8, D-104, CA-01.10)', () => {
  it('fechar "Loja" com c4 e abrir a mesma pasta de novo devolve "Loja" e c4 no fim da barra', async () => {
    const m = montar({ projetos: [projeto('x', 'C:\\codigo\\x'), projeto('api', 'C:\\codigo\\api')] });
    await m.servico.iniciar();
    expect(await m.servico.renomear('x', 'Loja')).toEqual({ ok: true, valor: undefined });
    expect(await m.servico.mudarCor('x', 'c4')).toEqual({ ok: true, valor: undefined });
    expect(await m.servico.fechar('x')).toEqual({ ok: true, valor: undefined });
    expect(ids(m)).toEqual(['api']);
    const r = await m.servico.abrirCaminho('C:\\codigo\\x');
    expect(r).toEqual({ ok: true, valor: { projetoId: 'x' } });
    expect(ids(m)).toEqual(['api', 'x']);
    expect(doProjeto(m, 'x')).toMatchObject({ nome: 'Loja', cor: 'c4', estado: 'disponivel' });
    expect(m.servico.visao().ativoId).toBe('x');
    expect(ultimoGravado(m).projetos.map((p) => p.id)).toEqual(['api', 'x']);
  });

  it('reabrir um fechado reconhecido pela chave grava o caminho escolhido agora (unidade remapeada)', async () => {
    const m = montar({ projetos: [projeto('api', 'C:\\codigo\\api'), projeto('loja', 'Z:\\loja', { aberto: false, nomeExibicao: 'Loja', cor: 'c4', ultimaChave: 'c:\\codigo\\loja' })] });
    await m.servico.iniciar();
    expect(await m.servico.abrirCaminho('C:\\codigo\\loja')).toEqual({ ok: true, valor: { projetoId: 'loja' } });
    expect(doProjeto(m, 'loja')).toMatchObject({ nome: 'Loja', cor: 'c4', caminho: 'C:\\codigo\\loja', estado: 'disponivel' });
    const pasta = ultimoGravado(m).projetos.find((p) => p.id === 'loja')?.pastas[0];
    expect(pasta).toMatchObject({ id: 'loja-pasta', caminho: 'C:\\codigo\\loja', ultimaChave: 'c:\\codigo\\loja' });
  });

  it('um resultado de antes de fechar não vale depois de reabrir e "Tentar de novo" (geração única do serviço)', async () => {
    const sonda = new SondaFalsa();
    const antigo = sonda.segurar('C:\\a');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')] });
    const partida = m.servico.iniciar();
    await new Promise((r) => setImmediate(r));
    await m.servico.fechar('a');
    expect(await m.servico.abrirCaminho('C:\\a')).toEqual({ ok: true, valor: { projetoId: 'a' } });
    const novo = sonda.segurar('C:\\a');
    const tentativa = m.servico.tentarDeNovo('a');
    antigo.soltar(indisponivel('NAO_ENCONTRADO'));
    await partida;
    expect(doProjeto(m, 'a')?.estado).toBe('verificando');
    novo.soltar(disponivel('C:\\a'));
    await tentativa;
    expect(doProjeto(m, 'a')?.estado).toBe('disponivel');
  });

  it('o resultado de uma verificação que chega depois de fechar é ignorado', async () => {
    const sonda = new SondaFalsa();
    const segurado = sonda.segurar('C:\\a');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')] });
    const partida = m.servico.iniciar();
    await new Promise((r) => setImmediate(r));
    await m.servico.fechar('a');
    const gravacoes = m.alterar.mock.calls.length;
    segurado.soltar(disponivel('C:\\a'));
    await partida;
    expect(ids(m)).toEqual(['b']);
    expect(m.alterar.mock.calls.length).toBe(gravacoes);
  });

  it('fechar o ativo do meio ativa o anterior (R-17.5); o primeiro ativa o seguinte; o único deixa nenhum', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b'), projeto('c', 'C:\\c')], ativo: 'b' });
    await m.servico.iniciar();
    await m.servico.fechar('b');
    expect(m.servico.visao().ativoId).toBe('a');
    await m.servico.fechar('a');
    expect(m.servico.visao().ativoId).toBe('c');
    await m.servico.fechar('c');
    expect(m.servico.visao()).toMatchObject({ projetos: [], ativoId: null });
  });

  it('fechar um projeto que não é o ativo não troca o ativo', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')], ativo: 'a' });
    await m.servico.iniciar();
    await m.servico.fechar('b');
    expect(m.servico.visao().ativoId).toBe('a');
  });

  it('com um terminal cujo encerrar rejeita, o projeto sai da barra, aberto:false é gravado e a falha vai ao log', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')] });
    await m.servico.iniciar();
    m.terminais.listar.mockReturnValue([{ id: 't1' }, { id: 't2' }]);
    let rejeitar: (e: Error) => void = () => undefined;
    m.terminais.encerrar.mockImplementation((id: string) => (id === 't1' ? new Promise<void>((_, r) => (rejeitar = r)) : Promise.resolve()));
    expect(await m.servico.fechar('a')).toEqual({ ok: true, valor: undefined });
    expect(ids(m)).toEqual(['b']);
    expect(ultimoGravado(m).projetos.find((p) => p.id === 'a')?.aberto).toBe(false);
    expect(m.terminais.listar).toHaveBeenCalledWith('a');
    expect(m.terminais.encerrar).toHaveBeenCalledWith('t1');
    expect(m.terminais.encerrar).toHaveBeenCalledWith('t2');
    rejeitar(new Error('falhou'));
    await vi.waitFor(() => expect(registrarErro).toHaveBeenCalledWith('projetos', 'projetos.falha_ao_encerrar_terminal', expect.any(Error)));
  });

  it('remover da lista tira da barra e guarda nome e cor para a mesma pasta', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a', { nomeExibicao: 'Alfa', cor: 'c7' })] });
    await m.servico.iniciar();
    await m.servico.removerDaLista('a');
    expect(m.servico.visao()).toMatchObject({ projetos: [], ativoId: null });
    await m.servico.abrirCaminho('C:\\a');
    expect(doProjeto(m, 'a')).toMatchObject({ nome: 'Alfa', cor: 'c7' });
  });

  it('id desconhecido ou de projeto fechado devolve NAO_ENCONTRADO em todas as ações', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a'), projeto('f', 'C:\\f', { aberto: false })] });
    await m.servico.iniciar();
    for (const id of ['nada', 'f']) {
      for (const acao of [
        () => m.servico.ativar(id),
        () => m.servico.fechar(id),
        () => m.servico.removerDaLista(id),
        () => m.servico.renomear(id, 'X'),
        () => m.servico.mudarCor(id, 'c1'),
        () => m.servico.localizar(id, 'C:\\outra'),
        () => m.servico.tentarDeNovo(id),
        () => m.servico.guardarInterface(id, { visao: 'terminal' }),
        () => m.servico.marcarIndisponivel(id, 'TEMPO_ESGOTADO'),
      ]) {
        const r = await acao();
        expect(r.ok ? 'ok' : r.erro.codigo).toBe('NAO_ENCONTRADO');
      }
      expect(m.servico.raizDe(id, `${id}-pasta`)).toBeNull();
    }
  });
});

describe('partida (R-01.7, R-01.10)', () => {
  it.each([
    ['a mesma pasta', 'c:\\a'],
    ['uma pasta dentro dela', 'c:\\a\\sub'],
  ])('dois abertos cuja chave só se revela na verificação como %s: fecha o mais à direita e acusa em descartados', async (_nome, chave) => {
    const m = montar({ projetos: [projeto('a', 'C:\\a', { cor: 'c1' }), projeto('b', 'C:\\atalho', { cor: 'c2' }), projeto('c', 'C:\\c', { cor: 'c3' })], ativo: 'b' });
    m.sonda.sempre('C:\\atalho', disponivel('C:\\atalho', chave));
    await m.servico.iniciar();
    expect(ids(m)).toEqual(['a', 'c']);
    expect(m.servico.descartados()).toEqual(['projetos[1].aberto']);
    expect(m.servico.visao().ativoId).toBe('a');
    expect(ultimoGravado(m).projetos.find((p) => p.id === 'b')?.aberto).toBe(false);
  });

  it('o da direita verificado antes do da esquerda também é o fechado', async () => {
    const sonda = new SondaFalsa();
    const esquerda = sonda.segurar('C:\\atalho');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\atalho', { cor: 'c1' }), projeto('b', 'C:\\b', { cor: 'c2' })], ativo: 'a' });
    const partida = m.servico.iniciar();
    await new Promise((r) => setImmediate(r));
    esquerda.soltar(disponivel('C:\\atalho', 'c:\\b'));
    await partida;
    expect(ids(m)).toEqual(['a']);
    expect(m.servico.descartados()).toEqual(['projetos[1].aberto']);
  });

  it('ativar o próprio ativo durante a partida não conta como troca do usuário', async () => {
    const sonda = new SondaFalsa();
    const segurado = sonda.segurar('C:\\c');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b'), projeto('c', 'C:\\c')], ativo: 'c' });
    const partida = m.servico.iniciar();
    await new Promise((r) => setImmediate(r));
    await m.servico.ativar('c');
    segurado.soltar(indisponivel('NAO_ENCONTRADO'));
    await partida;
    expect(m.servico.visao().ativoId).toBe('a');
  });

  it('um projeto que responde em 10 ms fica disponível sem esperar outro que esgota o tempo em 2 s', async () => {
    vi.useFakeTimers();
    const sonda = new SondaFalsa();
    sonda.umaVez('C:\\rapido', disponivel('C:\\rapido'), 10);
    sonda.umaVez('\\\\servidor\\pasta\\lento', indisponivel('TEMPO_ESGOTADO'), 2000);
    const m = montar({ sonda, projetos: [projeto('lento', '\\\\servidor\\pasta\\lento'), projeto('rapido', 'C:\\rapido')], ativo: 'rapido' });
    const partida = m.servico.iniciar();
    expect(m.servico.visao().projetos.map((p) => p.estado)).toEqual(['verificando', 'verificando']);
    await vi.advanceTimersByTimeAsync(10);
    expect(doProjeto(m, 'rapido')?.estado).toBe('disponivel');
    expect(doProjeto(m, 'lento')?.estado).toBe('verificando');
    await vi.advanceTimersByTimeAsync(1990);
    await partida;
    expect(doProjeto(m, 'lento')).toMatchObject({ estado: 'indisponivel', motivo: 'tempo esgotado' });
  });

  it('ativo gravado indisponível: o primeiro disponível na ordem da barra vira o ativo', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('C:\\a', indisponivel('NAO_ENCONTRADO'));
    sonda.sempre('C:\\c', indisponivel('NAO_ENCONTRADO'));
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b'), projeto('c', 'C:\\c'), projeto('d', 'C:\\d')], ativo: 'c' });
    await m.servico.iniciar();
    expect(m.servico.visao().ativoId).toBe('b');
  });

  it('o primeiro disponível espera os anteriores na barra que ainda verificam', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('C:\\c', indisponivel('NAO_ENCONTRADO'));
    const segurado = sonda.segurar('C:\\a');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b'), projeto('c', 'C:\\c')], ativo: 'c' });
    const partida = m.servico.iniciar();
    await new Promise((r) => setImmediate(r));
    expect(m.servico.visao().ativoId).toBe('c');
    segurado.soltar(disponivel('C:\\a'));
    await partida;
    expect(m.servico.visao().ativoId).toBe('a');
  });

  it('ativo gravado indisponível enquanto a escolha da partida espera: publicado como verificando, nunca como o ativo indisponível (D-137)', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('C:\\a', indisponivel('NAO_ENCONTRADO'));
    const segurado = sonda.segurar('C:\\b');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')], ativo: 'a' });
    const publicadas: Array<[string | null, string | undefined]> = [];
    m.servico.aoMudar((v) => publicadas.push([v.ativoId, v.projetos.find((p) => p.id === v.ativoId)?.estado]));
    const partida = m.servico.iniciar();
    await new Promise((r) => setImmediate(r));
    expect(m.servico.visao().ativoId).toBe('a');
    expect(doProjeto(m, 'a')).toMatchObject({ estado: 'verificando', motivo: null });
    segurado.soltar(disponivel('C:\\b'));
    await partida;
    expect(m.servico.visao().ativoId).toBe('b');
    expect(doProjeto(m, 'a')).toMatchObject({ estado: 'indisponivel', motivo: 'arquivo não encontrado' });
    // Nenhuma visão publicada teve o gravado ativo e indisponível.
    expect(publicadas.filter(([, estado]) => estado === 'indisponivel')).toEqual([]);
    expect(publicadas.at(-1)).toEqual(['b', 'disponivel']);
  });

  it('nenhum disponível: o ativo indisponível aparece como tal quando a escolha da partida termina, com aviso aos ouvintes', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('C:\\a', indisponivel('NAO_ENCONTRADO'));
    const segurado = sonda.segurar('C:\\b');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')], ativo: 'a' });
    const publicadas: string[] = [];
    m.servico.aoMudar((v) => publicadas.push(v.projetos.find((p) => p.id === 'a')!.estado));
    const partida = m.servico.iniciar();
    await new Promise((r) => setImmediate(r));
    segurado.soltar(indisponivel('ACESSO_NEGADO'));
    await partida;
    expect(m.servico.visao().ativoId).toBe('a');
    expect(publicadas.at(-1)).toBe('indisponivel');
  });

  it('se o usuário ativou outro antes do resultado, nada muda', async () => {
    const sonda = new SondaFalsa();
    const segurado = sonda.segurar('C:\\c');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b'), projeto('c', 'C:\\c')], ativo: 'c' });
    const partida = m.servico.iniciar();
    await new Promise((r) => setImmediate(r));
    expect(await m.servico.ativar('b')).toEqual({ ok: true, valor: undefined });
    segurado.soltar(indisponivel('NAO_ENCONTRADO'));
    await partida;
    expect(m.servico.visao().ativoId).toBe('b');
  });

  it('ativo gravado disponível continua o ativo', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')], ativo: 'b' });
    await m.servico.iniciar();
    expect(m.servico.visao().ativoId).toBe('b');
  });

  it('nenhum disponível: o ativo gravado continua (indisponível), nenhum projeto é removido', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('C:\\a', indisponivel('NAO_ENCONTRADO'));
    sonda.sempre('C:\\b', indisponivel('ACESSO_NEGADO'));
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')], ativo: 'b' });
    await m.servico.iniciar();
    expect(m.servico.visao().ativoId).toBe('b');
    expect(m.servico.visao().projetos.map((p) => [p.id, p.estado, p.motivo])).toEqual([
      ['a', 'indisponivel', 'arquivo não encontrado'],
      ['b', 'indisponivel', 'acesso negado'],
    ]);
  });

  it('um resultado de geração antiga que chega depois de um "Tentar de novo" mais novo é ignorado', async () => {
    const sonda = new SondaFalsa();
    const antigo = sonda.segurar('C:\\a');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a')] });
    const partida = m.servico.iniciar();
    expect(await m.servico.tentarDeNovo('a')).toEqual({ ok: true, valor: undefined });
    expect(doProjeto(m, 'a')?.estado).toBe('disponivel');
    antigo.soltar(indisponivel('TEMPO_ESGOTADO'));
    await partida;
    expect(doProjeto(m, 'a')).toMatchObject({ estado: 'disponivel', motivo: null });
  });

  it('a última chave é gravada a cada verificação disponível', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a', { ultimaChave: 'c:\\velha' })] });
    await m.servico.iniciar();
    expect(ultimoGravado(m).projetos[0]?.pastas[0]?.ultimaChave).toBe('c:\\a');
  });

  it('projeto gravado na pasta de dados do Mimic ou dentro dela fecha e entra em descartados', async () => {
    const m = montar({
      projetos: [projeto('a', 'C:\\a', { cor: 'c1' }), projeto('dados', `${PASTA_DE_DADOS}\\dados`, { cor: 'c2' }), projeto('trocado', 'C:\\atalho-para-dados', { cor: 'c3' })],
      ativo: 'dados',
    });
    m.sonda.sempre('C:\\atalho-para-dados', disponivel('C:\\atalho-para-dados', chaveDe(PASTA_DE_DADOS)));
    await m.servico.iniciar();
    expect(ids(m)).toEqual(['a']);
    expect(m.servico.descartados()).toEqual(['projetos[1].aberto', 'projetos[2].aberto']);
    expect(m.servico.visao().ativoId).toBe('a');
    expect(ultimoGravado(m).projetos.map((p) => [p.id, p.aberto])).toEqual([
      ['a', true],
      ['dados', false],
      ['trocado', false],
    ]);
  });

  it('aplica sanearProjetos: aberto sem cor recebe cor e os descartados recebidos continuam', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a', { cor: 'c1' }), projeto('b', 'C:\\b')] });
    await m.servico.iniciar();
    expect(doProjeto(m, 'b')?.cor).toBe('c2');
    expect(m.servico.descartados()).toEqual(['projetos[1].cor']);
  });

  it('aoMudar avisa a cada mudança e devolve como deixar de ouvir', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a')] });
    const vistas: string[] = [];
    const parar = m.servico.aoMudar((v) => vistas.push(v.projetos.map((p) => p.estado).join()));
    await m.servico.iniciar();
    expect(vistas).toEqual(['verificando', 'disponivel']);
    parar();
    await m.servico.renomear('a', 'Outro');
    expect(vistas).toHaveLength(2);
  });
});

describe('tentar de novo e indisponível na hora', () => {
  it('"Tentar de novo" com a pasta de volta passa a disponível', async () => {
    const sonda = new SondaFalsa();
    sonda.umaVez('C:\\a', indisponivel('NAO_ENCONTRADO'));
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a')] });
    await m.servico.iniciar();
    expect(doProjeto(m, 'a')?.estado).toBe('indisponivel');
    expect(m.servico.raizDe('a', 'a-pasta')).toBeNull();
    expect(await m.servico.tentarDeNovo('a')).toEqual({ ok: true, valor: undefined });
    expect(doProjeto(m, 'a')).toMatchObject({ estado: 'disponivel', motivo: null });
    expect(m.servico.raizDe('a', 'a-pasta')).toBe('C:\\a');
  });

  it('raizDe devolve o caminho real com a caixa gravada em disco, não a chave', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('c:\\codigo\\loja', disponivel('c:\\codigo\\loja', 'c:\\codigo\\loja', 'C:\\Codigo\\Loja'));
    const m = montar({ sonda, projetos: [projeto('a', 'c:\\codigo\\loja')] });
    await m.servico.iniciar();
    expect(m.servico.raizDe('a', 'a-pasta')).toBe('C:\\Codigo\\Loja');
  });

  it('marcarIndisponivel passa na hora a indisponível com o motivo e descarta a verificação em andamento', async () => {
    const sonda = new SondaFalsa();
    const segurado = sonda.segurar('C:\\a');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a')] });
    const partida = m.servico.iniciar();
    expect(await m.servico.marcarIndisponivel('a', 'TEMPO_ESGOTADO')).toEqual({ ok: true, valor: undefined });
    expect(doProjeto(m, 'a')).toMatchObject({ estado: 'indisponivel', motivo: 'tempo esgotado' });
    segurado.soltar(disponivel('C:\\a'));
    await partida;
    expect(doProjeto(m, 'a')?.estado).toBe('indisponivel');
    expect(m.servico.raizDe('a', 'a-pasta')).toBeNull();
  });

  it('raizDe só responde à pasta do projeto', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a')] });
    await m.servico.iniciar();
    expect(m.servico.raizDe('a', 'outra-pasta')).toBeNull();
  });

  it('esperarVerificacao resolve quando a verificação em andamento termina, também a que "Tentar de novo" trocou no meio (D-138 (4))', async () => {
    const sonda = new SondaFalsa();
    const primeira = sonda.segurar('C:\\a');
    const segunda = sonda.segurar('C:\\a');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a')] });
    const partida = m.servico.iniciar();
    let terminou = false;
    const espera = m.servico.esperarVerificacao('a').then(() => (terminou = true));
    void m.servico.tentarDeNovo('a');
    primeira.soltar(disponivel('C:\\a'));
    await new Promise((r) => setImmediate(r));
    expect(terminou).toBe(false);
    segunda.soltar(indisponivel('ACESSO_NEGADO'));
    await espera;
    await partida;
    expect(doProjeto(m, 'a')).toMatchObject({ estado: 'indisponivel', motivo: 'acesso negado' });
  });

  it('esperarVerificacao do ativo gravado indisponível segurado como verificando (D-137) espera a escolha da partida e sai com o motivo real (D-138 (4))', async () => {
    const sonda = new SondaFalsa();
    sonda.sempre('C:\\a', indisponivel('NAO_ENCONTRADO'));
    const outro = sonda.segurar('C:\\b');
    const m = montar({ sonda, projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')], ativo: 'a' });
    const partida = m.servico.iniciar();
    await new Promise((r) => setImmediate(r));
    expect(doProjeto(m, 'a')).toMatchObject({ estado: 'verificando', motivo: null });
    let terminou = false;
    const espera = m.servico.esperarVerificacao('a').then(() => (terminou = true));
    await new Promise((r) => setImmediate(r));
    expect(terminou).toBe(false);
    outro.soltar(indisponivel('ACESSO_NEGADO'));
    await espera;
    expect(doProjeto(m, 'a')).toMatchObject({ estado: 'indisponivel', motivo: 'arquivo não encontrado' });
    await partida;
  });

  it('esperarVerificacao resolve na hora sem verificação em andamento e para projeto desconhecido', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a')] });
    await m.servico.iniciar();
    await expect(m.servico.esperarVerificacao('a')).resolves.toBeUndefined();
    await expect(m.servico.esperarVerificacao('nenhum')).resolves.toBeUndefined();
  });
});

describe('nome, cor e interface (R-07.3, D-108)', () => {
  it('renomear com só espaços devolve ENTRADA_INVALIDA e o nome anterior continua', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a', { nomeExibicao: 'Alfa' })] });
    await m.servico.iniciar();
    const r = await m.servico.renomear('a', '   ');
    expect(r.ok ? 'ok' : r.erro.codigo).toBe('ENTRADA_INVALIDA');
    expect(doProjeto(m, 'a')?.nome).toBe('Alfa');
  });

  it('renomear guarda o nome limpo; nome com 41 caracteres é recusado', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a')] });
    await m.servico.iniciar();
    await m.servico.renomear('a', '  Loja  ');
    expect(doProjeto(m, 'a')?.nome).toBe('Loja');
    const r = await m.servico.renomear('a', 'x'.repeat(41));
    expect(r.ok ? 'ok' : r.erro.codigo).toBe('ENTRADA_INVALIDA');
  });

  it('mudarCor aceita a cor de outro projeto e recusa cor que não é da paleta', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a', { cor: 'c1' }), projeto('b', 'C:\\b', { cor: 'c2' })] });
    await m.servico.iniciar();
    await m.servico.mudarCor('b', 'c1');
    expect(m.servico.visao().projetos.map((p) => p.cor)).toEqual(['c1', 'c1']);
    const r = await m.servico.mudarCor('b', 'roxo' as CorDeProjeto);
    expect(r.ok ? 'ok' : r.erro.codigo).toBe('ENTRADA_INVALIDA');
  });

  it('guardarInterface grava sem avisar os ouvintes (D-108) e aparece na visão', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a')] });
    await m.servico.iniciar();
    const ouvinte = vi.fn();
    m.servico.aoMudar(ouvinte);
    expect(await m.servico.guardarInterface('a', { visao: 'dividir', divisoria: 0.3 })).toEqual({ ok: true, valor: undefined });
    expect(ouvinte).not.toHaveBeenCalled();
    expect(doProjeto(m, 'a')?.interface).toEqual({ visao: 'dividir', arvore: INTERFACE_PADRAO.arvore, divisoria: 0.3, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null });
    expect(ultimoGravado(m).projetos[0]?.interface.visao).toBe('dividir');
  });

  it('guardarInterface com valor fora do esquema devolve ENTRADA_INVALIDA', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a')] });
    await m.servico.iniciar();
    const r = await m.servico.guardarInterface('a', { divisoria: 2 });
    expect(r.ok ? 'ok' : r.erro.codigo).toBe('ENTRADA_INVALIDA');
  });

  it('ativar troca o ativo', async () => {
    const m = montar({ projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b')], ativo: 'a' });
    await m.servico.iniciar();
    await m.servico.ativar('b');
    expect(m.servico.visao().ativoId).toBe('b');
    expect(ultimoGravado(m).projetoAtivoId).toBe('b');
  });
});

describe('somente em memória (CA-G.9)', () => {
  it('abrir, renomear, mudar cor e ativar mudam a visão e o armazém não recebe alterar', async () => {
    const m = montar({ somenteMemoria: true, projetos: [projeto('a', 'C:\\a')] });
    await m.servico.iniciar();
    const r = await m.servico.abrirCaminho('C:\\b');
    const id = r.ok && r.valor ? r.valor.projetoId : '';
    await m.servico.renomear(id, 'Bê');
    await m.servico.mudarCor(id, 'c8');
    await m.servico.ativar('a');
    await m.servico.guardarInterface('a', { visao: 'terminal' });
    await m.servico.fechar('a');
    expect(m.servico.visao()).toMatchObject({ ativoId: id, projetos: [{ id, nome: 'Bê', cor: 'c8' }] });
    expect(m.alterar).not.toHaveBeenCalled();
  });
});

describe('visão publicada à interface (tarefa 8)', () => {
  it('a interface de cada projeto sai só com os campos conhecidos: o que o disco preservou a mais não atravessa o canal', async () => {
    const gravado = projeto('loja', 'C:\\codigo\\loja');
    const comExtra = { ...gravado, interface: { ...gravado.interface, futuro: 1, arvore: { ...gravado.interface.arvore, outra: true } } } as unknown as ProjetoGravado;
    const m = montar({ projetos: [comExtra] });
    await m.servico.iniciar();
    expect(doProjeto(m, 'loja')?.interface).toEqual({ visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null });
  });
});

describe('visão dos workspaces (F-17)', () => {
  it('cada projeto aberto sai no seu workspace; o sem workspace vai ao primeiro aberto; indicadores sem contar o ativo', () => {
    const w2 = { ...W1, id: 'w2', nome: 'Casa', cor: 'c3' as const, tema: 'free' as const, pastaRaiz: 'C:\\casa' };
    const m = montar({
      projetos: [projeto('a', 'C:\\a'), projeto('b', 'C:\\b', { workspaceId: 'w2' }), projeto('c', 'C:\\c', { workspaceId: null }), projeto('d', 'C:\\d', { aberto: false })],
      workspaces: [W1, w2, { ...W1, id: 'w3', aberto: false }],
    });
    const visao = m.servico.visao();
    expect(visao.projetos.map((p) => [p.id, p.workspaceId])).toEqual([
      ['a', 'w1'],
      ['b', 'w2'],
      ['c', 'w1'],
    ]);
    expect(visao.workspaces).toEqual([
      { id: 'w1', nome: 'W1', icone: 'pasta', cor: 'c1', tema: 'padrao', perfil: null, pastaRaiz: null, projetoIds: ['a', 'c'], indicadores: { execucao: 0, indisponivel: 0, verificando: 1, alerta: 0 } },
      { id: 'w2', nome: 'Casa', icone: 'pasta', cor: 'c3', tema: 'free', perfil: null, pastaRaiz: 'C:\\casa', projetoIds: ['b'], indicadores: { execucao: 0, indisponivel: 0, verificando: 1, alerta: 0 } },
    ]);
    expect(visao.workspaceAtivoId).toBe('w1');
  });

  it('sem workspace aberto, os projetos abertos saem num "Geral" sintético com o tema do ativo, que não é gravado', () => {
    const m = montar({
      projetos: [projeto('a', 'C:\\a', { workspaceId: null, interface: { ...INTERFACE_PADRAO, arvore: { ...INTERFACE_PADRAO.arvore }, tema: 'pessoal' } }), projeto('b', 'C:\\b', { workspaceId: 'w9' })],
      workspaces: [{ ...W1, id: 'geral', aberto: false }],
    });
    const visao = m.servico.visao();
    expect(visao.workspaces).toEqual([
      { id: 'geral-2', nome: 'Geral', icone: 'pasta', cor: 'c1', tema: 'pessoal', perfil: null, pastaRaiz: null, projetoIds: ['a', 'b'], indicadores: { execucao: 0, indisponivel: 0, verificando: 1, alerta: 0 } },
    ]);
    expect(visao.workspaceAtivoId).toBe('geral-2');
    expect(m.alterar).not.toHaveBeenCalled();
    // Sem projeto aberto nenhum, nenhum workspace.
    expect(montar({ projetos: [projeto('x', 'C:\\x', { aberto: false })], workspaces: [] }).servico.visao()).toMatchObject({ workspaces: [], workspaceAtivoId: null });
  });
});
