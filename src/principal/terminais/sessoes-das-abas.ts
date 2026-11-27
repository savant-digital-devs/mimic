// Sessão do Claude Code de cada aba (D-308, D-311): a cada segundo relê o arquivo de sessão de cada PID do console do shell
// da aba. Arquivo ausente ou ilegível não muda nada; a sessão só é limpa 3 s depois de o PID dono sair do console, e nunca
// depois de `congelar()` (o fechamento do Mimic encerra os shells, e o estado de antes tem de ir intacto para o disco).
// O uuid da sessão nunca vai ao log (R-19.10).
import type { SessaoLida } from '../arquivos/sessoes-do-claude';

export interface ProcessoDoConsole {
  pid: number;
  /** Criação do processo, em ms (a mesma fotografia do vigia). */
  criado: number;
}

export interface DependenciasDasSessoes {
  ler(pid: number, criado: number): Promise<SessaoLida>;
  agora(): number;
  /** Liga o tique periódico; devolve quem o desliga. */
  relogio(tique: () => void, intervaloMs: number): () => void;
}

interface Aba {
  processos: ProcessoDoConsole[];
  sessao: string | null;
  /** PID de onde a sessão foi lida. */
  dono: number | null;
  /** Desde quando o dono não está no console. */
  donoSaiuEm: number | null;
  /** A aba caiu (shell saiu, processo de terminais caiu): o que está guardado fica como está. */
  congelada: boolean;
}

const INTERVALO_MS = 1000;
const PRAZO_DE_LIMPAR_MS = 3000;

export class SessoesDasAbas {
  private readonly abas = new Map<string, Aba>();
  private readonly ouvintes: ((terminalId: string, sessao: string | null) => void)[] = [];
  private desligar: (() => void) | undefined;
  private congelada = false;

  constructor(private readonly dependencias: DependenciasDasSessoes) {}

  aoMudar(ouvinte: (terminalId: string, sessao: string | null) => void): void {
    this.ouvintes.push(ouvinte);
  }

  sessao(terminalId: string): string | null {
    return this.abas.get(terminalId)?.sessao ?? null;
  }

  /** A lista atual de processos do console do shell da aba (sem o shell e sem o vigia). */
  console(terminalId: string, processos: readonly ProcessoDoConsole[]): void {
    if (this.congelada) return;
    const aba = this.abas.get(terminalId) ?? { processos: [], sessao: null, dono: null, donoSaiuEm: null, congelada: false };
    this.abas.set(terminalId, aba);
    if (aba.congelada) return;
    aba.processos = processos.map(({ pid, criado }) => ({ pid, criado }));
    this.conferirDono(terminalId, aba);
    this.ligar();
  }

  /**
   * A aba recriada na partida já começa com a sessão guardada (R-19.6): o Claude retomado leva um instante para regravar o
   * arquivo, e a sessão que espera o botão tem de continuar guardada. Sem dono conhecido, nada a limpa até um arquivo valer.
   */
  semear(terminalId: string, sessao: string): void {
    if (this.congelada) return;
    this.abas.set(terminalId, { processos: [], sessao, dono: null, donoSaiuEm: null, congelada: false });
  }

  /** Esquece a aba (fechada). */
  esquecer(terminalId: string): void {
    this.abas.delete(terminalId);
  }

  /** A aba caiu sem o usuário pedir (R-19.4): a sessão guardada fica; só o fechamento da aba a esquece. */
  congelarAba(terminalId: string): void {
    const aba = this.abas.get(terminalId);
    if (aba) aba.congelada = true;
  }

  /** Daqui em diante nada muda: o estado de agora é o que vai para o disco. */
  congelar(): void {
    this.congelada = true;
    this.desligar?.();
    this.desligar = undefined;
  }

  async tique(): Promise<void> {
    if (this.congelada) return;
    await Promise.all([...this.abas].map(([id, aba]) => this.reler(id, aba)));
    if (this.congelada) return;
    for (const [id, aba] of this.abas) this.conferirDono(id, aba);
  }

  private async reler(id: string, aba: Aba): Promise<void> {
    if (aba.congelada) return;
    const consultados = aba.processos;
    const lidos = await Promise.all(consultados.map(async (processo) => ({ processo, lida: await this.dependencias.ler(processo.pid, processo.criado) })));
    if (this.congelada || aba.congelada || this.abas.get(id) !== aba) return;
    let escolhido: { pid: number; criado: number; sessionId: string } | undefined;
    for (const { processo, lida } of lidos) {
      if (typeof lida === 'string') continue;
      if (!escolhido || processo.criado > escolhido.criado) escolhido = { pid: processo.pid, criado: processo.criado, sessionId: lida.sessionId };
    }
    if (!escolhido) return;
    aba.dono = escolhido.pid;
    aba.donoSaiuEm = aba.processos.some((processo) => processo.pid === escolhido.pid) ? null : this.dependencias.agora();
    if (aba.sessao !== escolhido.sessionId) {
      aba.sessao = escolhido.sessionId;
      this.avisar(id, aba.sessao);
    }
  }

  /** Marca quando o dono saiu do console e limpa a sessão 3 s depois. */
  private conferirDono(id: string, aba: Aba): void {
    if (this.congelada || aba.congelada || aba.sessao === null || aba.dono === null) return;
    if (aba.processos.some((processo) => processo.pid === aba.dono)) {
      aba.donoSaiuEm = null;
      return;
    }
    aba.donoSaiuEm ??= this.dependencias.agora();
    if (this.dependencias.agora() - aba.donoSaiuEm < PRAZO_DE_LIMPAR_MS) return;
    aba.sessao = null;
    aba.dono = null;
    aba.donoSaiuEm = null;
    this.avisar(id, null);
  }

  private ligar(): void {
    if (this.desligar || this.congelada) return;
    this.desligar = this.dependencias.relogio(() => void this.tique(), INTERVALO_MS);
  }

  private avisar(id: string, sessao: string | null): void {
    for (const ouvinte of this.ouvintes) ouvinte(id, sessao);
  }
}
