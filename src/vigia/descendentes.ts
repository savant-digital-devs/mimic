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
}

interface Observado {
  valor: boolean | undefined;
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
    const observado: Observado = { valor: undefined, falhas: 0 };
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
      if (++observado.falhas >= this.falhasParaDesistir) this.parar(pid);
      return;
    }
    observado.falhas = 0;
    const valor = emExecucao(lista, pid, this.pidProprio);
    if (valor === observado.valor) return;
    observado.valor = valor;
    this.opcoes.avisar(pid, valor);
  }
}
