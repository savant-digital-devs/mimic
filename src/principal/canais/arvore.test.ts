import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MudancaDoProjeto } from '../../compartilhado/arvore/contrato';
import { falha, motivoDe, ok, type CodigoErro, type Resultado } from '../../compartilhado/erros';
import type { EstadoDoProjeto, VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import { falhaAoAtualizarArvore, falhaAoCopiarCaminho, pastaIndisponivel, semLeitura } from '../../compartilhado/textos';
import type { EntradaDeListagem } from '../arquivos/operacoes';
import type { ResultadoDaVerificacao } from '../arquivos/verificar-pasta';
import type { GerenteDeObservacao } from '../arvore/gerente-de-observacao';
import type { TipoDeUnidade } from '../projetos/tipo-de-unidade';
import { instalarIpcDaArvore, type DependenciasDosCanaisDaArvore } from './arvore';
import { criarRegistro, type AlvoDeEvento, type EventoDoIpc } from './registrar';

const conferirItemLocal = vi.hoisted(() => vi.fn<(raiz: string, relativo: string) => Promise<Resultado<string>>>());
vi.mock('../arquivos/conferir-item-local', () => ({ conferirItemLocal }));
vi.mock('../log/log', () => ({ registrar: vi.fn(), registrarErro: vi.fn() }));

// Canais da árvore com serviço, gerente, sistema, sonda, listagem e conferência do item falsos: nada aqui toca o disco.

/** Uma promessa que o teste resolve quando quiser. */
function adiada<T>() {
  let resolver!: (valor: T) => void;
  const promessa = new Promise<T>((r) => (resolver = r));
  return { promessa, resolver };
}

async function esvaziar(): Promise<void> {
  for (let i = 0; i < 30; i++) await Promise.resolve();
}

function servicoFalso(inicial: { caminho?: string; raiz?: string | null; estado?: EstadoDoProjeto } = {}) {
  const estado = { caminho: inicial.caminho ?? 'C:\\p', raiz: inicial.raiz === undefined ? (inicial.caminho ?? 'C:\\p') : inicial.raiz, estado: inicial.estado ?? 'disponivel' };
  const chamadas: Array<[string, ...unknown[]]> = [];
  const visao = (): VisaoDosProjetos => ({
    ativoId: 'p1',
    workspaces: [],
    workspaceAtivoId: null,
    projetos: [
      {
        id: 'p1',
        pastaId: 'f1',
        nome: 'Loja',
        cor: 'c1',
        caminho: estado.caminho,
        estado: estado.estado,
        motivo: null,
        interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null },
        workspaceId: 'w1',
      },
    ],
  });
  const servico: DependenciasDosCanaisDaArvore['servico'] = {
    visao,
    raizDe: (projetoId, pastaId) => {
      chamadas.push(['raizDe', projetoId, pastaId]);
      return projetoId === 'p1' && pastaId === 'f1' && estado.estado === 'disponivel' ? estado.raiz : null;
    },
    marcarIndisponivel: (id: string, codigo: CodigoErro) => {
      chamadas.push(['marcarIndisponivel', id, codigo]);
      return Promise.resolve(ok(undefined));
    },
  };
  const marcas = () => chamadas.filter((c) => c[0] === 'marcarIndisponivel').map((c) => c.slice(1));
  return { servico, estado, chamadas, marcas };
}

function gerenteFalso() {
  let ouvinte: ((m: MudancaDoProjeto) => void) | undefined;
  const gerente: GerenteDeObservacao = {
    iniciar: vi.fn(),
    estado: vi.fn(() => 'ativa' as const),
    atualizar: vi.fn(() => Promise.resolve()),
    aoEventosDeDisco: vi.fn(() => () => undefined),
    aoMudar: vi.fn((fn: (m: MudancaDoProjeto) => void) => {
      ouvinte = fn;
      return () => undefined;
    }),
    encerrar: vi.fn(() => Promise.resolve()),
  };
  return { gerente, emitir: (m: MudancaDoProjeto) => ouvinte?.(m) };
}

const ENTRADAS: EntradaDeListagem[] = [
  { nome: 'b.ts', tipo: 'arquivo', link: 'nao' },
  { nome: 'src', tipo: 'pasta', link: 'nao' },
  { nome: '.git', tipo: 'pasta', link: 'nao' },
];

