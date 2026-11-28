import { describe, expect, it, vi } from 'vitest';
import { falha, motivoDe, ok, type Resultado } from '../../compartilhado/erros';
import type { VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import { pastaIndisponivel } from '../../compartilhado/textos';
import { ListaDeAvisos } from '../projetos/avisos';
import type { ClassificacaoDePasta } from '../workspaces/classificar-pasta';
import { EscolhasDePasta } from '../workspaces/escolhas-de-pasta';
import { instalarIpcDeProjetos, type DependenciasDosCanaisDeProjetos, type ServicoParaCanais } from './projetos';
import { criarRegistro, type AlvoDeEvento, type EventoDoIpc } from './registrar';

vi.mock('../log/log', () => ({ registrar: vi.fn(), registrarErro: vi.fn() }));

// Canais de projetos e avisos com serviço e sistema falsos: nada aqui toca o disco.

const RAIZ = 'C:\\proj\\loja';
const REDE = '\\\\servidor\\pasta\\loja';

function visaoCom(estado: 'disponivel' | 'indisponivel' = 'disponivel'): VisaoDosProjetos {
  return {
    ativoId: 'p1',
    workspaces: [],
    workspaceAtivoId: null,
    projetos: [
      {
        id: 'p1',
        pastaId: 'f1',
        nome: 'Loja',
        cor: 'c1',
        caminho: RAIZ,
        estado,
        motivo: estado === 'indisponivel' ? motivoDe('NAO_ENCONTRADO') : null,
        interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null },
        workspaceId: 'w1',
      },
    ],
  };
}

/** Serviço falso: um projeto aberto, `p1`, com a pasta `f1`; anota cada chamada. */
function servicoFalso(opcoes: { raiz?: string | null; visao?: VisaoDosProjetos; classificacao?: ClassificacaoDePasta } = {}) {
  const chamadas: Array<[string, ...unknown[]]> = [];
  const ouvintes = new Set<(visao: VisaoDosProjetos) => void>();
  const raiz = opcoes.raiz === undefined ? RAIZ : opcoes.raiz;
  const conhecido = (id: string) => id === 'p1';
  const acao = (nome: string) => (id: string, ...resto: unknown[]) => {
    chamadas.push([nome, id, ...resto]);
    return Promise.resolve(conhecido(id) ? ok(undefined) : falha('NAO_ENCONTRADO'));
  };
  const servico: ServicoParaCanais = {
    visao: () => opcoes.visao ?? visaoCom(),
    aoMudar: (fn) => {
      ouvintes.add(fn);
      return () => ouvintes.delete(fn);
    },
    classificar: (caminho) => {
      chamadas.push(['classificar', caminho]);
      return Promise.resolve(opcoes.classificacao ?? { tipo: 'projeto' });
    },
    adicionarProjeto: (caminho, workspaceId) => {
      chamadas.push(['adicionarProjeto', caminho, workspaceId]);
      return Promise.resolve(ok({ projetoId: 'p2' }));
    },
    ativar: acao('ativar'),
    fechar: acao('fechar'),
    removerDaLista: acao('removerDaLista'),
    tentarDeNovo: acao('tentarDeNovo'),
    localizar: acao('localizar') as ServicoParaCanais['localizar'],
    renomear: acao('renomear') as ServicoParaCanais['renomear'],
    mudarCor: acao('mudarCor') as ServicoParaCanais['mudarCor'],
    guardarInterface: acao('guardarInterface') as ServicoParaCanais['guardarInterface'],
    marcarIndisponivel: acao('marcarIndisponivel') as ServicoParaCanais['marcarIndisponivel'],
    esperarVerificacao: () => Promise.resolve(),
    raizDe: (projetoId, pastaId) => {
      chamadas.push(['raizDe', projetoId, pastaId]);
      return projetoId === 'p1' && pastaId === 'f1' ? raiz : null;
    },
  };
  return { servico, chamadas, emitir: (visao: VisaoDosProjetos) => ouvintes.forEach((fn) => fn(visao)) };
}

function sistemaFalso(opcoes: { pasta?: string | null; explorer?: Resultado<void>; segurar?: boolean } = {}) {
  const chamadas: Array<[string, ...unknown[]]> = [];
  let soltar: ((caminho: string | null) => void) | undefined;
  return {
    chamadas,
    soltar: (caminho: string | null) => soltar?.(caminho),
    sistema: {
      escolherPasta: () => {
        chamadas.push(['escolherPasta']);
        if (opcoes.segurar) return new Promise<string | null>((resolver) => (soltar = resolver));
        return Promise.resolve(opcoes.pasta === undefined ? null : opcoes.pasta);
      },
      mostrarNoExplorer: (caminho: string) => {
        chamadas.push(['mostrarNoExplorer', caminho]);
        return Promise.resolve(opcoes.explorer ?? ok(undefined));
      },
    },
  };
}

