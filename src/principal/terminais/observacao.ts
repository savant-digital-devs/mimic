// Lado do supervisor da observação de "em execução" (D-112, D-116): quais terminais o vigia observa, repasse dos avisos,
// o handshake desobservar/desobservado antes de fechar um console observado e a reação quando o vigia para sozinho.
import type { EstadoTerminal } from '../../terminais/maquina-estados';

export interface TerminalObservavel {
  pid?: number;
  estado: EstadoTerminal;
}

export interface DependenciasDaObservacao {
  /** Uma linha para o vigia. */
  enviar(mensagem: Record<string, string | number>): void;
  /** O vigia está de pé para receber e responder. */
  vigiaLigado(): boolean;
  terminal(id: string): TerminalObservavel | undefined;
  log(codigo: string): void;
  /** Padrão: 1000 ms. */
  prazoDeDesobservarMs?: number;
  /** Espera antes de pedir de novo um `observar` recusado por `nao-conferido`. Padrão: 500 ms. */
  atrasoDeNovaTentativaMs?: number;
}

/**
 * Motivos de `observacao-parou`; repete `MotivoDaParada` de src/vigia/descendentes.ts (o vigia é outro processo e outro
 * pacote). Motivo desconhecido é tratado como os de nova tentativa na hora.
 */
export type MotivoDaParada = 'lista-indisponivel' | 'consulta-falhou' | 'nao-conferido';

const PRAZO_DE_DESOBSERVAR_MS = 1000;
/**
 * `nao-conferido` sai quando o vigia ainda não tinha o shell registrado com data conferida ou estava varrendo. Pedir de novo
 * na hora cairia na mesma situação (a fotografia de datas e a varredura levam de centenas de ms a segundos); meio segundo dá
 * tempo à fotografia em curso. Se ainda assim não passar, o segundo aviso limpa o indicador (uma tentativa só).
 */
const ATRASO_DE_NOVA_TENTATIVA_MS = 500;

export class ObservacaoDosTerminais {
  private readonly observados = new Set<string>();
  /** Terminais que já tiveram um "observar de novo" depois de o vigia parar sozinho, sem aviso bom desde então. */
  private readonly tentouDeNovo = new Set<string>();
  private readonly ouvintes: ((terminalId: string, valor: boolean) => void)[] = [];
  private readonly ouvintesDoConsole: ((terminalId: string, processos: { pid: number; criado: number }[]) => void)[] = [];
  /** PID -> quem espera o vigia confirmar que deixou de consultar aquele console. */
  private readonly esperando = new Map<number, (() => void)[]>();
  /** Novas tentativas agendadas (motivo `nao-conferido`), por terminal. */
  private readonly agendadas = new Map<string, NodeJS.Timeout>();

  constructor(private readonly dependencias: DependenciasDaObservacao) {}

  aoEmExecucao(ouvinte: (terminalId: string, valor: boolean) => void): void {
    this.ouvintes.push(ouvinte);
  }

  /** Os processos do console do shell de um terminal observado mudaram (com a criação de cada um, em ms). */
  aoConsole(ouvinte: (terminalId: string, processos: { pid: number; criado: number }[]) => void): void {
    this.ouvintesDoConsole.push(ouvinte);
  }

  /**
   * Pede ao vigia para observar o terminal; só terminal vivo com PID. Já observado: nada (o reenvio é de `reenviar`), salvo
   * durante a espera de uma nova tentativa (o vigia não o observa agora): aí pede na hora e cancela a agendada.
   */
  observar(id: string): void {
    const terminal = this.dependencias.terminal(id);
    if (!terminal || terminal.pid === undefined || terminal.estado !== 'vivo') return;
    if (this.observados.has(id) && !this.agendadas.has(id)) return;
    this.observados.add(id);
    this.tentouDeNovo.delete(id);
    this.cancelarAgendada(id);
    this.dependencias.enviar({ t: 'observar', pid: terminal.pid });
  }

  /**
   * Chamado antes de fechar o pseudoterminal: fechar o console com o vigia anexado a ele encerra o vigia junto
   * (0xC000013A, D-116). Se o terminal é observado, manda `desobservar` e espera `desobservado`, o vigia cair ou o prazo.
   */
  antesDeEncerrar(id: string): Promise<void> {
    const pid = this.dependencias.terminal(id)?.pid;
    const observado = this.observados.delete(id);
    this.tentouDeNovo.delete(id);
    this.cancelarAgendada(id);
    if (!observado || pid === undefined || !this.dependencias.vigiaLigado()) return Promise.resolve();
    return new Promise<void>((resolver) => {
      const limite = setTimeout(() => {
        this.dependencias.log('vigia.desobservar-sem-confirmacao');
        concluir();
      }, this.dependencias.prazoDeDesobservarMs ?? PRAZO_DE_DESOBSERVAR_MS);
      const concluir = (): void => {
        clearTimeout(limite);
        resolver();
      };
      const lista = this.esperando.get(pid) ?? [];
      lista.push(concluir);
      this.esperando.set(pid, lista);
      this.dependencias.enviar({ t: 'desobservar', pid });
    });
  }

