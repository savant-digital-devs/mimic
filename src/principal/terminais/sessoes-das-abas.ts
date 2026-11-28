// Sessão do Claude Code de cada aba (D-308, D-311): a cada segundo relê o arquivo de sessão de cada PID do console do shell
// da aba. Arquivo ausente ou ilegível não muda nada; a sessão só é limpa 3 s depois de o PID dono sair do console, e nunca
// depois de `congelar()` (o fechamento do Mimic encerra os shells, e o estado de antes tem de ir intacto para o disco).
// A aba que nasceu retomando uma sessão e cujo Claude nunca a registrou (a sessão não existe mais, o Claude caiu ao subir)
// perde a sessão semeada quando o console fica vazio: o Mimic não tenta de novo na próxima partida (R-19.6).
// O uuid da sessão nunca vai ao log (R-19.10). O `status` do dono (D-316) é avisado a quem ouve `aoAgente` quando muda, e vai
// a `null` quando a sessão é limpa ou a aba esquecida; congelado, nada muda.
import type { EstadoDoAgente, SessaoLida } from '../arquivos/sessoes-do-claude';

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
  /** Quantos arquivos de sessão estavam ilegíveis no tique, quando esse número muda e não é zero (R-19.10: só a contagem). */
  ilegiveis?(contagem: number): void;
}

/** A aba nasceu com o comando que retoma a sessão semeada, e nenhum arquivo de sessão confirmou o dono ainda. */
interface Retomada {
  /** Desde quando o vigia observa o console da aba (`observado`); antes disso nada é decidido. */
  observadaDesde: number | null;
  /** Algum processo já apareceu no console desde a retomada. */
  viuProcesso: boolean;
  /** Desde quando o console está vazio. */
  vazioDesde: number | null;
}

interface Aba {
  processos: ProcessoDoConsole[];
  sessao: string | null;
  /** PID de onde a sessão foi lida. */
  dono: number | null;
  /** Desde quando o dono não está no console. */
  donoSaiuEm: number | null;
  /** O `status` do arquivo do dono na última leitura válida. */
  status: EstadoDoAgente | null;
  /** A aba caiu (shell saiu, processo de terminais caiu): o que está guardado fica como está. */
  congelada: boolean;
  retomada?: Retomada;
}

const INTERVALO_MS = 1000;
const PRAZO_DE_LIMPAR_MS = 3000;
/** A retomada cujo Claude nem chegou a ser visto no console (caiu antes da primeira fotografia): prazo contado da observação. */
const PRAZO_SEM_PROCESSO_MS = 15_000;

/** Um ouvinte que lança não impede os outros nem interrompe o tique (o erro dele não diz nada sobre as sessões). */
function chamar(ouvinte: () => void): void {
  try {
    ouvinte();
  } catch {
    // Ignorado de propósito: quem ouve trata (e registra) os próprios erros.
  }
}

export class SessoesDasAbas {
  private readonly abas = new Map<string, Aba>();
  private readonly ouvintes: ((terminalId: string, sessao: string | null) => void)[] = [];
  private readonly ouvintesDoAgente: ((terminalId: string, status: EstadoDoAgente | null) => void)[] = [];
  private desligar: (() => void) | undefined;
  private congelada = false;
  private ilegiveisAntes = 0;

  constructor(private readonly dependencias: DependenciasDasSessoes) {}

  aoMudar(ouvinte: (terminalId: string, sessao: string | null) => void): void {
    this.ouvintes.push(ouvinte);
  }

  /** O `status` do Claude dono da aba mudou (`null`: a sessão foi limpa ou a aba esquecida). */
  aoAgente(ouvinte: (terminalId: string, status: EstadoDoAgente | null) => void): void {
    this.ouvintesDoAgente.push(ouvinte);
  }

  sessao(terminalId: string): string | null {
    return this.abas.get(terminalId)?.sessao ?? null;
  }

  /** A lista atual de processos do console do shell da aba (sem o shell e sem o vigia). */
  console(terminalId: string, processos: readonly ProcessoDoConsole[]): void {
    const aba = this.abas.get(terminalId) ?? { processos: [], sessao: null, dono: null, donoSaiuEm: null, status: null, congelada: false };
    this.abas.set(terminalId, aba);
    if (aba.congelada) return;
    // Congelado, o console de agora fica anotado (sem efeito): se descongelar (D-314), a leitura parte do console real.
    aba.processos = processos.map(({ pid, criado }) => ({ pid, criado }));
    if (this.congelada) return;
    this.conferirDono(terminalId, aba);
    this.ligar();
  }

  /**
   * A aba recriada na partida já começa com a sessão guardada (R-19.6): o Claude retomado leva um instante para regravar o
   * arquivo, e a sessão que espera o botão tem de continuar guardada. Sem dono conhecido, nada a limpa até um arquivo valer,
   * salvo com `retomando` (o shell nasce com `--resume`): aí, se o console fica vazio sem nenhum arquivo ter confirmado o dono
   * (3 s depois de o último processo sair, ou 15 s de observação sem processo nenhum), a retomada falhou e a sessão sai.
   */
  semear(terminalId: string, sessao: string, retomando = false): void {
    // Vale também congelado: é a aba nova que nasce com a sessão (nada do que já está guardado muda), e vale se descongelar.
    const aba: Aba = { processos: [], sessao, dono: null, donoSaiuEm: null, status: null, congelada: false };
    if (retomando) aba.retomada = { observadaDesde: null, viuProcesso: false, vazioDesde: null };
    this.abas.set(terminalId, aba);
  }