function montar(partes: Partial<DependenciasDosCanaisDeProjetos> & { servico?: ServicoParaCanais } = {}) {
  const ouvintes = new Map<string, (evento: EventoDoIpc, entrada: unknown) => unknown>();
  const enviados: Array<{ canal: string; dados: unknown }> = [];
  const alvo: AlvoDeEvento = { send: (canal, dados) => void enviados.push({ canal, dados }), postMessage: () => undefined };
  const registro = criarRegistro({
    ipc: { handle: (nome, ouvinte) => void ouvintes.set(nome, ouvinte) },
    remetenteValido: () => true,
    registrarLog: () => undefined,
    alvosDeEvento: () => [alvo],
  });
  const falso = servicoFalso();
  const sistema = sistemaFalso();
  const avisos = new ListaDeAvisos();
  const deps: DependenciasDosCanaisDeProjetos = {
    servico: falso.servico,
    sistema: sistema.sistema,
    avisos,
    administrador: () => Promise.resolve(false),
    ...partes,
  };
  instalarIpcDeProjetos(registro, deps);
  const chamar = (nome: string, entrada: unknown): Promise<Resultado<unknown>> => {
    const ouvinte = ouvintes.get(nome);
    if (!ouvinte) throw new Error(`canal ${nome} não registrado`);
    return Promise.resolve(ouvinte({ sender: alvo, senderFrame: { url: 'app://bundle/index.html', parent: null } }, entrada)) as Promise<Resultado<unknown>>;
  };
  return { chamar, enviados, avisos, falso, sistema, registro };
}

describe('projetos.listar e projetos.mudou', () => {
  it('listar devolve a visão do serviço; cada mudança do serviço sai como projetos.mudou', async () => {
    const falso = servicoFalso();
    const { chamar, enviados } = montar({ servico: falso.servico });
    expect(await chamar('projetos.listar', {})).toEqual({ ok: true, valor: visaoCom() });
    falso.emitir(visaoCom('indisponivel'));
    expect(enviados).toEqual([{ canal: 'projetos.mudou', dados: visaoCom('indisponivel') }]);
  });

  it('aoMudarProjetos (barra de título) recebe cada visão nova', () => {
    const falso = servicoFalso();
    const recebidas: VisaoDosProjetos[] = [];
    montar({ servico: falso.servico, aoMudarProjetos: (visao) => recebidas.push(visao) });
    falso.emitir(visaoCom());
    expect(recebidas).toEqual([visaoCom()]);
  });
});

