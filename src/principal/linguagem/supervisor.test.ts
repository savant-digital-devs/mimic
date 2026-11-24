import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ArquivosDaLinguagem } from '../arquivos/servidores-de-linguagem';
import { criarDesenquadrador, enquadrar } from './enquadramento';
import type { DefinicaoDeServidor } from './inventario';
import type { BordasDoProcesso, FilhoDoServidor } from './processo';
import { criarSupervisorDeServidores, ESPERA_MAXIMA_DO_CARREGAMENTO_MS, type InstanciaDeServidor, type OuvintesDoSupervisor } from './supervisor';

// D-256: o estado "carregando" do servidor que avisa o carregamento do projeto. O processo é de mentira (as bordas do
// processo trocadas), falando o protocolo pela entrada e saída padrão como o `typescript-language-server`.

type Mensagem = { id?: number | string; method?: string; params?: unknown; result?: unknown };

const ARQUIVOS: ArquivosDaLinguagem = { pasta: 'C:\\mimic\\linguagem', node: 'C:\\mimic\\linguagem\\node.exe', servidores: {}, terceiros: {} };

const definicao = (extra: Partial<DefinicaoDeServidor> = {}): DefinicaoDeServidor => ({
  id: 'ts',
  nome: 'TypeScript e JavaScript',
  origem: 'ts',
  linguagens: ['typescript'],
  escopo: 'projeto',
  exigeConfianca: false,
  gatilhosDeSugestao: ['.'],
  tetoDeMemoriaBytes: 1_000_000_000,
  comando: () => ({ executavel: 'C:\\mimic\\linguagem\\node.exe', args: [] }),
  configuracao: () => null,
  ...extra,
});

/**
 * Um servidor de mentira: cada início sobe um processo novo, que guarda o que recebe, responde ao `initialize`, ao `hover` e
 * ao `shutdown`, e sai no `exit`. `mandar` fala pelo processo mais recente.
 */
function servidorDeMentira() {
  const recebidas: Mensagem[] = [];
  let mandar: (mensagem: object) => void = () => undefined;
  let inicios = 0;
  const subir = (): FilhoDoServidor => {
    inicios++;
    const entrada = new PassThrough();
    const saida = new PassThrough();
    let aoSair: ((codigo: number | null) => void) | undefined;
    const escrever = (mensagem: object): void => void saida.write(enquadrar(JSON.stringify({ jsonrpc: '2.0', ...mensagem })));
    mandar = escrever;
    const desenquadrador = criarDesenquadrador(
      (texto) => {
        const mensagem = JSON.parse(texto) as Mensagem;
        recebidas.push(mensagem);
        if (mensagem.method === 'initialize') escrever({ id: mensagem.id, result: { capabilities: { hoverProvider: true } } });
        else if (mensagem.method === 'textDocument/hover' || mensagem.method === 'shutdown') escrever({ id: mensagem.id, result: null });
        else if (mensagem.method === 'exit') setImmediate(() => aoSair?.(0));
      },
      () => undefined,
    );
    entrada.on('data', (pedaco: Buffer) => desenquadrador.receber(pedaco));
    const filho: FilhoDoServidor = {
      pid: 4242,
      stdin: entrada,
      stdout: saida,
      kill: () => {
        setImmediate(() => aoSair?.(1));
        return true;
      },
      on: ((evento: string, ouvinte: (codigo: number | null) => void) => {
        if (evento === 'exit') aoSair = ouvinte;
        return filho;
      }) as FilhoDoServidor['on'],
    };
    return filho;
  };
  const bordas: BordasDoProcesso = { subir, matar: (filho) => void filho.kill() };
  return { bordas, recebidas, mandar: (mensagem: object) => mandar(mensagem), inicios: () => inicios };
}

