// Detecção de "em execução" (D-112): o vigia pergunta ao Windows quais processos estão ligados ao console de cada shell
// observado, uma vez por segundo, pela lista de processos do console (`getConsoleProcessList` do binário pré-compilado
// do node-pty, que faz AttachConsole no console do shell, lê a lista e solta). "Em execução" = há no console algum PID
// além do próprio shell e do vigia (que aparece na lista por estar anexado durante a consulta).
// Limite declarado: programa que se desprende do console (console próprio, `detached`) não é visto.
// Cuidado medido: se o console fechar (pseudoterminal encerrado) no instante em que o vigia está anexado a ele, o Windows
// encerra o vigia junto (STATUS_CONTROL_C_EXIT). Por isso o supervisor manda `desobservar` e espera a confirmação antes de
// encerrar um terminal observado.
import { createRequire } from 'node:module';

/** PIDs ligados ao console do shell. Lança se não der para anexar (o shell já saiu, por exemplo). */
export type ListarDoConsole = (pidDoShell: number) => number[];

/** O shell está rodando algo: há no console um processo que não é ele nem quem consulta. */
export function emExecucao(lista: readonly number[], pidDoShell: number, pidProprio: number): boolean {
  return lista.some((pid) => pid !== pidDoShell && pid !== pidProprio);
}

/**
 * Carrega o `conpty_console_list.node` pré-compilado do node-pty pelo mesmo carregador que o node-pty usa (procura em
 * build/ e em prebuilds/win32-x64/). Nada é compilado (D-044) e não há dependência nova.
 */
export function carregarListaDoConsole(): ListarDoConsole {
  const carregar = createRequire(__filename);
  const utilitarios = carregar('node-pty/lib/utils') as {
    loadNativeModule(nome: string): { module: { getConsoleProcessList(pid: number): number[] } };
  };
  const { getConsoleProcessList } = utilitarios.loadNativeModule('conpty_console_list').module;
  return (pid) => getConsoleProcessList(pid);
}

export interface OpcoesDoObservador {
  listar: ListarDoConsole;
  /** Primeiro valor de cada shell observado e, depois, só as mudanças. */
  avisar: (pid: number, valor: boolean) => void;
  /** PID de quem consulta (aparece na lista durante a consulta). Padrão: process.pid. */
  pidProprio?: number;
  /** Padrão: 1000 ms (R-01.9: indicador em até 2 s). */
  intervaloMs?: number;
  /** Consultas seguidas que falham antes de deixar de observar (o shell sumiu). Padrão: 3. */
  falhasParaDesistir?: number;
  /** Chamado quando o observador desiste de um shell por falhas seguidas (quem pediu precisa saber: o indicador congelaria). */
  aoDesistir?: (pid: number) => void;
  /** Chamado quando muda o conjunto de PIDs do console além do shell e do vigia (ordenado, sem repetição); não repete o mesmo conjunto. */
  aoConsole?: (pid: number, pids: number[]) => void;
}

interface Observado {
  valor: boolean | undefined;
  /** Último conjunto avisado em `aoConsole` (vazio no início: o console parado não é novidade). */
  console: number[];
  falhas: number;
}

/** Observa os shells pedidos: consulta todos a cada intervalo, só enquanto houver algum observado. */
export class ObservadorDeDescendentes {
  private readonly observados = new Map<number, Observado>();
  private relogio: NodeJS.Timeout | undefined;
  private readonly pidProprio: number;
  private readonly intervaloMs: number;
  private readonly falhasParaDesistir: number;

  constructor(private readonly opcoes: OpcoesDoObservador) {
    this.pidProprio = opcoes.pidProprio ?? process.pid;
    this.intervaloMs = opcoes.intervaloMs ?? 1000;
    this.falhasParaDesistir = opcoes.falhasParaDesistir ?? 3;
  }

  get quantos(): number {
    return this.observados.size;
  }

  /** Passa a observar; o primeiro valor é avisado já (observar de novo repete o valor atual). */
  observar(pidDoShell: number): void {
    const observado: Observado = { valor: undefined, console: [], falhas: 0 };
    this.observados.set(pidDoShell, observado);
    this.consultar(pidDoShell, observado);
    this.relogio ??= setInterval(() => this.consultarTodos(), this.intervaloMs);
  }

  parar(pidDoShell: number): void {
    this.observados.delete(pidDoShell);
    if (this.observados.size === 0) this.desligar();
  }

  pararTudo(): void {
    this.observados.clear();
    this.desligar();
  }