describe('pastas.abrir e projetos.adicionarA (R-17.7)', () => {
  /** Abre pela `pastas.abrir` e adiciona pela `projetos.adicionarA`, com o id da escolha que voltou. */
  const escolhas = () => new EscolhasDePasta((() => { let n = 0; return () => `e${++n}`; })());

  it('seletor cancelado devolve null e não chama o serviço', async () => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, sistema: sistemaFalso({ pasta: null }).sistema });
    expect(await chamar('pastas.abrir', {})).toEqual({ ok: true, valor: null });
    expect(falso.chamadas.filter(([nome]) => nome === 'classificar' || nome === 'adicionarProjeto')).toEqual([]);
  });

  it('a pasta escolhida é classificada no principal; volta só o tipo e o id da escolha, e adicionarA usa o caminho guardado', async () => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, sistema: sistemaFalso({ pasta: 'C:\\outra' }).sistema, escolhas: escolhas() });
    expect(await chamar('pastas.abrir', {})).toEqual({ ok: true, valor: { tipo: 'projeto', escolhaId: 'e1', nome: 'outra' } });
    expect(falso.chamadas).toContainEqual(['classificar', 'C:\\outra']);
    expect(await chamar('projetos.adicionarA', { escolhaId: 'e1', workspaceId: 'w1' })).toEqual({ ok: true, valor: { projetoId: 'p2' } });
    expect(falso.chamadas).toContainEqual(['adicionarProjeto', 'C:\\outra', 'w1']);
    // Uso único: a mesma escolha de novo é recurso desconhecido.
    expect(await chamar('projetos.adicionarA', { escolhaId: 'e1', workspaceId: null })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('procura e raiz de workspace aberto devolvem o tipo com a escolha; recusa devolve o motivo e não guarda nada; ilegível devolve null', async () => {
    const casos: Array<[ClassificacaoDePasta, unknown]> = [
      [{ tipo: 'procura' }, { tipo: 'procura', escolhaId: 'e1' }],
      [{ tipo: 'raiz-aberta', workspaceId: 'w1' }, { tipo: 'raiz-aberta', escolhaId: 'e1', workspaceId: 'w1' }],
      [{ tipo: 'recusa', motivo: 'é a raiz de um disco', exibicao: 'C:\\' }, { tipo: 'recusa', motivo: 'é a raiz de um disco' }],
      [{ tipo: 'ilegivel', codigo: 'NAO_ENCONTRADO', exibicao: 'C:\\x' }, null],
    ];
    for (const [classificacao, esperado] of casos) {
      const falso = servicoFalso({ classificacao });
      const { chamar } = montar({ servico: falso.servico, sistema: sistemaFalso({ pasta: 'C:\\x' }).sistema, escolhas: escolhas() });
      expect(await chamar('pastas.abrir', {})).toEqual({ ok: true, valor: esperado });
    }
  });

  it('entrada com caminho é recusada pelo esquema, nos dois canais', async () => {
    const { chamar, sistema } = montar();
    expect(await chamar('pastas.abrir', { caminho: 'C:\\x' })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await chamar('projetos.adicionarA', { escolhaId: 'e1', workspaceId: null, caminho: 'C:\\x' })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(sistema.chamadas).toEqual([]);
  });

  it('com um seletor aberto, outro pedido (abrir ou localizar) devolve null sem abrir outro seletor', async () => {
    const sistema = sistemaFalso({ segurar: true });
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, sistema: sistema.sistema, escolhas: escolhas() });
    const primeiro = chamar('pastas.abrir', {});
    expect(await chamar('pastas.abrir', {})).toEqual({ ok: true, valor: null });
    expect(await chamar('projetos.localizarPasta', { projetoId: 'p1' })).toEqual({ ok: true, valor: null });
    sistema.soltar('C:\\outra');
    expect(await primeiro).toEqual({ ok: true, valor: { tipo: 'projeto', escolhaId: 'e1', nome: 'outra' } });
    expect(sistema.chamadas.filter(([nome]) => nome === 'escolherPasta')).toHaveLength(1);
    expect(falso.chamadas.filter(([nome]) => nome === 'localizar')).toEqual([]);
    // Fechado o seletor, o próximo pedido abre outro.
    void chamar('pastas.abrir', {});
    await vi.waitFor(() => expect(sistema.chamadas.filter(([nome]) => nome === 'escolherPasta')).toHaveLength(2));
    sistema.soltar(null);
  });
});