function montar(
  opcoes: {
    servico?: ReturnType<typeof servicoFalso>;
    listar?: DependenciasDosCanaisDaArvore['listar'];
    sonda?: (caminho: string) => Promise<ResultadoDaVerificacao>;
    tipo?: (chave: string) => Promise<TipoDeUnidade>;
    copiar?: Resultado<void>;
    prazoMs?: number;
  } = {},
) {
  const ouvintes = new Map<string, (evento: EventoDoIpc, entrada: unknown) => unknown>();
  const enviados: Array<{ canal: string; dados: unknown }> = [];
  const alvo: AlvoDeEvento = { send: (canal, dados) => void enviados.push({ canal, dados }), postMessage: () => undefined };
  const registro = criarRegistro({
    ipc: { handle: (nome, ouvinte) => void ouvintes.set(nome, ouvinte) },
    remetenteValido: () => true,
    registrarLog: () => undefined,
    alvosDeEvento: () => [alvo],
  });
  const falso = opcoes.servico ?? servicoFalso();
  const g = gerenteFalso();
  const sistema = {
    selecionarNoExplorer: vi.fn<(caminho: string) => Promise<Resultado<void>>>(() => Promise.resolve(ok(undefined))),
    copiarTexto: vi.fn<(texto: string) => Resultado<void>>(() => opcoes.copiar ?? ok(undefined)),
  };
  const avisos: Array<{ nivel: string; texto: string }> = [];
  const verificar = vi.fn(opcoes.sonda ?? (() => Promise.resolve<ResultadoDaVerificacao>({ estado: 'disponivel', chave: 'c:\\p', exibicao: 'C:\\p', real: 'C:\\p' })));
  const listar = vi.fn(opcoes.listar ?? (() => Promise.resolve(ok(ENTRADAS))));
  const tipoDeUnidade = vi.fn(opcoes.tipo ?? ((chave: string) => Promise.resolve<TipoDeUnidade>(chave.startsWith('R:') ? 'rede' : 'fixa')));
  instalarIpcDaArvore(registro, {
    servico: falso.servico,
    gerente: g.gerente,
    sistema,
    avisos: { acrescentar: (aviso) => (avisos.push(aviso), { id: String(avisos.length), ...aviso }) },
    sonda: { verificar: (caminho: string) => verificar(caminho) },
    tipoDeUnidade,
    listar,
    ...(opcoes.prazoMs === undefined ? {} : { prazoMs: opcoes.prazoMs }),
  });
  const chamar = (nome: string, entrada: unknown): Promise<Resultado<unknown>> => {
    const ouvinte = ouvintes.get(nome);
    if (!ouvinte) throw new Error(`canal ${nome} não registrado`);
    return Promise.resolve(ouvinte({ sender: alvo, senderFrame: { url: 'app://bundle/index.html', parent: null } }, entrada)) as Promise<Resultado<unknown>>;
  };
  const codigo = (r: Resultado<unknown>): string => (r.ok ? 'ok' : r.erro.codigo);
  return { chamar, codigo, enviados, avisos, falso, g, sistema, verificar, listar, tipoDeUnidade };
}

const ITEM = { projetoId: 'p1', pastaId: 'f1' };

beforeEach(() => conferirItemLocal.mockReset());
afterEach(() => vi.useRealTimers());