function montar(def: DefinicaoDeServidor, documentos = 1) {
  const servidor = servidorDeMentira();
  const supervisor = criarSupervisorDeServidores({
    definicoes: [def],
    verificar: () => Promise.resolve({ ok: true, arquivos: ARQUIVOS }),
    raizDoProjeto: () => 'C:\\projetos\\api',
    versao: '0.0.0-teste',
    bordas: servidor.bordas,
    medirMemoria: () => Promise.resolve(new Map()),
    ambienteBase: () => ({}),
  });
  const avisos: string[] = [];
  const estados: string[] = [];
  const ouvintes: OuvintesDoSupervisor = {
    aoPronto: () => undefined,
    aoMudarEstado: () => void estados.push(estadoDoTs()),
    aoAviso: (_instancia, metodo) => void avisos.push(metodo),
    aoPedido: () => null,
    documentosDe: () => documentos,
  };
  supervisor.ligar(ouvintes);
  const estadoDoTs = (): string => supervisor.estadoPara('p1')[0]!.estado;
  const instancia: InstanciaDeServidor = supervisor.instanciasPara('p1', 'typescript')[0]!;
  return { servidor, supervisor, instancia, avisos, estados, estadoDoTs };
}

async function ficarPronto(instancia: InstanciaDeServidor): Promise<void> {
  instancia.garantir();
  await vi.waitFor(() => expect(instancia.estado()).toBe('pronto'));
}

/** Espera o principal ler o que o servidor de mentira mandou. */
const depois = (): Promise<void> => new Promise((resolver) => setImmediate(resolver));

const progresso = (token: string, kind: 'begin' | 'report' | 'end') => ({
  method: '$/progress',
  params: { token, value: kind === 'begin' ? { kind, title: 'Initializing JS/TS language features…' } : { kind } },
});

afterEach(() => {
  vi.useRealTimers();
});