describe('workspaces.criar, workspaces.definirPerfil e workspaces.fechar', () => {
  it('chegam ao serviço com os ids; sem itens, criar recebe null; sem o serviço, recurso desconhecido', async () => {
    const pedidos: unknown[][] = [];
    const workspaces = {
      ativarWorkspace: () => Promise.resolve(ok(undefined)),
      configurarWorkspace: () => Promise.resolve(ok(undefined)),
      moverProjeto: () => Promise.resolve(ok(undefined)),
      criarWorkspace: (dados: unknown, itens: unknown) => (pedidos.push(['criar', dados, itens]), Promise.resolve(ok({ workspaceId: 'w9', pulados: 1 }))),
      definirPerfil: (id: string, perfil: string | null) => (pedidos.push(['perfil', id, perfil]), Promise.resolve(ok(undefined))),
      fecharWorkspace: (id: string) => (pedidos.push(['fechar', id]), Promise.resolve(ok(undefined))),
    } as unknown as NonNullable<DependenciasDosCanaisDeProjetos['workspaces']>;
    const { chamar } = montar({ workspaces });
    expect(await chamar('workspaces.criar', { nome: 'Loja', itens: { resultadoId: 'r1', indices: [0, 2] } })).toEqual({ ok: true, valor: { workspaceId: 'w9', pulados: 1 } });
    expect(await chamar('workspaces.criar', { nome: 'Vazio', tema: 'free' })).toEqual({ ok: true, valor: { workspaceId: 'w9', pulados: 1 } });
    expect(await chamar('workspaces.definirPerfil', { workspaceId: 'w1', perfil: null })).toEqual({ ok: true, valor: null });
    expect(await chamar('workspaces.fechar', { workspaceId: 'w1' })).toEqual({ ok: true, valor: null });
    expect(pedidos).toEqual([
      ['criar', { nome: 'Loja' }, { resultadoId: 'r1', indices: [0, 2] }],
      ['criar', { nome: 'Vazio', tema: 'free' }, null],
      ['perfil', 'w1', null],
      ['fechar', 'w1'],
    ]);
    expect(await chamar('workspaces.criar', { nome: 'x', itens: { resultadoId: 'r1', indices: [0], caminhos: ['C:\\x'] } })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    const sem = montar();
    expect(await sem.chamar('workspaces.fechar', { workspaceId: 'w1' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('R-17.7/R-17.20: criar com a escolha da pasta leva o caminho guardado ao serviço numa operação só; a escolha só é gasta no sucesso', async () => {
    const pedidos: unknown[][] = [];
    let resposta: unknown = ok({ workspaceId: 'w9', pulados: 0 });
    const workspaces = {
      criarWorkspace: (dados: unknown, itens: unknown) => (pedidos.push([dados, itens]), Promise.resolve(resposta)),
    } as unknown as NonNullable<DependenciasDosCanaisDeProjetos['workspaces']>;
    const falso = servicoFalso();
    const { chamar } = montar({ workspaces, servico: falso.servico, sistema: sistemaFalso({ pasta: 'C:\\outra' }).sistema, escolhas: new EscolhasDePasta(() => 'e1') });
    expect(await chamar('pastas.abrir', {})).toMatchObject({ ok: true, valor: { tipo: 'projeto', escolhaId: 'e1' } });
    resposta = { ok: false, erro: { codigo: 'NAO_ENCONTRADO', mensagem: 'x' } };
    expect(await chamar('workspaces.criar', { nome: 'outra', itens: { escolhaId: 'e1' } })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    resposta = ok({ workspaceId: 'w9', pulados: 0 });
    expect(await chamar('workspaces.criar', { nome: 'outra', itens: { escolhaId: 'e1' } })).toEqual({ ok: true, valor: { workspaceId: 'w9', pulados: 0 } });
    expect(pedidos).toEqual([
      [{ nome: 'outra' }, { pasta: 'C:\\outra' }],
      [{ nome: 'outra' }, { pasta: 'C:\\outra' }],
    ]);
    // Gasta: de novo é recurso desconhecido, sem chegar ao serviço. Caminho no lugar da escolha é recusado pelo esquema.
    expect(await chamar('workspaces.criar', { nome: 'outra', itens: { escolhaId: 'e1' } })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(await chamar('workspaces.criar', { nome: 'outra', itens: { pasta: 'C:\\outra' } })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(pedidos).toHaveLength(2);
  });
});

describe('ações sobre um projeto', () => {
  it.each(['ativar', 'fechar', 'removerDaLista', 'tentarDeNovo'])('projetos.%s chama o serviço e devolve null; projeto desconhecido é NAO_ENCONTRADO', async (acao) => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico });
    expect(await chamar(`projetos.${acao}`, { projetoId: 'p1' })).toEqual({ ok: true, valor: null });
    expect(falso.chamadas).toContainEqual([acao, 'p1']);
    expect(await chamar(`projetos.${acao}`, { projetoId: 'outro' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('projetos.renomear: até 400 caracteres chega ao serviço; 401 é recusado pelo esquema', async () => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico });
    expect(await chamar('projetos.renomear', { projetoId: 'p1', nome: 'a'.repeat(400) })).toEqual({ ok: true, valor: null });
    expect(await chamar('projetos.renomear', { projetoId: 'p1', nome: 'a'.repeat(401) })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(falso.chamadas.filter(([nome]) => nome === 'renomear')).toHaveLength(1);
  });

  it('projetos.mudarCor só aceita cor da paleta', async () => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico });
    expect(await chamar('projetos.mudarCor', { projetoId: 'p1', cor: 'c3' })).toEqual({ ok: true, valor: null });
    expect(await chamar('projetos.mudarCor', { projetoId: 'p1', cor: '#ff0000' })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(falso.chamadas).toEqual([['mudarCor', 'p1', 'c3']]);
  });

  it('projetos.guardarInterface manda só o parcial ao serviço e não emite projetos.mudou', async () => {
    const falso = servicoFalso();
    const { chamar, enviados } = montar({ servico: falso.servico });
    expect(await chamar('projetos.guardarInterface', { projetoId: 'p1', visao: 'terminal', divisoria: 0.3 })).toEqual({ ok: true, valor: null });
    expect(falso.chamadas).toEqual([['guardarInterface', 'p1', { visao: 'terminal', divisoria: 0.3 }]]);
    expect(enviados).toEqual([]);
    expect(await chamar('projetos.guardarInterface', { projetoId: 'p1', divisoria: 2 })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await chamar('projetos.guardarInterface', { projetoId: 'p1', arvore: { editor: true, outra: true } })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
  });

  it('projetos.localizarPasta: projeto desconhecido não abre seletor; cancelar não muda nada; pasta escolhida vai a localizar', async () => {
    const cancelado = sistemaFalso({ pasta: null });
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, sistema: cancelado.sistema });
    expect(await chamar('projetos.localizarPasta', { projetoId: 'outro' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(cancelado.chamadas).toEqual([]);
    expect(await chamar('projetos.localizarPasta', { projetoId: 'p1' })).toEqual({ ok: true, valor: null });
    expect(falso.chamadas.filter(([nome]) => nome === 'localizar')).toEqual([]);

    const escolhida = sistemaFalso({ pasta: 'D:\\nova' });
    const outro = servicoFalso();
    const segundo = montar({ servico: outro.servico, sistema: escolhida.sistema });
    expect(await segundo.chamar('projetos.localizarPasta', { projetoId: 'p1' })).toEqual({ ok: true, valor: null });
    expect(outro.chamadas).toContainEqual(['localizar', 'p1', 'D:\\nova']);
  });
});

describe('projetos.mostrarNoExplorer (R-07.4)', () => {
  it('pasta local disponível: o Explorer recebe a raiz real do serviço', async () => {
    const sistema = sistemaFalso();
    const { chamar } = montar({ sistema: sistema.sistema });
    expect(await chamar('projetos.mostrarNoExplorer', { projetoId: 'p1' })).toEqual({ ok: true, valor: null });
    expect(sistema.chamadas).toEqual([['mostrarNoExplorer', RAIZ]]);
  });

  it('pasta de rede: aviso de pasta indisponível, sem Explorer e sem mudar o estado do projeto', async () => {
    const sistema = sistemaFalso();
    const rede = servicoFalso({ raiz: REDE, visao: { ...visaoCom(), projetos: [{ ...visaoCom().projetos[0]!, caminho: REDE }] } });
    const { chamar, avisos } = montar({ servico: rede.servico, sistema: sistema.sistema });
    expect(await chamar('projetos.mostrarNoExplorer', { projetoId: 'p1' })).toEqual({ ok: true, valor: null });
    expect(sistema.chamadas).toEqual([]);
    expect(avisos.listar()).toMatchObject([{ nivel: 'erro', texto: pastaIndisponivel(REDE, motivoDe('UNIDADE_INDISPONIVEL')) }]);
    expect(rede.chamadas.filter(([nome]) => nome === 'marcarIndisponivel')).toEqual([]);
  });

  it.each(['NAO_ENCONTRADO', 'TEMPO_ESGOTADO'] as const)('o Explorer devolve %s: o projeto é marcado indisponível', async (codigo) => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, sistema: sistemaFalso({ explorer: falha(codigo) }).sistema });
    expect(await chamar('projetos.mostrarNoExplorer', { projetoId: 'p1' })).toMatchObject({ ok: false, erro: { codigo } });
    expect(falso.chamadas).toContainEqual(['marcarIndisponivel', 'p1', codigo]);
  });

  // Plano 03, tarefa 13 (R-07.4, CA-07.4, D-134): a pasta que deixou de ser pasta mostra a mensagem de pasta indisponível,
  // também quando o projeto não é o ativo (a área do indisponível só aparece no ativo).
  it.each(['NAO_ENCONTRADO', 'TEMPO_ESGOTADO', 'ACESSO_NEGADO', 'INESPERADO'] as const)('o Explorer devolve %s: aviso de pasta indisponível com o motivo', async (codigo) => {
    const { chamar, avisos } = montar({ sistema: sistemaFalso({ explorer: falha(codigo) }).sistema });
    await chamar('projetos.mostrarNoExplorer', { projetoId: 'p1' });
    expect(avisos.listar()).toMatchObject([{ nivel: 'erro', texto: pastaIndisponivel(RAIZ, motivoDe(codigo)) }]);
  });

  it('o Explorer abre: nenhum aviso', async () => {
    const { chamar, avisos } = montar();
    await chamar('projetos.mostrarNoExplorer', { projetoId: 'p1' });
    expect(avisos.listar()).toEqual([]);
  });

  it('projeto indisponível: aviso de pasta indisponível com o motivo dele, sem Explorer', async () => {
    const sistema = sistemaFalso();
    const falso = servicoFalso({ raiz: null, visao: visaoCom('indisponivel') });
    const { chamar, avisos } = montar({ servico: falso.servico, sistema: sistema.sistema });
    expect(await chamar('projetos.mostrarNoExplorer', { projetoId: 'p1' })).toEqual({ ok: true, valor: null });
    expect(sistema.chamadas).toEqual([]);
    expect(avisos.listar()).toMatchObject([{ nivel: 'erro', texto: pastaIndisponivel(RAIZ, motivoDe('NAO_ENCONTRADO')) }]);
  });

  it('projeto desconhecido: NAO_ENCONTRADO', async () => {
    const { chamar } = montar();
    expect(await chamar('projetos.mostrarNoExplorer', { projetoId: 'outro' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  // D-138 (4): projeto ainda verificando espera a verificação (a sonda limita a 2 s) e então abre ou mostra o motivo real.
  describe('projeto ainda verificando', () => {
    function verificando(fim: { estado: 'disponivel' } | { estado: 'fechado' } | { estado: 'indisponivel'; codigo: 'TEMPO_ESGOTADO' | 'ACESSO_NEGADO' }) {
      const base = servicoFalso();
      let soltar: () => void = () => undefined;
      let terminou = false;
      const inicial = visaoCom();
      const servico: ServicoParaCanais = {
        ...base.servico,
        visao: () => {
          const p = inicial.projetos[0]!;
          if (!terminou) return { ...inicial, projetos: [{ ...p, estado: 'verificando', motivo: null }] };
          if (fim.estado === 'fechado') return { ...inicial, projetos: [], ativoId: null };
          return fim.estado === 'disponivel' ? inicial : { ...inicial, projetos: [{ ...p, estado: 'indisponivel', motivo: motivoDe(fim.codigo) }] };
        },
        raizDe: (projetoId, pastaId) => (terminou && fim.estado === 'disponivel' ? base.servico.raizDe(projetoId, pastaId) : null),
        esperarVerificacao: (projetoId) => {
          base.chamadas.push(['esperarVerificacao', projetoId]);
          return new Promise<void>((resolver) => {
            soltar = () => {
              terminou = true;
              resolver();
            };
          });
        },
      };
      return { servico, soltar: () => soltar() };
    }

    it('a verificação termina disponível: o Explorer abre só depois dela, sem aviso', async () => {
      const sistema = sistemaFalso();
      const falso = verificando({ estado: 'disponivel' });
      const { chamar, avisos } = montar({ servico: falso.servico, sistema: sistema.sistema });
      const pedido = chamar('projetos.mostrarNoExplorer', { projetoId: 'p1' });
      await new Promise((r) => setImmediate(r));
      expect(sistema.chamadas).toEqual([]);
      expect(avisos.listar()).toEqual([]);
      falso.soltar();
      expect(await pedido).toEqual({ ok: true, valor: null });
      expect(sistema.chamadas).toEqual([['mostrarNoExplorer', RAIZ]]);
      expect(avisos.listar()).toEqual([]);
    });

    it('o projeto é fechado durante a espera: NAO_ENCONTRADO, sem Explorer nem aviso', async () => {
      const sistema = sistemaFalso();
      const falso = verificando({ estado: 'fechado' });
      const { chamar, avisos } = montar({ servico: falso.servico, sistema: sistema.sistema });
      const pedido = chamar('projetos.mostrarNoExplorer', { projetoId: 'p1' });
      await new Promise((r) => setImmediate(r));
      falso.soltar();
      expect(await pedido).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
      expect(sistema.chamadas).toEqual([]);
      expect(avisos.listar()).toEqual([]);
    });

    it.each(['TEMPO_ESGOTADO', 'ACESSO_NEGADO'] as const)('a verificação termina indisponível (%s): aviso com o motivo real, sem Explorer', async (codigo) => {
      const sistema = sistemaFalso();
      const falso = verificando({ estado: 'indisponivel', codigo });
      const { chamar, avisos } = montar({ servico: falso.servico, sistema: sistema.sistema });
      const pedido = chamar('projetos.mostrarNoExplorer', { projetoId: 'p1' });
      await new Promise((r) => setImmediate(r));
      falso.soltar();
      expect(await pedido).toEqual({ ok: true, valor: null });
      expect(sistema.chamadas).toEqual([]);
      expect(avisos.listar()).toMatchObject([{ nivel: 'erro', texto: pastaIndisponivel(RAIZ, motivoDe(codigo)) }]);
    });
  });
});

describe('avisos e app.estado', () => {
  it('avisos.listar devolve os ativos (inclusive os de antes de a interface carregar); avisos.novo leva cada um', async () => {
    const avisos = new ListaDeAvisos();
    const antes = avisos.acrescentar({ nivel: 'erro', texto: 'da partida' });
    const { chamar, enviados } = montar({ avisos });
    const depois = avisos.acrescentar({ nivel: 'aviso', texto: 'depois' });
    expect(await chamar('avisos.listar', {})).toEqual({ ok: true, valor: [antes, depois] });
    expect(enviados).toEqual([{ canal: 'avisos.novo', dados: depois }]);
  });

  it('avisos.dispensar tira o aviso; id que não está na lista também responde null', async () => {
    const avisos = new ListaDeAvisos();
    const a = avisos.acrescentar({ nivel: 'erro', texto: 'a' });
    const { chamar } = montar({ avisos });
    expect(await chamar('avisos.dispensar', { id: a.id })).toEqual({ ok: true, valor: null });
    expect(avisos.listar()).toEqual([]);
    expect(await chamar('avisos.dispensar', { id: 'nao-existe' })).toEqual({ ok: true, valor: null });
  });

  it('app.estado devolve a detecção de administrador', async () => {
    const { chamar } = montar({ administrador: () => Promise.resolve(true) });
    expect(await chamar('app.estado', {})).toEqual({ ok: true, valor: { administrador: true } });
  });

  it('o aviso que o serviço dá por `avisar` sai no avisos.novo', () => {
    const avisos = new ListaDeAvisos();
    const { enviados } = montar({ avisos });
    avisos.acrescentar({ nivel: 'erro', texto: 'recusada' });
    expect(enviados).toMatchObject([{ canal: 'avisos.novo', dados: { nivel: 'erro', texto: 'recusada' } }]);
  });
});

describe('pastas.procurar e pastas.cancelarProcura (R-17.8)', () => {
  const escolhas = () => new EscolhasDePasta((() => { let n = 0; return () => `e${++n}`; })());
  const feita = { resultadoId: 'r1', nome: 'k', itens: [{ nome: 'api', repositorio: 'dono/api', situacao: 'livre' as const }], foraDeAnalise: 2, pulados: 1, parouNoTeto: false };

  it('a interface que manda caminho em vez de resultadoId e índices é recusada', async () => {
    const procurar = vi.fn();
    const criarWorkspace = vi.fn();
    const { chamar } = montar({ procura: { procurar }, workspaces: { criarWorkspace } as unknown as NonNullable<DependenciasDosCanaisDeProjetos['workspaces']> });
    for (const entrada of [{ caminho: 'C:\\x' }, { escolhaId: 'e1', caminho: 'C:\\x' }, { escolhaId: 'e1', raiz: 'C:\\x' }]) {
      expect(await chamar('pastas.procurar', entrada)).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    }
    expect(await chamar('pastas.cancelarProcura', { caminho: 'C:\\x' })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    for (const itens of [{ resultadoId: 'r1', caminhos: ['C:\\x'] }, { resultadoId: 'r1', indices: [0], pastas: ['C:\\x'] }, { raiz: 'C:\\x', indices: [0] }, { resultadoId: 'r1', indices: ['C:\\x'] }]) {
      expect(await chamar('workspaces.criar', { nome: 'X', itens })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    }
    expect(procurar).not.toHaveBeenCalled();
    expect(criarWorkspace).not.toHaveBeenCalled();
  });

  it('procura a pasta da escolha (sem consumi-la), manda o andamento e devolve o resultado; escolha desconhecida é NAO_ENCONTRADO', async () => {
    const pedidos: string[] = [];
    const procura = {
      procurar: async (caminho: string, opcoes: { aoAvancar(n: number): void }) => {
        pedidos.push(caminho);
        opcoes.aoAvancar(7);
        return ok(feita);
      },
    };
    const { chamar, enviados } = montar({ procura, escolhas: escolhas(), sistema: sistemaFalso({ pasta: 'C:\\k' }).sistema, servico: servicoFalso({ classificacao: { tipo: 'procura' } }).servico });
    expect(await chamar('pastas.abrir', {})).toEqual({ ok: true, valor: { tipo: 'procura', escolhaId: 'e1' } });
    expect(await chamar('pastas.procurar', { escolhaId: 'e1' })).toEqual({ ok: true, valor: feita });
    expect(pedidos).toEqual(['C:\\k']);
    expect(enviados).toContainEqual({ canal: 'pastas.progresso', dados: { escolhaId: 'e1', pastas: 7 } });
    // A escolha continua valendo: procurar de novo e "Adicionar a" usam a mesma pasta.
    expect(await chamar('pastas.procurar', { escolhaId: 'e1' })).toEqual({ ok: true, valor: feita });
    expect(await chamar('pastas.procurar', { escolhaId: 'e9' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    // Sem a procura instalada: recurso desconhecido.
    const sem = montar({ escolhas: escolhas(), sistema: sistemaFalso({ pasta: 'C:\\k' }).sistema });
    await sem.chamar('pastas.abrir', {});
    expect(await sem.chamar('pastas.procurar', { escolhaId: 'e1' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('Cancelar para a procura em andamento, que devolve null; sem procura em andamento, Cancelar também devolve null', async () => {
    const procura = {
      procurar: (_caminho: string, opcoes: { sinal: AbortSignal }) =>
        new Promise<Resultado<typeof feita>>((_ok, rejeitar) => opcoes.sinal.addEventListener('abort', () => rejeitar(opcoes.sinal.reason))),
    };
    const { chamar } = montar({ procura, escolhas: escolhas(), sistema: sistemaFalso({ pasta: 'C:\\k' }).sistema });
    await chamar('pastas.abrir', {});
    const andamento = chamar('pastas.procurar', { escolhaId: 'e1' });
    expect(await chamar('pastas.cancelarProcura', { escolhaId: 'e1' })).toEqual({ ok: true, valor: null });
    expect(await andamento).toEqual({ ok: true, valor: null });
    expect(await chamar('pastas.cancelarProcura', { escolhaId: 'e1' })).toEqual({ ok: true, valor: null });
    expect(await chamar('pastas.cancelarProcura', { escolhaId: 'nenhuma' })).toEqual({ ok: true, valor: null });
  });
});

describe('perfis.listar (R-17.9, R-17.14)', () => {
  it('relê o perfis.conf e devolve só nome e owner de cada perfil válido, o caminho e se o arquivo existe; sem leitor, vazio', async () => {
    let releu = 0;
    const perfis = {
      reler: () => void (releu += 1),
      lista: () => [{ nome: 'trabalho', nomeDoAutor: 'Pessoa', email: 'segredo@exemplo.invalid', ghuser: 'login-secreto', ghdir: 'C:\\gh-secreto', owners: ['ACME'] }],
      caminho: () => 'C:\\u\\perfis.conf',
      existe: () => true,
    };
    const { chamar } = montar({ perfis });
    const resposta = await chamar('perfis.listar', {});
    expect(resposta).toEqual({ ok: true, valor: { caminho: 'C:\\u\\perfis.conf', existe: true, perfis: [{ nome: 'trabalho', owners: ['ACME'] }] } });
    expect(JSON.stringify(resposta)).not.toMatch(/segredo|login-secreto|gh-secreto|Pessoa/);
    expect(releu).toBe(1);
    expect(await chamar('perfis.listar', { caminho: 'C:\\x' })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await montar().chamar('perfis.listar', {})).toEqual({ ok: true, valor: { caminho: '', existe: false, perfis: [] } });
  });

  it('perfis.conf válido com mais perfis e owners que a resposta leva: corta na ordem do arquivo, nunca falha (M-3)', async () => {
    const perfis = {
      reler: () => undefined,
      lista: () => Array.from({ length: 300 }, (_, i) => ({ nome: `p${i}`, owners: Array.from({ length: 250 }, (_, j) => `o${j}`) })),
      caminho: () => 'C:\\u\\perfis.conf',
      existe: () => true,
    };
    const { chamar } = montar({ perfis } as unknown as Parameters<typeof montar>[0]);
    const resposta = await chamar('perfis.listar', {});
    expect(resposta.ok).toBe(true);
    const valor = (resposta as { valor: { perfis: Array<{ nome: string; owners: string[] }> } }).valor;
    expect(valor.perfis).toHaveLength(256);
    expect(valor.perfis[0]!.nome).toBe('p0');
    expect(valor.perfis[255]!.nome).toBe('p255');
    expect(valor.perfis.every((p) => p.owners.length === 200 && p.owners[0] === 'o0')).toBe(true);
  });
});