describe('CA-02.4: canais da árvore', () => {
  it('TEMPO_ESGOTADO em subpasta não marca indisponível com a sonda dizendo disponível e marca com a sonda dizendo indisponível, e na raiz marca direto', async () => {
    // Subpasta, sonda diz disponível: devolve o erro e não marca.
    {
      const sonda = adiada<ResultadoDaVerificacao>();
      const m = montar({ listar: () => Promise.resolve(falha('TEMPO_ESGOTADO')), sonda: () => sonda.promessa });
      const r = await m.chamar('arvore.listarPasta', { ...ITEM, relativo: 'src\\lenta' });
      // A resposta não esperou a sonda.
      expect(m.codigo(r)).toBe('TEMPO_ESGOTADO');
      expect(m.verificar).toHaveBeenCalledExactlyOnceWith('C:\\p');
      sonda.resolver({ estado: 'disponivel', chave: 'c:\\p', exibicao: 'C:\\p', real: 'C:\\p' });
      await esvaziar();
      expect(m.falso.marcas()).toEqual([]);
    }
    // Subpasta, sonda diz indisponível: marca com o código da sonda.
    {
      const m = montar({
        listar: () => Promise.resolve(falha('TEMPO_ESGOTADO')),
        sonda: () => Promise.resolve({ estado: 'indisponivel', codigo: 'NAO_ENCONTRADO' }),
      });
      expect(m.codigo(await m.chamar('arvore.listarPasta', { ...ITEM, relativo: 'src' }))).toBe('TEMPO_ESGOTADO');
      await esvaziar();
      expect(m.falso.marcas()).toEqual([['p1', 'NAO_ENCONTRADO']]);
    }
    // Raiz: marca direto, sem a sonda.
    {
      const m = montar({ listar: () => Promise.resolve(falha('TEMPO_ESGOTADO')) });
      expect(m.codigo(await m.chamar('arvore.listarPasta', { ...ITEM, relativo: '' }))).toBe('TEMPO_ESGOTADO');
      expect(m.falso.marcas()).toEqual([['p1', 'TEMPO_ESGOTADO']]);
      expect(m.verificar).not.toHaveBeenCalled();
    }
  });

  it('duas subpastas estourando juntas pedem uma conferência só', async () => {
    const sonda = adiada<ResultadoDaVerificacao>();
    const m = montar({ listar: () => Promise.resolve(falha('TEMPO_ESGOTADO')), sonda: () => sonda.promessa });
    const [a, b] = await Promise.all([
      m.chamar('arvore.listarPasta', { ...ITEM, relativo: 'a' }),
      m.chamar('arvore.listarPasta', { ...ITEM, relativo: 'b\\c' }),
    ]);
    expect([m.codigo(a), m.codigo(b)]).toEqual(['TEMPO_ESGOTADO', 'TEMPO_ESGOTADO']);
    expect(m.verificar).toHaveBeenCalledTimes(1);
    sonda.resolver({ estado: 'indisponivel', codigo: 'UNIDADE_INDISPONIVEL' });
    await esvaziar();
    expect(m.falso.marcas()).toEqual([['p1', 'UNIDADE_INDISPONIVEL']]);
    // Terminada a conferência, o estouro seguinte pede outra.
    await m.chamar('arvore.listarPasta', { ...ITEM, relativo: 'a' });
    expect(m.verificar).toHaveBeenCalledTimes(2);
  });

  it('a sonda com INESPERADO (ou que lança) não marca; a raiz que mudou durante a espera não é marcada', async () => {
    const inesperado = montar({ listar: () => Promise.resolve(falha('TEMPO_ESGOTADO')), sonda: () => Promise.resolve({ estado: 'indisponivel', codigo: 'INESPERADO' }) });
    await inesperado.chamar('arvore.listarPasta', { ...ITEM, relativo: 'src' });
    await esvaziar();
    expect(inesperado.falso.marcas()).toEqual([]);

    const lanca = montar({ listar: () => Promise.resolve(falha('TEMPO_ESGOTADO')), sonda: () => Promise.reject(new Error('sonda')) });
    await lanca.chamar('arvore.listarPasta', { ...ITEM, relativo: 'src' });
    await esvaziar();
    expect(lanca.falso.marcas()).toEqual([]);
    // E a próxima conferência ainda sai (a vaga foi liberada).
    await lanca.chamar('arvore.listarPasta', { ...ITEM, relativo: 'src' });
    expect(lanca.verificar).toHaveBeenCalledTimes(2);

    // Subpasta: o projeto mudou de pasta enquanto a sonda conferia.
    const sonda = adiada<ResultadoDaVerificacao>();
    const trocou = montar({ listar: () => Promise.resolve(falha('TEMPO_ESGOTADO')), sonda: () => sonda.promessa });
    await trocou.chamar('arvore.listarPasta', { ...ITEM, relativo: 'src' });
    trocou.falso.estado.raiz = 'C:\\outra';
    sonda.resolver({ estado: 'indisponivel', codigo: 'TEMPO_ESGOTADO' });
    await esvaziar();
    expect(trocou.falso.marcas()).toEqual([]);

    // Raiz: o projeto ficou indisponível por outro caminho durante a leitura.
    const falso = servicoFalso();
    const raiz = montar({
      servico: falso,
      listar: () => {
        falso.estado.estado = 'indisponivel';
        return Promise.resolve(falha('TEMPO_ESGOTADO'));
      },
    });
    expect(raiz.codigo(await raiz.chamar('arvore.listarPasta', { ...ITEM, relativo: '' }))).toBe('TEMPO_ESGOTADO');
    expect(falso.marcas()).toEqual([]);
  });

  it('o prazo da leitura vale: listagem presa dá TEMPO_ESGOTADO no prazo e pede a sonda', async () => {
    vi.useFakeTimers();
    const m = montar({ listar: () => new Promise(() => undefined), prazoMs: 2000 });
    let resposta: Resultado<unknown> | undefined;
    void m.chamar('arvore.listarPasta', { ...ITEM, relativo: 'src' }).then((r) => (resposta = r));
    await vi.advanceTimersByTimeAsync(1999);
    expect(resposta).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(resposta && m.codigo(resposta)).toBe('TEMPO_ESGOTADO');
    expect(m.verificar).toHaveBeenCalledTimes(1);
  });

  it('listarPasta: sucesso montado e ordenado, relativo inválido antes da raiz, projeto inexistente e pastaId errado, NAO_ENCONTRADO marca só na raiz', async () => {
    const m = montar();
    const r = await m.chamar('arvore.listarPasta', { ...ITEM, relativo: 'src/app' });
    expect(r).toEqual({ ok: true, valor: { total: 2, nomes: ['src', 'b.ts'], tipos: ['pasta', 'arquivo'], links: ['nao', 'nao'] } });
    expect(m.listar).toHaveBeenCalledExactlyOnceWith('C:\\p', 'src\\app');

    m.falso.chamadas.length = 0;
    for (const relativo of ['..\\x', '\\\\servidor\\x', 'C:\\Windows', 'a\\CON', 'a:b']) {
      expect(m.codigo(await m.chamar('arvore.listarPasta', { ...ITEM, relativo })), relativo).toBe('ENTRADA_INVALIDA');
    }
    expect(m.falso.chamadas).toEqual([]);
    expect(m.codigo(await m.chamar('arvore.listarPasta', { projetoId: 'p9', pastaId: 'f1', relativo: '' }))).toBe('NAO_ENCONTRADO');
    expect(m.codigo(await m.chamar('arvore.listarPasta', { projetoId: 'p1', pastaId: 'f9', relativo: '' }))).toBe('NAO_ENCONTRADO');
    expect(m.codigo(await m.chamar('arvore.listarPasta', { ...ITEM, relativo: '', extra: 1 }))).toBe('ENTRADA_INVALIDA');
    expect(m.listar).toHaveBeenCalledTimes(1);

    const sumiu = montar({ listar: () => Promise.resolve(falha('NAO_ENCONTRADO')) });
    expect(sumiu.codigo(await sumiu.chamar('arvore.listarPasta', { ...ITEM, relativo: 'src' }))).toBe('NAO_ENCONTRADO');
    expect(sumiu.falso.marcas()).toEqual([]);
    expect(sumiu.verificar).not.toHaveBeenCalled();
    await sumiu.chamar('arvore.listarPasta', { ...ITEM, relativo: '' });
    expect(sumiu.falso.marcas()).toEqual([['p1', 'NAO_ENCONTRADO']]);

    const negado = montar({ listar: () => Promise.resolve(falha('ACESSO_NEGADO')) });
    expect(negado.codigo(await negado.chamar('arvore.listarPasta', { ...ITEM, relativo: '' }))).toBe('ACESSO_NEGADO');
    expect(negado.falso.marcas()).toEqual([]);
  });

  it('atualizar e estadoDaObservacao: projeto inexistente e pastaId errado dão NAO_ENCONTRADO (atualizar avisa); sucesso chega ao gerente', async () => {
    const m = montar();
    expect(await m.chamar('arvore.atualizar', ITEM)).toEqual({ ok: true, valor: null });
    expect(m.g.gerente.atualizar).toHaveBeenCalledExactlyOnceWith('p1');
    expect(await m.chamar('arvore.estadoDaObservacao', ITEM)).toEqual({ ok: true, valor: { estado: 'ativa' } });
    for (const entrada of [{ projetoId: 'p9', pastaId: 'f1' }, { projetoId: 'p1', pastaId: 'f9' }]) {
      expect(m.codigo(await m.chamar('arvore.atualizar', entrada))).toBe('NAO_ENCONTRADO');
      expect(m.codigo(await m.chamar('arvore.estadoDaObservacao', entrada))).toBe('NAO_ENCONTRADO');
    }
    expect(m.g.gerente.atualizar).toHaveBeenCalledTimes(1);
    expect(m.avisos).toEqual([
      { nivel: 'erro', texto: falhaAoAtualizarArvore(motivoDe('NAO_ENCONTRADO')) },
      { nivel: 'erro', texto: falhaAoAtualizarArvore(motivoDe('NAO_ENCONTRADO')) },
    ]);
  });

  it('arvore.mudou leva cada mudança do gerente a todas as janelas', () => {
    const m = montar();
    const mudanca: MudancaDoProjeto = { projetoId: 'p1', pastaId: 'f1', mudanca: { tipo: 'pastas', pastas: ['src'] } };
    m.g.emitir(mudanca);
    expect(m.enviados).toEqual([{ canal: 'arvore.mudou', dados: mudanca }]);
  });
});

