import { describe, expect, it, vi } from 'vitest';
import { falha, motivoDe, ok, type Resultado } from '../../compartilhado/erros';
import { LIMITE_DA_ARVORE_MINIMA, type VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import { pastaIndisponivel } from '../../compartilhado/textos';
import type { EntradaDeListagem } from '../arquivos/operacoes';
import { ListaDeAvisos } from '../projetos/avisos';
import { instalarIpcDeProjetos, type DependenciasDosCanaisDeProjetos, type ServicoParaCanais } from './projetos';
import { criarRegistro, type AlvoDeEvento, type EventoDoIpc } from './registrar';

vi.mock('../log/log', () => ({ registrar: vi.fn(), registrarErro: vi.fn() }));

// Canais de projetos, árvore mínima e avisos com serviço, sistema e listagem falsos: nada aqui toca o disco. A listagem é
// a borda (`listarNoProjeto`), trocada por uma função que devolve entradas prontas ou nunca responde.

const RAIZ = 'C:\\proj\\loja';
const REDE = '\\\\servidor\\pasta\\loja';

function visaoCom(estado: 'disponivel' | 'indisponivel' = 'disponivel'): VisaoDosProjetos {
  return {
    ativoId: 'p1',
    projetos: [
      {
        id: 'p1',
        pastaId: 'f1',
        nome: 'Loja',
        cor: 'c1',
        caminho: RAIZ,
        estado,
        motivo: estado === 'indisponivel' ? motivoDe('NAO_ENCONTRADO') : null,
        interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null },
      },
    ],
  };
}

/** Serviço falso: um projeto aberto, `p1`, com a pasta `f1`; anota cada chamada. */
function servicoFalso(opcoes: { raiz?: string | null; visao?: VisaoDosProjetos } = {}) {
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
    abrirCaminho: (caminho) => {
      chamadas.push(['abrirCaminho', caminho]);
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

const entradas = (quantas: number): EntradaDeListagem[] => Array.from({ length: quantas }, (_, i) => ({ nome: `arquivo${i}`, tipo: 'arquivo' as const, link: 'nao' as const }));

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
  const listagens: Array<[string, string]> = [];
  const deps: DependenciasDosCanaisDeProjetos = {
    servico: falso.servico,
    sistema: sistema.sistema,
    avisos,
    administrador: () => Promise.resolve(false),
    listar: (raiz, relativo) => {
      listagens.push([raiz, relativo]);
      return Promise.resolve(ok(entradas(3)));
    },
    ...partes,
  };
  instalarIpcDeProjetos(registro, deps);
  const chamar = (nome: string, entrada: unknown): Promise<Resultado<unknown>> => {
    const ouvinte = ouvintes.get(nome);
    if (!ouvinte) throw new Error(`canal ${nome} não registrado`);
    return Promise.resolve(ouvinte({ sender: alvo, senderFrame: { url: 'app://bundle/index.html', parent: null } }, entrada)) as Promise<Resultado<unknown>>;
  };
  return { chamar, enviados, avisos, listagens, falso, sistema, registro };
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

describe('projetos.abrir', () => {
  it('seletor cancelado devolve null e não chama o serviço', async () => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, sistema: sistemaFalso({ pasta: null }).sistema });
    expect(await chamar('projetos.abrir', {})).toEqual({ ok: true, valor: null });
    expect(falso.chamadas.filter(([nome]) => nome === 'abrirCaminho')).toEqual([]);
  });

  it('a pasta escolhida vai ao serviço (o caminho nunca vem da interface) e o id volta', async () => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, sistema: sistemaFalso({ pasta: 'C:\\outra' }).sistema });
    expect(await chamar('projetos.abrir', {})).toEqual({ ok: true, valor: { projetoId: 'p2' } });
    expect(falso.chamadas).toContainEqual(['abrirCaminho', 'C:\\outra']);
  });

  it('pasta recusada pelo serviço (null com aviso) devolve null', async () => {
    const falso = servicoFalso();
    falso.servico.abrirCaminho = () => Promise.resolve(ok(null));
    const { chamar } = montar({ servico: falso.servico, sistema: sistemaFalso({ pasta: 'C:\\' }).sistema });
    expect(await chamar('projetos.abrir', {})).toEqual({ ok: true, valor: null });
  });

  it('entrada com caminho é recusada pelo esquema', async () => {
    const { chamar, sistema } = montar();
    expect(await chamar('projetos.abrir', { caminho: 'C:\\x' })).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(sistema.chamadas).toEqual([]);
  });

  it('com um seletor aberto, outro pedido (abrir ou localizar) devolve null sem abrir outro seletor', async () => {
    const sistema = sistemaFalso({ segurar: true });
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, sistema: sistema.sistema });
    const primeiro = chamar('projetos.abrir', {});
    expect(await chamar('projetos.abrir', {})).toEqual({ ok: true, valor: null });
    expect(await chamar('projetos.localizarPasta', { projetoId: 'p1' })).toEqual({ ok: true, valor: null });
    sistema.soltar('C:\\outra');
    expect(await primeiro).toEqual({ ok: true, valor: { projetoId: 'p2' } });
    expect(sistema.chamadas.filter(([nome]) => nome === 'escolherPasta')).toHaveLength(1);
    expect(falso.chamadas.filter(([nome]) => nome === 'localizar')).toEqual([]);
    // Fechado o seletor, o próximo pedido abre outro.
    void chamar('projetos.abrir', {});
    await vi.waitFor(() => expect(sistema.chamadas.filter(([nome]) => nome === 'escolherPasta')).toHaveLength(2));
    sistema.soltar(null);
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