describe('supervisor: "carregando" do servidor que avisa o carregamento do projeto (D-256)', () => {
  it('declara o progresso de trabalho só ao servidor com `avisaCarregamento`', async () => {
    const com = montar(definicao({ avisaCarregamento: true }));
    await ficarPronto(com.instancia);
    const sem = montar(definicao());
    await ficarPronto(sem.instancia);
    const janela = (recebidas: Mensagem[]) => (recebidas.find((m) => m.method === 'initialize')?.params as { capabilities: { window: { workDoneProgress: boolean } } }).capabilities.window;
    expect(janela(com.servidor.recebidas).workDoneProgress).toBe(true);
    expect(janela(sem.servidor.recebidas).workDoneProgress).toBe(false);
    await Promise.all([com.supervisor.encerrar(), sem.supervisor.encerrar()]);
  });

  it('com documento à espera, sai de "iniciando" direto para "carregando" e fica nele até o fim do progresso', async () => {
    const { servidor, supervisor, instancia, avisos, estados, estadoDoTs } = montar(definicao({ avisaCarregamento: true }));
    await ficarPronto(instancia);
    // Sem um "pronto" de passagem: a interface pediria as sugestões de novo antes da hora.
    expect(estados).not.toContain('pronto');
    expect(estadoDoTs()).toBe('carregando');
    // Por dentro continua pronto: os pedidos seguem para o servidor, que responde quando terminar de carregar.
    expect(instancia.capacidades()).not.toBeNull();

    servidor.mandar(progresso('t1', 'begin'));
    servidor.mandar(progresso('t1', 'report'));
    await depois();
    expect(estadoDoTs()).toBe('carregando');
    servidor.mandar(progresso('t1', 'end'));
    await depois();
    expect(estadoDoTs()).toBe('pronto');
    expect(estados.at(-1)).toBe('pronto');
    // O progresso fica no supervisor: o intermediário nunca o recebe (nem o título, que é texto do servidor).
    expect(avisos).not.toContain('$/progress');
    await supervisor.encerrar();
  });

  it('um carregamento novo depois de pronto (outro tsconfig) volta a "carregando" até terminar', async () => {
    const { servidor, supervisor, instancia, estadoDoTs } = montar(definicao({ avisaCarregamento: true }));
    await ficarPronto(instancia);
    servidor.mandar(progresso('t1', 'begin'));
    servidor.mandar(progresso('t1', 'end'));
    await depois();
    expect(estadoDoTs()).toBe('pronto');
    servidor.mandar(progresso('t2', 'begin'));
    await depois();
    expect(estadoDoTs()).toBe('carregando');
    servidor.mandar(progresso('t2', 'end'));
    await depois();
    expect(estadoDoTs()).toBe('pronto');
    await supervisor.encerrar();
  });

  it('sem progresso, os primeiros problemas publicados encerram o "carregando" (e seguem para o intermediário)', async () => {
    const { servidor, supervisor, instancia, avisos, estadoDoTs } = montar(definicao({ avisaCarregamento: true }));
    await ficarPronto(instancia);
    expect(estadoDoTs()).toBe('carregando');
    servidor.mandar({ method: 'textDocument/publishDiagnostics', params: { uri: 'file:///c%3A/projetos/api/a.ts', diagnostics: [] } });
    await depois();
    expect(estadoDoTs()).toBe('pronto');
    expect(avisos).toContain('textDocument/publishDiagnostics');
    await supervisor.encerrar();
  });

  it('sem progresso, a primeira resposta a um pedido encerra o "carregando"', async () => {
    const { supervisor, instancia, estadoDoTs } = montar(definicao({ avisaCarregamento: true }));
    await ficarPronto(instancia);
    await instancia.pedir('textDocument/hover', {}, { prazoMs: 1_000 });
    await depois();
    expect(estadoDoTs()).toBe('pronto');
    await supervisor.encerrar();
  });

  it('sem documento nenhum, fica "pronto"; o primeiro documento aberto liga o "carregando"', async () => {
    const { supervisor, instancia, estadoDoTs } = montar(definicao({ avisaCarregamento: true }), 0);
    await ficarPronto(instancia);
    expect(estadoDoTs()).toBe('pronto');
    instancia.avisar('textDocument/didOpen', { textDocument: { uri: 'file:///c%3A/projetos/api/a.ts', languageId: 'typescript', version: 1, text: '' } });
    expect(estadoDoTs()).toBe('carregando');
    await supervisor.encerrar();
  });

  it('servidor que não dá sinal nenhum sai do "carregando" sozinho depois da espera máxima', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const { supervisor, instancia, estadoDoTs } = montar(definicao({ avisaCarregamento: true }));
    instancia.garantir();
    // Sem `vi.waitFor`: com o relógio de mentira ele adianta o tempo enquanto espera.
    for (let i = 0; i < 100 && instancia.estado() !== 'pronto'; i++) await depois();
    expect(estadoDoTs()).toBe('carregando');
    vi.advanceTimersByTime(ESPERA_MAXIMA_DO_CARREGAMENTO_MS - 1);
    expect(estadoDoTs()).toBe('carregando');
    vi.advanceTimersByTime(1);
    expect(estadoDoTs()).toBe('pronto');
    vi.useRealTimers();
    await supervisor.encerrar();
  });

  it('progresso com token fora do formato não conta; servidor sem `avisaCarregamento` nunca fica "carregando"', async () => {
    const com = montar(definicao({ avisaCarregamento: true }));
    await ficarPronto(com.instancia);
    com.servidor.mandar({ method: 'textDocument/publishDiagnostics', params: { uri: 'file:///x', diagnostics: [] } });
    com.servidor.mandar({ method: '$/progress', params: { token: { objeto: true }, value: { kind: 'begin' } } });
    com.servidor.mandar({ method: '$/progress', params: { token: 'x'.repeat(201), value: { kind: 'begin' } } });
    await depois();
    expect(com.estadoDoTs()).toBe('pronto');

    const sem = montar(definicao());
    await ficarPronto(sem.instancia);
    sem.servidor.mandar(progresso('t1', 'begin'));
    await depois();
    expect(sem.estadoDoTs()).toBe('pronto');
    await Promise.all([com.supervisor.encerrar(), sem.supervisor.encerrar()]);
  });

  it('reiniciado no meio do carregamento: o processo novo não herda o trabalho que o anterior não terminou', async () => {
    const { servidor, supervisor, instancia, estadoDoTs } = montar(definicao({ avisaCarregamento: true }));
    await ficarPronto(instancia);
    servidor.mandar(progresso('t1', 'begin'));
    await depois();
    expect(supervisor.reiniciar('p1', 'ts')).toBe(true);
    await vi.waitFor(() => expect(servidor.inicios()).toBe(2));
    await vi.waitFor(() => expect(instancia.estado()).toBe('pronto'));
    expect(estadoDoTs()).toBe('carregando');
    // O processo novo dá o primeiro sinal; o `t1` do anterior (que nunca terminou) não segura o "carregando".
    servidor.mandar({ method: 'textDocument/publishDiagnostics', params: { uri: 'file:///x', diagnostics: [] } });
    await depois();
    expect(estadoDoTs()).toBe('pronto');
    await supervisor.encerrar();
  });
});
