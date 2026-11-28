import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { falha, motivoDe, ok, type Resultado } from '../../compartilhado/erros';
import { cargaDaInterfaceFalhou, falhaAoAtivarWorkspace } from '../../compartilhado/textos';
import type { Aviso, InterfaceDoProjeto, ProjetoNaBarra, VisaoDosProjetos } from './contrato';
import type { FonteDaLoja, PastaEscolhida } from './fonte';
import { criarLoja } from './loja';

const INTERFACE_PADRAO: InterfaceDoProjeto = { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null };

function projeto(id: string, extra: Partial<ProjetoNaBarra> = {}): ProjetoNaBarra {
  return { id, pastaId: 'p0', nome: id, cor: 'c1', caminho: `C:\\p\\${id}`, estado: 'disponivel', motivo: null, interface: INTERFACE_PADRAO, workspaceId: 'w1', ...extra };
}
/** A loja não lê os workspaces: as visões destes testes vêm sem nenhum. */
const SEM_WORKSPACES = { workspaces: [], workspaceAtivoId: null };

/** Promessa que o teste resolve quando quiser. */
function adiada<T>() {
  let resolver!: (valor: T) => void;
  const promessa = new Promise<T>((r) => (resolver = r));
  return { promessa, resolver };
}

/** Fonte falsa: cada chamada pode ser trocada pelo teste; os eventos são disparados à mão. */
function fonteFalsa(inicial: { visao?: VisaoDosProjetos; avisos?: Aviso[]; administrador?: boolean } = {}) {
  const aoMudar = new Set<(visao: VisaoDosProjetos) => void>();
  const aoAviso = new Set<(aviso: Aviso) => void>();
  const fonte = {
    listarProjetos: vi.fn(async (): Promise<Resultado<VisaoDosProjetos>> => ok(inicial.visao ?? { projetos: [], ativoId: null, ...SEM_WORKSPACES })),
    listarAvisos: vi.fn(async (): Promise<Resultado<Aviso[]>> => ok(inicial.avisos ?? [])),
    estadoDoApp: vi.fn(async (): Promise<Resultado<{ administrador: boolean }>> => ok({ administrador: inicial.administrador ?? false })),
    abrirProjeto: vi.fn(async (): Promise<Resultado<PastaEscolhida>> => ok(null)),
    dispensarAviso: vi.fn(async (): Promise<Resultado<null>> => ok(null)),
    guardarInterface: vi.fn(async (): Promise<Resultado<null>> => ok(null)),
    ativarProjeto: vi.fn(async (): Promise<Resultado<null>> => ok(null)),
    ativarWorkspace: vi.fn(async (): Promise<Resultado<null>> => ok(null)),
    aoMudarProjetos: (ouvinte: (visao: VisaoDosProjetos) => void) => {
      aoMudar.add(ouvinte);
      return () => aoMudar.delete(ouvinte);
    },
    aoNovoAviso: (ouvinte: (aviso: Aviso) => void) => {
      aoAviso.add(ouvinte);
      return () => aoAviso.delete(ouvinte);
    },
  } satisfies FonteDaLoja;
  return {
    fonte,
    mudou: (visao: VisaoDosProjetos) => aoMudar.forEach((o) => o(visao)),
    novoAviso: (aviso: Aviso) => aoAviso.forEach((o) => o(aviso)),
    ouvintes: () => aoMudar.size + aoAviso.size,
  };
}