  /** O vigia confirmou que observa o console da aba: só daí o console vazio quer dizer alguma coisa. */
  observado(terminalId: string): void {
    const retomada = this.abas.get(terminalId)?.retomada;
    if (!retomada || retomada.observadaDesde !== null) return;
    retomada.observadaDesde = this.dependencias.agora();
    this.ligar();
  }

  /** Esquece a aba (fechada). */
  esquecer(terminalId: string): void {
    const aba = this.abas.get(terminalId);
    this.abas.delete(terminalId);
    if (aba && !aba.congelada && !this.congelada) this.mudarStatus(terminalId, aba, null);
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

  /** D-314: a sessão do Windows não terminou; a leitura e a limpeza voltam, a partir do console de agora. */
  descongelar(): void {
    if (!this.congelada) return;
    this.congelada = false;
    if (this.abas.size > 0) this.ligar();
  }

  async tique(): Promise<void> {
    if (this.congelada) return;
    const ilegiveis = (await Promise.all([...this.abas].map(([id, aba]) => this.reler(id, aba)))).reduce((soma, n) => soma + n, 0);
    if (this.congelada) return;
    if (ilegiveis !== this.ilegiveisAntes && ilegiveis > 0) this.dependencias.ilegiveis?.(ilegiveis);
    this.ilegiveisAntes = ilegiveis;
    for (const [id, aba] of this.abas) this.conferirDono(id, aba);
  }

  /** Relê os arquivos de sessão dos processos do console; devolve quantos estavam ilegíveis. */
  private async reler(id: string, aba: Aba): Promise<number> {
    if (aba.congelada) return 0;
    const consultados = aba.processos;
    const lidos = await Promise.all(consultados.map(async (processo) => ({ processo, lida: await this.dependencias.ler(processo.pid, processo.criado) })));
    const ilegiveis = lidos.filter(({ lida }) => lida === 'ilegivel').length;
    if (this.congelada || aba.congelada || this.abas.get(id) !== aba) return ilegiveis;
    let escolhido: { pid: number; criado: number; sessionId: string; status: EstadoDoAgente | null } | undefined;
    for (const { processo, lida } of lidos) {
      if (typeof lida === 'string') continue;
      if (!escolhido || processo.criado > escolhido.criado) escolhido = { pid: processo.pid, criado: processo.criado, sessionId: lida.sessionId, status: lida.status };
    }
    if (!escolhido) return ilegiveis;
    aba.dono = escolhido.pid;
    delete aba.retomada;
    aba.donoSaiuEm = aba.processos.some((processo) => processo.pid === escolhido.pid) ? null : this.dependencias.agora();
    if (aba.sessao !== escolhido.sessionId) {
      aba.sessao = escolhido.sessionId;
      this.avisar(id, aba.sessao);
    }
    this.mudarStatus(id, aba, escolhido.status);
    return ilegiveis;
  }

  /** Marca quando o dono saiu do console e limpa a sessão 3 s depois. */
  private conferirDono(id: string, aba: Aba): void {
    if (this.congelada || aba.congelada || aba.sessao === null) return;
    if (aba.dono === null) {
      this.conferirRetomada(id, aba);
      return;
    }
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
    this.mudarStatus(id, aba, null);
  }

  /** A aba que nasceu retomando e cujo Claude nunca registrou a sessão: console vazio além do prazo, a retomada falhou. */
  private conferirRetomada(id: string, aba: Aba): void {
    const retomada = aba.retomada;
    if (!retomada || retomada.observadaDesde === null) return;
    const agora = this.dependencias.agora();
    if (aba.processos.length > 0) {
      retomada.viuProcesso = true;
      retomada.vazioDesde = null;
      return;
    }
    retomada.vazioDesde ??= retomada.viuProcesso ? agora : retomada.observadaDesde;
    if (agora - retomada.vazioDesde < (retomada.viuProcesso ? PRAZO_DE_LIMPAR_MS : PRAZO_SEM_PROCESSO_MS)) return;
    delete aba.retomada;
    aba.sessao = null;
    this.avisar(id, null);
    this.mudarStatus(id, aba, null);
  }

  private ligar(): void {
    if (this.desligar || this.congelada) return;
    this.desligar = this.dependencias.relogio(() => void this.tique(), INTERVALO_MS);
  }

  private mudarStatus(id: string, aba: Aba, status: EstadoDoAgente | null): void {
    if (aba.status === status) return;
    aba.status = status;
    for (const ouvinte of this.ouvintesDoAgente) chamar(() => ouvinte(id, status));
  }

  private avisar(id: string, sessao: string | null): void {
    for (const ouvinte of this.ouvintes) chamar(() => ouvinte(id, sessao));
  }
}