  private desligar(): void {
    if (this.relogio) clearInterval(this.relogio);
    this.relogio = undefined;
  }

  private consultarTodos(): void {
    for (const [pid, observado] of [...this.observados]) this.consultar(pid, observado);
  }

  private consultar(pid: number, observado: Observado): void {
    let lista: number[];
    try {
      lista = this.opcoes.listar(pid);
    } catch {
      // Shell saindo ou já morto: sem aviso; depois de algumas falhas seguidas, deixa de observar.
      if (++observado.falhas >= this.falhasParaDesistir && this.observados.get(pid) === observado) {
        this.parar(pid);
        this.opcoes.aoDesistir?.(pid);
      }
      return;
    }
    observado.falhas = 0;
    const valor = emExecucao(lista, pid, this.pidProprio);
    if (valor !== observado.valor) {
      observado.valor = valor;
      this.opcoes.avisar(pid, valor);
    }
    const outros = [...new Set(lista.filter((outro) => outro !== pid && outro !== this.pidProprio))].sort((a, b) => a - b);
    if (outros.length === observado.console.length && outros.every((outro, i) => outro === observado.console[i])) return;
    observado.console = outros;
    this.opcoes.aoConsole?.(pid, outros);
  }
}

/** Processo do console com a criação em ms (a mesma fotografia que confere os shells). */
export interface ProcessoDoConsole {
  pid: number;
  criado: number;
}

const JANELA_DE_JUNTAR_MS = 200;
const INTERVALO_DE_FOTOGRAFIA_MS = 1000;

export type EventoDoVigia = Record<string, string | number | boolean | ProcessoDoConsole[]>;

/**
 * Por que o vigia deixou de observar sem pedido (`observacao-parou`). O supervisor (src/principal/terminais/observacao.ts)
 * repete esta lista: `nao-conferido` ganha a nova tentativa com atraso; os outros, a nova tentativa na hora.
 * - `lista-indisponivel`: o binário da lista do console não carregou;
 * - `consulta-falhou`: consultas seguidas falharam (o shell sumiu);
 * - `nao-conferido`: o shell não estava registrado com data de criação conferida, ou havia varredura em curso.
 */
export type MotivoDaParada = 'lista-indisponivel' | 'consulta-falhou' | 'nao-conferido';

export interface DependenciasDoControle {
  /** Espera a data de criação do PID ser conferida; true só se é um shell registrado com data conferida. */
  conferir(pid: number): Promise<boolean>;
  /** Cria o observador na primeira vez que alguém é observado; null se o binário da lista do console não carregar. */
  criarObservador(opcoes: Pick<OpcoesDoObservador, 'avisar' | 'aoDesistir' | 'aoConsole'>): ObservadorDeDescendentes | null;
  /** Uma linha de evento para o principal. */
  avisar(evento: EventoDoVigia): void;
  /** Data de criação (ms) de cada PID, numa fotografia nova; PID que já não existe fica de fora. `undefined` se a fotografia falhar. */
  criados?(pids: number[]): Promise<ProcessoDoConsole[] | undefined>;
}

/**
 * As mensagens `observar` e `desobservar` do vigia. Eventos produzidos:
 * - `{t:'em-execucao', pid, valor}`: primeiro valor e cada mudança;
 * - `{t:'console', pid, processos:[{pid, criado}]}`: só quando muda o conjunto de PIDs do console além do shell e do vigia
 *   (inclusive para vazio), com a criação de cada um em ms; o principal usa isso para achar a sessão do Claude (D-311);
 * - `{t:'desobservado', pid}`: resposta a `desobservar` (sempre, mesmo de PID nunca observado). Quando sai, o vigia não
 *   está nem volta a ficar anexado àquele console (a consulta é síncrona e o vigia tem uma thread só);
 * - `{t:'observacao-parou', pid, motivo}`: o vigia deixou de observar sem ninguém pedir (consultas falhando, o binário
 *   não carregou, ou o pedido não passou na conferência), para o supervisor decidir se pede de novo ou limpa o indicador.
 *   `motivo` é um `MotivoDaParada`.
 */
export class ControleDeObservacao {
  /** Pedidos em vigor: um `desobservar` que chega enquanto a data é conferida cancela o pedido. */
  private readonly pedidos = new Set<number>();
  private observador: ObservadorDeDescendentes | null | undefined;
  /** Mudanças de console esperando fotografia (a mais nova de cada shell): uma fotografia só atende todos, no máximo uma por segundo. */
  private readonly pendentesDeConsole = new Map<number, number[]>();
  private relogioDaFotografia: NodeJS.Timeout | undefined;
  private ultimaFotografia = Number.NEGATIVE_INFINITY;