describe('CA-02.9: canais da árvore', () => {
  it('copiarCaminho absoluto de src\\a.ts num projeto C:\\p dá C:\\p\\src\\a.ts e o relativo dá src\\a.ts', async () => {
    const m = montar();
    expect(await m.chamar('arvore.copiarCaminho', { ...ITEM, relativo: 'src\\a.ts', forma: 'absoluto' })).toEqual({ ok: true, valor: null });
    expect(await m.chamar('arvore.copiarCaminho', { ...ITEM, relativo: 'src\\a.ts', forma: 'relativo' })).toEqual({ ok: true, valor: null });
    // Barra normal vira invertida nas duas formas.
    await m.chamar('arvore.copiarCaminho', { ...ITEM, relativo: 'src/app/main.ts', forma: 'relativo' });
    expect(m.sistema.copiarTexto.mock.calls.map((c) => c[0])).toEqual(['C:\\p\\src\\a.ts', 'src\\a.ts', 'src\\app\\main.ts']);
    expect(m.avisos).toEqual([]);
  });

  it('copiarCaminho parte do caminho de exibição, recusa raiz, relativo inválido, projeto inexistente e indisponível com aviso, e a falha do sistema também avisa', async () => {
    const exibicao = montar({ servico: servicoFalso({ caminho: 'C:\\Projetos\\Loja', raiz: 'C:\\projetos\\loja' }) });
    await exibicao.chamar('arvore.copiarCaminho', { ...ITEM, relativo: 'a.ts', forma: 'absoluto' });
    expect(exibicao.sistema.copiarTexto).toHaveBeenCalledExactlyOnceWith('C:\\Projetos\\Loja\\a.ts');

    const m = montar();
    expect(m.codigo(await m.chamar('arvore.copiarCaminho', { ...ITEM, relativo: '', forma: 'relativo' }))).toBe('ENTRADA_INVALIDA');
    expect(m.codigo(await m.chamar('arvore.copiarCaminho', { ...ITEM, relativo: '..\\x', forma: 'absoluto' }))).toBe('ENTRADA_INVALIDA');
    expect(m.codigo(await m.chamar('arvore.copiarCaminho', { projetoId: 'p9', pastaId: 'f1', relativo: 'a', forma: 'absoluto' }))).toBe('NAO_ENCONTRADO');
    expect(m.codigo(await m.chamar('arvore.copiarCaminho', { projetoId: 'p1', pastaId: 'f9', relativo: 'a', forma: 'absoluto' }))).toBe('NAO_ENCONTRADO');
    expect(m.codigo(await m.chamar('arvore.copiarCaminho', { ...ITEM, relativo: 'a', forma: 'outra' }))).toBe('ENTRADA_INVALIDA');
    expect(m.sistema.copiarTexto).not.toHaveBeenCalled();
    expect(m.avisos.map((a) => a.texto)).toEqual([
      falhaAoCopiarCaminho(motivoDe('ENTRADA_INVALIDA')),
      falhaAoCopiarCaminho(motivoDe('ENTRADA_INVALIDA')),
      falhaAoCopiarCaminho(motivoDe('NAO_ENCONTRADO')),
      falhaAoCopiarCaminho(motivoDe('NAO_ENCONTRADO')),
    ]);

    const indisponivel = montar({ servico: servicoFalso({ estado: 'indisponivel' }) });
    expect(indisponivel.codigo(await indisponivel.chamar('arvore.copiarCaminho', { ...ITEM, relativo: 'a', forma: 'absoluto' }))).toBe('NAO_ENCONTRADO');
    expect(indisponivel.avisos).toHaveLength(1);

    const recusou = montar({ copiar: falha('INESPERADO') });
    expect(recusou.codigo(await recusou.chamar('arvore.copiarCaminho', { ...ITEM, relativo: 'a', forma: 'absoluto' }))).toBe('INESPERADO');
    expect(recusou.avisos).toEqual([{ nivel: 'erro', texto: falhaAoCopiarCaminho(motivoDe('INESPERADO')) }]);
  });

  it('mostrarNoExplorer de projeto em rede dá aviso e nenhuma chamada ao sistema', async () => {
    for (const raiz of ['\\\\servidor\\loja', 'R:\\loja']) {
      const m = montar({ servico: servicoFalso({ caminho: raiz }) });
      expect(await m.chamar('arvore.mostrarNoExplorer', { ...ITEM, relativo: 'src\\a.ts' })).toEqual({ ok: true, valor: null });
      expect(m.avisos).toEqual([{ nivel: 'erro', texto: pastaIndisponivel(raiz, motivoDe('UNIDADE_INDISPONIVEL')) }]);
      expect(m.sistema.selecionarNoExplorer).not.toHaveBeenCalled();
      expect(conferirItemLocal).not.toHaveBeenCalled();
    }
  });

  it('mostrarNoExplorer: sucesso marca o item conferido; recusas e falhas da conferência avisam; TEMPO_ESGOTADO segue a D-148', async () => {
    const m = montar();
    conferirItemLocal.mockResolvedValueOnce(ok('C:\\p\\src\\a.ts'));
    expect(await m.chamar('arvore.mostrarNoExplorer', { ...ITEM, relativo: 'src/a.ts' })).toEqual({ ok: true, valor: null });
    expect(conferirItemLocal).toHaveBeenCalledExactlyOnceWith('C:\\p', 'src\\a.ts');
    expect(m.sistema.selecionarNoExplorer).toHaveBeenCalledExactlyOnceWith('C:\\p\\src\\a.ts');

    m.falso.chamadas.length = 0;
    expect(m.codigo(await m.chamar('arvore.mostrarNoExplorer', { ...ITEM, relativo: '..\\x' }))).toBe('ENTRADA_INVALIDA');
    expect(m.falso.chamadas).toEqual([]);
    expect(m.codigo(await m.chamar('arvore.mostrarNoExplorer', { ...ITEM, relativo: '' }))).toBe('ENTRADA_INVALIDA');
    expect(m.codigo(await m.chamar('arvore.mostrarNoExplorer', { projetoId: 'p9', pastaId: 'f1', relativo: 'a' }))).toBe('NAO_ENCONTRADO');
    expect(m.codigo(await m.chamar('arvore.mostrarNoExplorer', { projetoId: 'p1', pastaId: 'f9', relativo: 'a' }))).toBe('NAO_ENCONTRADO');
    expect(conferirItemLocal).toHaveBeenCalledTimes(1);

    conferirItemLocal.mockResolvedValueOnce(falha('FORA_DO_PROJETO'));
    expect(m.codigo(await m.chamar('arvore.mostrarNoExplorer', { ...ITEM, relativo: 'fora\\x' }))).toBe('FORA_DO_PROJETO');
    expect(m.avisos.at(-1)).toEqual({ nivel: 'erro', texto: semLeitura('C:\\p\\fora\\x', motivoDe('FORA_DO_PROJETO')) });
    expect(m.sistema.selecionarNoExplorer).toHaveBeenCalledTimes(1);
    expect(m.falso.marcas()).toEqual([]);

    // TEMPO_ESGOTADO de item direto na raiz marca o projeto; de item em subpasta pede a sonda.
    conferirItemLocal.mockResolvedValueOnce(falha('TEMPO_ESGOTADO'));
    expect(m.codigo(await m.chamar('arvore.mostrarNoExplorer', { ...ITEM, relativo: 'a.ts' }))).toBe('TEMPO_ESGOTADO');
    expect(m.falso.marcas()).toEqual([['p1', 'TEMPO_ESGOTADO']]);
    expect(m.verificar).not.toHaveBeenCalled();
    conferirItemLocal.mockResolvedValueOnce(falha('TEMPO_ESGOTADO'));
    await m.chamar('arvore.mostrarNoExplorer', { ...ITEM, relativo: 'src\\a.ts' });
    expect(m.verificar).toHaveBeenCalledTimes(1);
    expect(m.avisos.at(-1)).toEqual({ nivel: 'erro', texto: semLeitura('C:\\p\\src\\a.ts', motivoDe('TEMPO_ESGOTADO')) });

    // Tipo de unidade que falha não recusa: segue para a conferência local.
    const semTipo = montar({ tipo: () => Promise.reject(new Error('wmi')) });
    conferirItemLocal.mockResolvedValueOnce(ok('C:\\p\\a.ts'));
    expect(await semTipo.chamar('arvore.mostrarNoExplorer', { ...ITEM, relativo: 'a.ts' })).toEqual({ ok: true, valor: null });
    expect(semTipo.sistema.selecionarNoExplorer).toHaveBeenCalledExactlyOnceWith('C:\\p\\a.ts');
  });
});