describe('arvore.listar (árvore mínima, D-113)', () => {
  const pedido = (relativo = '') => ({ projetoId: 'p1', pastaId: 'f1', relativo });

  it('lista o primeiro nível: pastas antes, depois por nome em ordem natural', async () => {
    const listar = () =>
      Promise.resolve(
        ok<EntradaDeListagem[]>([
          { nome: 'arquivo10.txt', tipo: 'arquivo', link: 'nao' },
          { nome: 'b', tipo: 'pasta', link: 'nao' },
          { nome: 'arquivo2.txt', tipo: 'arquivo', link: 'nao' },
          { nome: 'Ábaco', tipo: 'pasta', link: 'nao' },
          { nome: 'link', tipo: 'outro', link: 'nao' },
        ]),
      );
    const { chamar } = montar({ listar });
    expect(await chamar('arvore.listar', pedido())).toEqual({
      ok: true,
      valor: {
        itens: [
          { nome: 'Ábaco', tipo: 'pasta' },
          { nome: 'b', tipo: 'pasta' },
          { nome: 'arquivo2.txt', tipo: 'arquivo' },
          { nome: 'arquivo10.txt', tipo: 'arquivo' },
          { nome: 'link', tipo: 'outro' },
        ],
        total: 5,
      },
    });
  });

  it('R-02.1: `.git` (pasta ou arquivo, qualquer caixa) não aparece nem conta no total; os outros ocultos aparecem', async () => {
    const listar = () =>
      Promise.resolve(
        ok<EntradaDeListagem[]>([
          { nome: '.git', tipo: 'pasta', link: 'nao' },
          { nome: '.GIT', tipo: 'arquivo', link: 'nao' },
          { nome: '.gitignore', tipo: 'arquivo', link: 'nao' },
          { nome: '.github', tipo: 'pasta', link: 'nao' },
          { nome: '.env', tipo: 'arquivo', link: 'nao' },
          { nome: 'x.git', tipo: 'arquivo', link: 'nao' },
        ]),
      );
    const { chamar } = montar({ listar });
    expect(await chamar('arvore.listar', pedido('sub'))).toEqual({
      ok: true,
      valor: {
        itens: [
          { nome: '.github', tipo: 'pasta' },
          { nome: '.env', tipo: 'arquivo' },
          { nome: '.gitignore', tipo: 'arquivo' },
          { nome: 'x.git', tipo: 'arquivo' },
        ],
        total: 4,
      },
    });
  });

  it('pasta vazia: nenhum item e total 0', async () => {
    const { chamar } = montar({ listar: () => Promise.resolve(ok([])) });
    expect(await chamar('arvore.listar', pedido())).toEqual({ ok: true, valor: { itens: [], total: 0 } });
  });

  it(`2.001 itens: devolve os ${LIMITE_DA_ARVORE_MINIMA} primeiros na ordem e total 2001`, async () => {
    expect(LIMITE_DA_ARVORE_MINIMA).toBe(2_000);
    const { chamar } = montar({ listar: () => Promise.resolve(ok(entradas(2_001))) });
    const resposta = (await chamar('arvore.listar', pedido())) as { ok: true; valor: { itens: EntradaDeListagem[]; total: number } };
    expect(resposta.ok).toBe(true);
    expect(resposta.valor.total).toBe(2_001);
    expect(resposta.valor.itens).toHaveLength(2_000);
    expect(resposta.valor.itens[0]).toEqual({ nome: 'arquivo0', tipo: 'arquivo' });
    expect(resposta.valor.itens[1]).toEqual({ nome: 'arquivo1', tipo: 'arquivo' });
    expect(resposta.valor.itens[2]).toEqual({ nome: 'arquivo2', tipo: 'arquivo' });
    // Em ordem natural, o último que cabe é arquivo1999 e o que fica de fora é arquivo2000.
    expect(resposta.valor.itens.at(-1)).toEqual({ nome: 'arquivo1999', tipo: 'arquivo' });
  });

  it('relativo "..\\x" devolve ENTRADA_INVALIDA sem tocar o disco nem perguntar a raiz', async () => {
    const { chamar, listagens, falso } = montar();
    expect(await chamar('arvore.listar', pedido('..\\x'))).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(await chamar('arvore.listar', pedido('C:\\Windows'))).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(listagens).toEqual([]);
    expect(falso.chamadas.filter(([nome]) => nome === 'raizDe')).toEqual([]);
  });

  it('projeto desconhecido, pasta desconhecida ou projeto indisponível: NAO_ENCONTRADO sem tocar o disco', async () => {
    const { chamar, listagens } = montar();
    for (const entrada of [{ ...pedido(), projetoId: 'outro' }, { ...pedido(), pastaId: 'outra' }]) {
      expect(await chamar('arvore.listar', entrada)).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    }
    const indisponivel = montar({ servico: servicoFalso({ raiz: null }).servico });
    expect(await indisponivel.chamar('arvore.listar', pedido())).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(listagens).toEqual([]);
    expect(indisponivel.listagens).toEqual([]);
  });

  it('a listagem recebe a raiz real do serviço e o relativo normalizado', async () => {
    const { chamar, listagens } = montar();
    await chamar('arvore.listar', pedido('src/./lib'));
    expect(listagens).toEqual([[RAIZ, 'src\\lib']]);
  });

  it('listagem que não responde no prazo: TEMPO_ESGOTADO e o projeto fica indisponível (D-105)', async () => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, listar: () => new Promise(() => undefined), prazoMs: 20 });
    expect(await chamar('arvore.listar', pedido())).toMatchObject({ ok: false, erro: { codigo: 'TEMPO_ESGOTADO' } });
    expect(falso.chamadas).toContainEqual(['marcarIndisponivel', 'p1', 'TEMPO_ESGOTADO']);
  });

  it('NAO_ENCONTRADO na raiz marca o projeto indisponível; numa subpasta, não', async () => {
    const falso = servicoFalso();
    const { chamar } = montar({ servico: falso.servico, listar: () => Promise.resolve(falha('NAO_ENCONTRADO')) });
    expect(await chamar('arvore.listar', pedido('sumiu'))).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(falso.chamadas.filter(([nome]) => nome === 'marcarIndisponivel')).toEqual([]);
    expect(await chamar('arvore.listar', pedido(''))).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(falso.chamadas).toContainEqual(['marcarIndisponivel', 'p1', 'NAO_ENCONTRADO']);
  });

  it('ACESSO_NEGADO e FORA_DO_PROJETO voltam como estão, sem mudar o estado do projeto', async () => {
    for (const codigo of ['ACESSO_NEGADO', 'FORA_DO_PROJETO'] as const) {
      const falso = servicoFalso();
      const { chamar } = montar({ servico: falso.servico, listar: () => Promise.resolve(falha(codigo)) });
      expect(await chamar('arvore.listar', pedido())).toMatchObject({ ok: false, erro: { codigo } });
      expect(falso.chamadas.filter(([nome]) => nome === 'marcarIndisponivel')).toEqual([]);
    }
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