  constructor(private readonly dependencias: DependenciasDoControle) {}

  get pedidosEmVigor(): number {
    return this.pedidos.size;
  }

  async observar(pidDoShell: number): Promise<void> {
    this.pedidos.add(pidDoShell);
    const conferido = await this.dependencias.conferir(pidDoShell);
    if (!this.pedidos.has(pidDoShell)) return;
    if (!conferido) {
      // Nunca se observa PID sem data conferida, mas o pedido não some calado: sem o aviso, o indicador nunca apareceria e
      // ninguém pediria de novo (o supervisor tenta mais uma vez, com atraso, D-116).
      this.pedidos.delete(pidDoShell);
      this.avisarParada(pidDoShell, 'nao-conferido');
      return;
    }
    const observador = this.obterObservador();
    if (!observador) {
      this.pedidos.delete(pidDoShell);
      this.avisarParada(pidDoShell, 'lista-indisponivel');
      return;
    }
    observador.observar(pidDoShell);
  }

  /** Para de observar. `responder`: confirma com `desobservado` (o supervisor espera isso antes de fechar o console). */
  desobservar(pid: number, responder: boolean): void {
    this.pedidos.delete(pid);
    this.pendentesDeConsole.delete(pid);
    this.observador?.parar(pid);
    if (responder) this.dependencias.avisar({ t: 'desobservado', pid });
  }

  pararTudo(): void {
    this.pedidos.clear();
    this.pendentesDeConsole.clear();
    clearTimeout(this.relogioDaFotografia);
    this.relogioDaFotografia = undefined;
    this.observador?.pararTudo();
  }

  private pedirConsole(pid: number, pids: number[]): void {
    this.pendentesDeConsole.set(pid, pids);
    this.agendarFotografia();
  }

  /** Junta as mudanças que chegam juntas (janela curta) e nunca fotografa mais de uma vez por segundo. */
  private agendarFotografia(): void {
    if (this.relogioDaFotografia) return;
    const espera = Math.max(JANELA_DE_JUNTAR_MS, this.ultimaFotografia + INTERVALO_DE_FOTOGRAFIA_MS - Date.now());
    this.relogioDaFotografia = setTimeout(() => {
      this.relogioDaFotografia = undefined;
      void this.fotografarPendentes();
    }, espera);
  }

  private async fotografarPendentes(): Promise<void> {
    const lote = new Map(this.pendentesDeConsole);
    this.pendentesDeConsole.clear();
    const pids = [...new Set([...lote.values()].flat())];
    let criados: ProcessoDoConsole[] | undefined = [];
    if (pids.length > 0) {
      this.ultimaFotografia = Date.now();
      criados = await this.dependencias.criados?.(pids);
    }
    for (const [shell, doConsole] of lote) {
      // Fotografia falha: tenta de novo no tique seguinte (conjunto estável não gera outra mudança). Quem mudou de novo no meio
      // já está na fila com o conjunto mais novo, e esse não é sobrescrito.
      if (criados === undefined) {
        if (this.pedidos.has(shell) && !this.pendentesDeConsole.has(shell)) this.pendentesDeConsole.set(shell, doConsole);
        continue;
      }
      if (!this.pedidos.has(shell) || this.pendentesDeConsole.has(shell)) continue;
      this.dependencias.avisar({ t: 'console', pid: shell, processos: criados.filter((processo) => doConsole.includes(processo.pid)) });
    }
    if (this.pendentesDeConsole.size > 0) this.agendarFotografia();
  }

  private avisarParada(pid: number, motivo: MotivoDaParada): void {
    this.dependencias.avisar({ t: 'observacao-parou', pid, motivo });
  }

  private obterObservador(): ObservadorDeDescendentes | null {
    if (this.observador !== undefined) return this.observador;
    try {
      this.observador = this.dependencias.criarObservador({
        avisar: (pid, valor) => this.dependencias.avisar({ t: 'em-execucao', pid, valor }),
        aoConsole: (pid, pids) => this.pedirConsole(pid, pids),
        aoDesistir: (pid) => {
          this.pedidos.delete(pid);
          this.avisarParada(pid, 'consulta-falhou');
        },
      });
    } catch {
      this.observador = null;
    }
    if (this.observador === null) this.dependencias.avisar({ t: 'falha', motivo: 'lista do console indisponível', alvo: 'observar' });
    return this.observador;
  }
}