  /** Eventos do vigia que dizem respeito à observação; os demais são ignorados aqui. */
  aoEvento(evento: { t?: unknown; pid?: unknown; valor?: unknown; motivo?: unknown; processos?: unknown }): void {
    if (typeof evento.pid !== 'number') return;
    const pid = evento.pid;
    if (evento.t === 'em-execucao' && typeof evento.valor === 'boolean') {
      for (const id of this.observadosVivosDoPid(pid)) {
        this.tentouDeNovo.delete(id);
        this.notificar(id, evento.valor);
      }
    } else if (evento.t === 'console' && Array.isArray(evento.processos)) {
      const processos = evento.processos.filter(
        (p): p is { pid: number; criado: number } => typeof p === 'object' && p !== null && Number.isInteger((p as { pid?: unknown }).pid) && Number.isFinite((p as { criado?: unknown }).criado),
      );
      for (const id of this.observadosVivosDoPid(pid)) for (const ouvinte of this.ouvintesDoConsole) ouvinte(id, processos);
    } else if (evento.t === 'desobservado') {
      for (const concluir of this.esperando.get(pid) ?? []) concluir();
      this.esperando.delete(pid);
    } else if (evento.t === 'observacao-parou') {
      this.aoPararSozinho(pid, evento.motivo === 'nao-conferido' ? 'nao-conferido' : undefined);
    }
  }

  /** O vigia caiu: não está anexado a console nenhum, quem esperava confirmação segue. */
  vigiaCaiu(): void {
    for (const lista of this.esperando.values()) for (const concluir of lista) concluir();
    this.esperando.clear();
  }

  /** Vigia religado: pede de novo a observação dos terminais observados que seguem vivos. */
  reenviar(): void {
    for (const id of this.observados) {
      const terminal = this.dependencias.terminal(id);
      if (terminal?.pid !== undefined && terminal.estado === 'vivo') this.dependencias.enviar({ t: 'observar', pid: terminal.pid });
    }
  }

  aoTerminalSair(id: string): void {
    this.observados.delete(id);
    this.tentouDeNovo.delete(id);
    this.cancelarAgendada(id);
  }

  /** O processo de terminais caiu: todo terminal falhou, nenhum é observado. */
  esquecerTudo(): void {
    this.observados.clear();
    this.tentouDeNovo.clear();
    for (const relogio of this.agendadas.values()) clearTimeout(relogio);
    this.agendadas.clear();
  }

  /**
   * O vigia deixou de observar sem pedido: tenta de novo uma vez se o terminal está vivo (com atraso se o pedido não passou
   * na conferência); senão limpa o indicador.
   */
  private aoPararSozinho(pid: number, motivo: MotivoDaParada | undefined): void {
    for (const id of [...this.observados]) {
      const terminal = this.dependencias.terminal(id);
      if (terminal?.pid !== pid) continue;
      if (terminal.estado === 'vivo' && !this.tentouDeNovo.has(id)) {
        this.tentouDeNovo.add(id);
        if (motivo === 'nao-conferido') this.agendarNovaTentativa(id, pid);
        else this.dependencias.enviar({ t: 'observar', pid });
        continue;
      }
      this.desistir(id);
    }
  }

  /** Pede de novo depois do atraso, se o terminal segue observado, vivo e com o mesmo PID. */
  private agendarNovaTentativa(id: string, pid: number): void {
    this.cancelarAgendada(id);
    const relogio = setTimeout(() => {
      this.agendadas.delete(id);
      if (!this.observados.has(id)) return;
      const terminal = this.dependencias.terminal(id);
      if (terminal?.pid === pid && terminal.estado === 'vivo') this.dependencias.enviar({ t: 'observar', pid });
      else this.desistir(id);
    }, this.dependencias.atrasoDeNovaTentativaMs ?? ATRASO_DE_NOVA_TENTATIVA_MS);
    relogio.unref?.();
    this.agendadas.set(id, relogio);
  }

  private cancelarAgendada(id: string): void {
    const relogio = this.agendadas.get(id);
    if (relogio === undefined) return;
    clearTimeout(relogio);
    this.agendadas.delete(id);
  }

  /** Deixa de observar o terminal e limpa o indicador. */
  private desistir(id: string): void {
    this.observados.delete(id);
    this.tentouDeNovo.delete(id);
    this.cancelarAgendada(id);
    this.notificar(id, false);
  }

  private observadosVivosDoPid(pid: number): string[] {
    return [...this.observados].filter((id) => {
      const terminal = this.dependencias.terminal(id);
      return terminal?.pid === pid && terminal.estado === 'vivo';
    });
  }

  private notificar(id: string, valor: boolean): void {
    for (const ouvinte of this.ouvintes) ouvinte(id, valor);
  }
}