describe('loja da interface', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('iniciar lê projetos, avisos e o estado do app do principal', async () => {
    const visao = { projetos: [projeto('a')], ativoId: 'a', ...SEM_WORKSPACES };
    const aviso: Aviso = { id: 'v1', nivel: 'erro', texto: 'falhou' };
    const { fonte } = fonteFalsa({ visao, avisos: [aviso], administrador: true });
    const loja = criarLoja(fonte);
    expect(loja.obter().carregado).toBe(false);
    await loja.iniciar();
    expect(loja.obter()).toMatchObject({ projetos: visao, avisos: [aviso], administrador: true, carregado: true });
  });

  it('canal que rejeita na carga não trava a tela: carregado vira verdadeiro, o resto vale e um erro aparece', async () => {
    const aviso: Aviso = { id: 'v1', nivel: 'erro', texto: 'do principal' };
    const falsa = fonteFalsa({ avisos: [aviso], administrador: true });
    falsa.fonte.listarProjetos.mockRejectedValueOnce(new Error('canal caiu'));
    const loja = criarLoja(falsa.fonte);
    await expect(loja.iniciar()).resolves.toBeUndefined();
    const estado = loja.obter();
    expect(estado.carregado).toBe(true);
    expect(estado.administrador).toBe(true);
    expect(estado.avisos[0]).toEqual(aviso);
    expect(estado.avisos.filter((a) => a.nivel === 'erro' && a.texto === cargaDaInterfaceFalhou(motivoDe('INESPERADO')))).toHaveLength(1);
  });

  it('carga com resposta de erro (sem rejeitar) também mostra o erro, com o motivo do código', async () => {
    const falsa = fonteFalsa();
    falsa.fonte.listarAvisos.mockResolvedValueOnce(falha('TEMPO_ESGOTADO'));
    falsa.fonte.estadoDoApp.mockRejectedValueOnce(new Error('x'));
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    expect(loja.obter().carregado).toBe(true);
    // Um aviso só, mesmo com dois canais falhando: o primeiro motivo vale.
    expect(loja.obter().avisos.map((a) => a.texto)).toEqual([cargaDaInterfaceFalhou(motivoDe('TEMPO_ESGOTADO'))]);
  });

  it('dispensar o erro de carga (local) não chama o principal', async () => {
    const falsa = fonteFalsa();
    falsa.fonte.listarProjetos.mockRejectedValueOnce(new Error('x'));
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const [erro] = loja.obter().avisos;
    await loja.dispensarAviso(erro!.id);
    expect(loja.obter().avisos).toEqual([]);
    expect(falsa.fonte.dispensarAviso).not.toHaveBeenCalled();
  });

  it('avisarErro (canal que rejeitou) põe um erro local no fim, que não sai sozinho, tem id próprio e se dispensa sem o principal', async () => {
    const falsa = fonteFalsa({ avisos: [{ id: 'v1', nivel: 'erro', texto: 'do principal' }] });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const ouvinte = vi.fn();
    loja.assinar(ouvinte);
    loja.avisarErro('Não foi possível copiar o caminho: x');
    loja.avisarErro('Não foi possível copiar o caminho: x');
    expect(ouvinte).toHaveBeenCalledTimes(2);
    const avisos = loja.obter().avisos;
    expect(avisos.map((a) => [a.nivel, a.texto])).toEqual([
      ['erro', 'do principal'],
      ['erro', 'Não foi possível copiar o caminho: x'],
      ['erro', 'Não foi possível copiar o caminho: x'],
    ]);
    // Cada chamada é um aviso, com id que não colide com os do principal.
    const [, primeiro, segundo] = avisos;
    expect(primeiro!.id).not.toBe(segundo!.id);
    expect(primeiro!.id).toMatch(/^interface:/);
    vi.advanceTimersByTime(60_000);
    expect(loja.obter().avisos).toHaveLength(3);
    await loja.dispensarAviso(primeiro!.id);
    expect(loja.obter().avisos.map((a) => a.id)).toEqual(['v1', segundo!.id]);
    expect(falsa.fonte.dispensarAviso).not.toHaveBeenCalled();
  });

  it('projetos.mudou substitui a visão inteira', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [projeto('a'), projeto('b')], ativoId: 'a', ...SEM_WORKSPACES } });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const nova = { projetos: [projeto('c')], ativoId: 'c', ...SEM_WORKSPACES };
    falsa.mudou(nova);
    expect(loja.obter().projetos).toEqual(nova);
  });

  it('projetos.mudou que chega antes da resposta de projetos.listar vale; a resposta antiga é descartada', async () => {
    const falsa = fonteFalsa();
    const resposta = adiada<Resultado<VisaoDosProjetos>>();
    falsa.fonte.listarProjetos.mockReturnValueOnce(resposta.promessa);
    const loja = criarLoja(falsa.fonte);
    const iniciando = loja.iniciar();
    const nova = { projetos: [projeto('novo')], ativoId: 'novo', ...SEM_WORKSPACES };
    falsa.mudou(nova);
    resposta.resolver(ok({ projetos: [], ativoId: null, ...SEM_WORKSPACES }));
    await iniciando;
    expect(loja.obter().projetos).toEqual(nova);
  });

  it('avisos.novo acrescenta no fim; o mesmo id não entra duas vezes', async () => {
    const primeiro: Aviso = { id: 'v1', nivel: 'erro', texto: 'um' };
    const falsa = fonteFalsa({ avisos: [primeiro] });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const segundo: Aviso = { id: 'v2', nivel: 'erro', texto: 'dois' };
    falsa.novoAviso(segundo);
    falsa.novoAviso(segundo);
    expect(loja.obter().avisos).toEqual([primeiro, segundo]);
  });

  it('aviso que chega pelo evento antes de avisos.listar responder não some nem duplica', async () => {
    const falsa = fonteFalsa();
    const resposta = adiada<Resultado<Aviso[]>>();
    falsa.fonte.listarAvisos.mockReturnValueOnce(resposta.promessa);
    const loja = criarLoja(falsa.fonte);
    const iniciando = loja.iniciar();
    const antigo: Aviso = { id: 'v1', nivel: 'erro', texto: 'antes da carga' };
    const novo: Aviso = { id: 'v2', nivel: 'erro', texto: 'durante a carga' };
    falsa.novoAviso(novo);
    resposta.resolver(ok([antigo, novo]));
    await iniciando;
    expect(loja.obter().avisos).toEqual([antigo, novo]);
  });

  it('aviso de nível "aviso" sai aos 8 s; erro continua aos 60 s', async () => {
    const falsa = fonteFalsa();
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    falsa.novoAviso({ id: 'a', nivel: 'aviso', texto: 'passageiro' });
    falsa.novoAviso({ id: 'e', nivel: 'erro', texto: 'fica' });
    vi.advanceTimersByTime(7_999);
    expect(loja.obter().avisos.map((a) => a.id)).toEqual(['a', 'e']);
    vi.advanceTimersByTime(1);
    expect(loja.obter().avisos.map((a) => a.id)).toEqual(['e']);
    vi.advanceTimersByTime(52_000);
    expect(loja.obter().avisos.map((a) => a.id)).toEqual(['e']);
  });

  it('dispensarAviso tira só aquele, na hora, e avisa o principal', async () => {
    const falsa = fonteFalsa({ avisos: [{ id: 'e1', nivel: 'erro', texto: 'um' }, { id: 'e2', nivel: 'erro', texto: 'dois' }] });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const dispensando = loja.dispensarAviso('e1');
    expect(loja.obter().avisos.map((a) => a.id)).toEqual(['e2']);
    await dispensando;
    expect(falsa.fonte.dispensarAviso).toHaveBeenCalledWith({ id: 'e1' });
  });

  it('mudarInterface muda na hora e grava em segundo plano (D-108)', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [projeto('a')], ativoId: 'a', ...SEM_WORKSPACES } });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const gravando = loja.mudarInterface('a', { visao: 'terminal' });
    expect(loja.obter().projetos.projetos[0]!.interface.visao).toBe('terminal');
    await gravando;
    expect(falsa.fonte.guardarInterface).toHaveBeenCalledWith({ projetoId: 'a', visao: 'terminal' });
    expect(loja.obter().projetos.projetos[0]!.interface.visao).toBe('terminal');
  });

  it('mudarInterface com guardarInterface falhando volta ao valor anterior', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [projeto('a')], ativoId: 'a', ...SEM_WORKSPACES } });
    falsa.fonte.guardarInterface.mockResolvedValueOnce(falha('DISCO_CHEIO'));
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const gravando = loja.mudarInterface('a', { visao: 'dividir', divisoria: 0.4 });
    expect(loja.obter().projetos.projetos[0]!.interface).toMatchObject({ visao: 'dividir', divisoria: 0.4 });
    await gravando;
    expect(loja.obter().projetos.projetos[0]!.interface).toEqual(INTERFACE_PADRAO);
  });

  it('duas gravações que falham em sequência (a mais nova primeiro) deixam na tela o último valor confirmado', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [projeto('a')], ativoId: 'a', ...SEM_WORKSPACES } });
    const primeira = adiada<Resultado<null>>();
    const segunda = adiada<Resultado<null>>();
    falsa.fonte.guardarInterface.mockReturnValueOnce(primeira.promessa).mockReturnValueOnce(segunda.promessa);
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const a = loja.mudarInterface('a', { visao: 'terminal' });
    const b = loja.mudarInterface('a', { visao: 'dividir' });
    segunda.resolver(falha('DISCO_CHEIO'));
    await b;
    primeira.resolver(falha('DISCO_CHEIO'));
    await a;
    expect(loja.obter().projetos.projetos[0]!.interface.visao).toBe('editor');
  });

  it('gravação antiga confirmada e a mais nova falhando: volta ao valor confirmado, não ao de antes de tudo', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [projeto('a')], ativoId: 'a', ...SEM_WORKSPACES } });
    const segunda = adiada<Resultado<null>>();
    falsa.fonte.guardarInterface.mockResolvedValueOnce(ok(null)).mockReturnValueOnce(segunda.promessa);
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    await loja.mudarInterface('a', { visao: 'terminal' });
    const b = loja.mudarInterface('a', { visao: 'dividir' });
    segunda.resolver(falha('DISCO_CHEIO'));
    await b;
    expect(loja.obter().projetos.projetos[0]!.interface.visao).toBe('terminal');
  });

  it('a falha de uma gravação antiga não desfaz uma mudança mais nova do mesmo campo', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [projeto('a')], ativoId: 'a', ...SEM_WORKSPACES } });
    const primeira = adiada<Resultado<null>>();
    falsa.fonte.guardarInterface.mockReturnValueOnce(primeira.promessa);
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const gravandoPrimeira = loja.mudarInterface('a', { visao: 'terminal' });
    await loja.mudarInterface('a', { visao: 'dividir' });
    primeira.resolver(falha('DISCO_CHEIO'));
    await gravandoPrimeira;
    expect(loja.obter().projetos.projetos[0]!.interface.visao).toBe('dividir');
  });

  it('mudarInterface de projeto desconhecido não muda nada nem chama o principal', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [projeto('a')], ativoId: 'a', ...SEM_WORKSPACES } });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const antes = loja.obter();
    await loja.mudarInterface('x', { visao: 'terminal' });
    expect(loja.obter()).toBe(antes);
    expect(falsa.fonte.guardarInterface).not.toHaveBeenCalled();
  });

  it('abrirProjeto: um pedido por vez; marca "abrindo" enquanto o seletor está aberto (R-06.10)', async () => {
    const falsa = fonteFalsa();
    const seletor = adiada<Resultado<PastaEscolhida>>();
    falsa.fonte.abrirProjeto.mockReturnValueOnce(seletor.promessa);
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    const primeiro = loja.abrirProjeto();
    const segundo = loja.abrirProjeto();
    expect(loja.obter().abrindo).toBe(true);
    seletor.resolver(ok(null));
    await Promise.all([primeiro, segundo]);
    expect(falsa.fonte.abrirProjeto).toHaveBeenCalledTimes(1);
    expect(loja.obter().abrindo).toBe(false);
  });

  it('ativar pede ao principal pelo projetoId; a troca chega à tela só por projetos.mudou (tarefa 11)', async () => {
    const visao = { projetos: [projeto('a'), projeto('b')], ativoId: 'a', ...SEM_WORKSPACES };
    const falsa = fonteFalsa({ visao });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    await loja.ativar('b');
    expect(falsa.fonte.ativarProjeto).toHaveBeenCalledWith({ projetoId: 'b' });
    expect(loja.obter().projetos.ativoId).toBe('a');
    falsa.mudou({ ...visao, ativoId: 'b', ...SEM_WORKSPACES });
    expect(loja.obter().projetos.ativoId).toBe('b');
  });

  it('ativarWorkspace pede ao principal pelo workspaceId; desconhecido não vai; canal que rejeita não quebra (F-17, R-17.5)', async () => {
    const workspace = { id: 'w2', nome: 'B', icone: 'pasta', cor: 'c2', tema: 'padrao', perfil: null, pastaRaiz: null, projetoIds: ['b'], indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 } } as const;
    const visao: VisaoDosProjetos = { projetos: [projeto('a'), projeto('b', { workspaceId: 'w2' })], ativoId: 'a', workspaces: [{ ...workspace, id: 'w1', projetoIds: ['a'] }, { ...workspace, projetoIds: ['b'] }], workspaceAtivoId: 'w1' };
    const falsa = fonteFalsa({ visao });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    await loja.ativarWorkspace('w2');
    expect(falsa.fonte.ativarWorkspace).toHaveBeenCalledWith({ workspaceId: 'w2' });
    expect(loja.obter().projetos.workspaceAtivoId).toBe('w1');
    await loja.ativarWorkspace('fantasma');
    expect(falsa.fonte.ativarWorkspace).toHaveBeenCalledTimes(1);
    falsa.fonte.ativarWorkspace.mockRejectedValueOnce(new Error('canal caiu'));
    await expect(loja.ativarWorkspace('w2')).resolves.toBeUndefined();
    expect(loja.obter().avisos.map((a) => [a.nivel, a.texto])).toEqual([['erro', falhaAoAtivarWorkspace(motivoDe('INESPERADO'))]]);
    // A gravação que falhou no principal (CA-17.31) também aparece; NAO_ENCONTRADO é corrida com outro fechamento: sem aviso.
    falsa.fonte.ativarWorkspace.mockResolvedValueOnce(falha('DISCO_CHEIO'));
    await loja.ativarWorkspace('w2');
    falsa.fonte.ativarWorkspace.mockResolvedValueOnce(falha('NAO_ENCONTRADO'));
    await loja.ativarWorkspace('w2');
    expect(loja.obter().avisos.map((a) => a.texto)).toEqual([falhaAoAtivarWorkspace(motivoDe('INESPERADO')), falhaAoAtivarWorkspace(motivoDe('DISCO_CHEIO'))]);
  });

  it('ativar projeto que a tela não conhece não vai ao principal; canal que rejeita ou devolve erro não quebra a tela', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [projeto('a')], ativoId: 'a', ...SEM_WORKSPACES } });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    await loja.ativar('fantasma');
    expect(falsa.fonte.ativarProjeto).not.toHaveBeenCalled();
    falsa.fonte.ativarProjeto.mockRejectedValueOnce(new Error('canal caiu'));
    await expect(loja.ativar('a')).resolves.toBeUndefined();
    falsa.fonte.ativarProjeto.mockResolvedValueOnce(falha('NAO_ENCONTRADO', 'fechado'));
    await expect(loja.ativar('a')).resolves.toBeUndefined();
    expect(loja.obter().projetos.ativoId).toBe('a');
  });

  it('abrirProjeto: cancelar, recusa, erro e canal que rejeita devolvem null e não abrem diálogo', async () => {
    const falsa = fonteFalsa();
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    falsa.fonte.abrirProjeto.mockResolvedValueOnce(ok(null));
    await expect(loja.abrirProjeto()).resolves.toBeNull();
    falsa.fonte.abrirProjeto.mockResolvedValueOnce(falha('TEMPO_ESGOTADO'));
    await expect(loja.abrirProjeto()).resolves.toBeNull();
    falsa.fonte.abrirProjeto.mockRejectedValueOnce(new Error('canal caiu'));
    await expect(loja.abrirProjeto()).resolves.toBeNull();
  });

  it('F-17 (R-17.9): a pasta com repositórios abre o diálogo "Novo workspace" com a escolha; "+ → Novo workspace…" abre sem pasta; fechar tira', async () => {
    const falsa = fonteFalsa();
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    expect(loja.obter().novoWorkspace).toBeNull();
    falsa.fonte.abrirProjeto.mockResolvedValueOnce(ok({ tipo: 'procura', escolhaId: 'e1' }));
    await expect(loja.abrirProjeto()).resolves.toBeNull();
    expect(loja.obter().novoWorkspace).toMatchObject({ escolhaId: 'e1', pasta: null });
    loja.fecharNovoWorkspace();
    expect(loja.obter().novoWorkspace).toBeNull();
    loja.abrirNovoWorkspace();
    expect(loja.obter().novoWorkspace).toMatchObject({ escolhaId: null });
    // Cada abertura é uma nova (o diálogo começa do zero).
    const primeira = loja.obter().novoWorkspace!.vez;
    loja.abrirNovoWorkspace();
    expect(loja.obter().novoWorkspace!.vez).not.toBe(primeira);
  });

  it('F-17 (R-17.7, CA-17.25): pasta de projeto pergunta "Adicionar a" com workspace; sem workspace nenhum vai ao "Novo workspace" com a pasta; "Novo workspace…" troca um pelo outro', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [], ativoId: null, workspaces: [{ id: 'w1', nome: 'Casa', icone: 'pasta' as const, cor: 'c1' as const, tema: 'padrao' as const, perfil: null, pastaRaiz: null, projetoIds: [], indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 } }], workspaceAtivoId: 'w1' } });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    falsa.fonte.abrirProjeto.mockResolvedValueOnce(ok({ tipo: 'projeto', escolhaId: 'e1', nome: 'loja' }));
    await expect(loja.abrirProjeto()).resolves.toBeNull();
    expect(loja.obter().adicionarA).toMatchObject({ escolhaId: 'e1', nome: 'loja' });
    expect(loja.obter().novoWorkspace).toBeNull();
    loja.trocarAdicionarPorNovoWorkspace();
    expect(loja.obter().adicionarA).toBeNull();
    expect(loja.obter().novoWorkspace).toMatchObject({ escolhaId: 'e1', pasta: { nome: 'loja' } });
    loja.fecharNovoWorkspace();
    // Sem workspace nenhum: direto ao "Novo workspace" com a pasta.
    falsa.mudou({ projetos: [], ativoId: null, ...SEM_WORKSPACES });
    falsa.fonte.abrirProjeto.mockResolvedValueOnce(ok({ tipo: 'projeto', escolhaId: 'e2', nome: 'api' }));
    await loja.abrirProjeto();
    expect(loja.obter().adicionarA).toBeNull();
    expect(loja.obter().novoWorkspace).toMatchObject({ escolhaId: 'e2', pasta: { nome: 'api' } });
  });

  it('F-17 (R-17.7): a raiz de um workspace aberto ativa esse workspace', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [], ativoId: null, workspaces: [{ id: 'w1', nome: 'Casa', icone: 'pasta' as const, cor: 'c1' as const, tema: 'padrao' as const, perfil: null, pastaRaiz: null, projetoIds: [], indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 } }], workspaceAtivoId: 'w1' } });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    falsa.fonte.abrirProjeto.mockResolvedValueOnce(ok({ tipo: 'raiz-aberta', workspaceId: 'w1' }));
    await loja.abrirProjeto();
    expect(falsa.fonte.ativarWorkspace).toHaveBeenCalledWith({ workspaceId: 'w1' });
  });

  it('F-17 (R-17.10): configurações do workspace abrem e fecham pela loja; workspace desconhecido não abre', async () => {
    const falsa = fonteFalsa({ visao: { projetos: [], ativoId: null, workspaces: [{ id: 'w1', nome: 'Casa', icone: 'pasta' as const, cor: 'c1' as const, tema: 'padrao' as const, perfil: null, pastaRaiz: null, projetoIds: [], indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 } }], workspaceAtivoId: 'w1' } });
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    loja.abrirConfiguracoesDoWorkspace('desconhecido');
    expect(loja.obter().configuracoesDoWorkspace).toBeNull();
    loja.abrirConfiguracoesDoWorkspace('w1');
    expect(loja.obter().configuracoesDoWorkspace).toMatchObject({ workspaceId: 'w1' });
    loja.fecharConfiguracoesDoWorkspace();
    expect(loja.obter().configuracoesDoWorkspace).toBeNull();
  });

  it('abrirProjeto que rejeita também libera o botão', async () => {
    const falsa = fonteFalsa();
    falsa.fonte.abrirProjeto.mockRejectedValueOnce(new Error('canal caiu'));
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    await loja.abrirProjeto();
    expect(loja.obter().abrindo).toBe(false);
  });

  it('assinar avisa a cada mudança; sem mudança o retrato é o mesmo objeto (useSyncExternalStore)', async () => {
    const falsa = fonteFalsa();
    const loja = criarLoja(falsa.fonte);
    const ouvinte = vi.fn();
    const desfazer = loja.assinar(ouvinte);
    await loja.iniciar();
    const chamadas = ouvinte.mock.calls.length;
    expect(chamadas).toBeGreaterThan(0);
    expect(loja.obter()).toBe(loja.obter());
    falsa.novoAviso({ id: 'e', nivel: 'erro', texto: 'x' });
    expect(ouvinte).toHaveBeenCalledTimes(chamadas + 1);
    desfazer();
    falsa.novoAviso({ id: 'e2', nivel: 'erro', texto: 'y' });
    expect(ouvinte).toHaveBeenCalledTimes(chamadas + 1);
  });

  it('guardarFoco guarda a região e o elemento por projeto (R-06.9)', async () => {
    const loja = criarLoja(fonteFalsa().fonte);
    await loja.iniciar();
    loja.guardarFoco('a', { regiao: 'arvore', elemento: 'src' });
    loja.guardarFoco('b', { regiao: 'editor', elemento: null });
    expect(loja.obter().focoPorProjeto.get('a')).toEqual({ regiao: 'arvore', elemento: 'src' });
    expect(loja.obter().focoPorProjeto.get('b')).toEqual({ regiao: 'editor', elemento: null });
  });

  it('guardarFoco lembra o último elemento de cada região e o último lado da área principal, por projeto (R-06.13)', async () => {
    const loja = criarLoja(fonteFalsa().fonte);
    await loja.iniciar();
    loja.guardarFoco('a', { regiao: 'arvore', elemento: 'item:src' });
    loja.guardarFoco('a', { regiao: 'terminal', elemento: null });
    loja.guardarFoco('a', { regiao: 'editor', elemento: 'editor' });
    loja.guardarFoco('a', { regiao: 'arvore', elemento: 'item:docs' });
    loja.guardarFoco('b', { regiao: 'terminal', elemento: 't1' });
    expect(loja.obter().memoriaDeFoco.get('a')).toEqual({ porRegiao: { arvore: 'item:docs', terminal: null, editor: 'editor' }, lado: 'editor' });
    expect(loja.obter().memoriaDeFoco.get('b')).toEqual({ porRegiao: { terminal: 't1' }, lado: 'terminal' });
  });

  it('foco na barra de projetos não troca a região lembrada do projeto: clicar noutro projeto não apaga onde este estava (R-06.9)', async () => {
    const loja = criarLoja(fonteFalsa().fonte);
    await loja.iniciar();
    loja.guardarFoco('a', { regiao: 'arvore', elemento: 'item:src' });
    loja.guardarFoco('a', { regiao: 'barra-de-projetos', elemento: 'projeto:b' });
    expect(loja.obter().focoPorProjeto.get('a')).toEqual({ regiao: 'arvore', elemento: 'item:src' });
    expect(loja.obter().memoriaDeFoco.get('a')?.porRegiao['barra-de-projetos']).toBe('projeto:b');
  });

  it('guardarFoco igual ao último não muda o retrato', async () => {
    const loja = criarLoja(fonteFalsa().fonte);
    await loja.iniciar();
    loja.guardarFoco('a', { regiao: 'editor', elemento: 'editor' });
    const antes = loja.obter();
    loja.guardarFoco('a', { regiao: 'editor', elemento: 'editor' });
    expect(loja.obter()).toBe(antes);
  });

  it('encerrar desliga os eventos e os temporizadores', async () => {
    const falsa = fonteFalsa();
    const loja = criarLoja(falsa.fonte);
    await loja.iniciar();
    expect(falsa.ouvintes()).toBe(2);
    loja.encerrar();
    expect(falsa.ouvintes()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('nada vai para localStorage nem sessionStorage (D-049)', () => {
    for (const arquivo of ['loja.ts', 'usar-loja.ts', 'fonte.ts']) {
      const fonte = readFileSync(fileURLToPath(new URL(`./${arquivo}`, import.meta.url)), 'utf8');
      expect(fonte, arquivo).not.toMatch(/localStorage|sessionStorage|indexedDB/);
    }
  });
});
