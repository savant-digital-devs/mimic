// Restauração das abas de terminal na partida (F-19, R-19.5 a R-19.7). Puro: sem Electron, sem disco. Daqui saem o plano das
// abas de um projeto (números e ordem reservados de uma vez, no máximo 20, o comando que retoma a sessão do Claude e a faixa
// de cada aba), a fila que sobe os shells dos outros projetos um por vez e o restaurador, que decide quando cada projeto
// volta e quando as sessões dele retomam: na partida só as do projeto ativo; as dos outros na primeira ativação (D-309).
// O uuid da sessão só vira argumento depois de revalidado (D-049) e nunca vai ao log (R-19.10).
import { menorNumeroLivre, type FaixaDaAba } from '../../compartilhado/terminais/aba';

/** Até 20 abas por projeto voltam (R-19.7); as outras são esquecidas. */
export const LIMITE_DE_ABAS_RESTAURADAS = 20;

/** Quantas das abas guardadas ficam de fora da restauração (R-19.7): o que passa de 20. */
export function abasCortadas(guardadas: number): number {
  return Math.max(0, guardadas - LIMITE_DE_ABAS_RESTAURADAS);
}

const UUID_DA_SESSAO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Uma aba como `terminais.json` a guarda. */
export interface AbaARestaurar {
  numero: number;
  sessaoClaude: string | null;
  rodando: boolean;
}

export interface OpcoesDaRestauracao {
  /** O projeto é o ativo da partida e tem confiança: as abas com sessão já nascem retomando. */
  retomar: boolean;
  /** Caminho absoluto do `claude` resolvido (`resolverClaude`), ou `null`. */
  claude: string | null;
}

/** O que cada aba recriada recebe do plano. */
export interface AbaPlanejada {
  numero: number;
  /** Argumentos do shell: os de sempre, ou os que retomam a sessão. */
  args: string[];
  faixa: FaixaDaAba;
  /** A sessão que a aba guarda (a retomada ou a que espera o botão); `null` se não há ou se outra aba já a retomou. */
  sessaoClaude: string | null;
  /** A sessão retomada por esta aba, ou `null`. */
  retomada: string | null;
}

export const ARGUMENTOS_DO_SHELL: readonly string[] = ['-NoLogo'];

export function sessaoValida(valor: unknown): valor is string {
  return typeof valor === 'string' && UUID_DA_SESSAO.test(valor);
}

/** Os caracteres que o PowerShell aceita como aspa simples: a reta e as tipográficas (U+2018 a U+201B). */
const ASPAS_SIMPLES_DO_POWERSHELL = /['‘’‚‛]/g;
/** Controles C0 e C1: nunca entram no texto do comando. */
function temControle(texto: string): boolean {
  return [...texto].some((caractere) => {
    const codigo = caractere.codePointAt(0) ?? 0;
    return codigo <= 0x1f || (codigo >= 0x7f && codigo <= 0x9f);
  });
}

/**
 * Os argumentos do shell que já nasce retomando a sessão (R-19.6): `-NoExit -Command` com o caminho absoluto do `claude` entre
 * aspas simples e `--resume <uuid>`. Toda aspa simples que o PowerShell reconhece (a reta e as tipográficas) é dobrada, para o
 * caminho nunca sair da string; caminho com caractere de controle não vira comando. Uuid que não passa na revalidação, ou
 * caminho recusado: `null`, nunca argumento (a aba volta com a faixa e o botão).
 */
export function argumentosDeRetomada(claude: string, sessao: string): string[] | null {
  if (!sessaoValida(sessao) || claude === '' || temControle(claude)) return null;
  return ['-NoLogo', '-NoExit', '-Command', `& '${claude.replace(ASPAS_SIMPLES_DO_POWERSHELL, (aspa) => aspa + aspa)}' --resume ${sessao}`];
}

/**
 * O plano das abas de um projeto (R-19.5): na ordem guardada, no máximo 20, cada uma com o número guardado (ou o menor livre,
 * se ele já está em uso ou não vale). Aba com sessão retoma se `retomar` e `claude`, e se nenhuma outra aba retomou a mesma
 * sessão nesta partida (`jaRetomadas`, compartilhado entre os projetos e acrescido aqui); sem isso, ganha a faixa
 * "sessao-a-retomar". Aba que rodava algo sem sessão ganha a faixa "rodava".
 */
export function planejarRestauracao(
  abas: readonly AbaARestaurar[],
  opcoes: OpcoesDaRestauracao,
  jaRetomadas: Set<string>,
  ocupados: Iterable<number> = [],
): AbaPlanejada[] {
  const usados = new Set(ocupados);
  return abas.slice(0, LIMITE_DE_ABAS_RESTAURADAS).map((aba) => {
    const numero = Number.isInteger(aba.numero) && aba.numero >= 1 && !usados.has(aba.numero) ? aba.numero : menorNumeroLivre(usados);
    usados.add(numero);
    const sessao = sessaoValida(aba.sessaoClaude) ? aba.sessaoClaude : null;
    if (sessao === null) return { numero, args: [...ARGUMENTOS_DO_SHELL], faixa: aba.rodando === true ? 'rodava' : null, sessaoClaude: null, retomada: null };
    // A mesma sessão em duas abas (ou dois projetos): só a primeira retoma; a outra volta como shell comum, sem a sessão.
    if (jaRetomadas.has(sessao)) return { numero, args: [...ARGUMENTOS_DO_SHELL], faixa: null, sessaoClaude: null, retomada: null };
    const retomada = opcoes.retomar && opcoes.claude !== null ? argumentosDeRetomada(opcoes.claude, sessao) : null;
    if (retomada === null) return { numero, args: [...ARGUMENTOS_DO_SHELL], faixa: 'sessao-a-retomar', sessaoClaude: sessao, retomada: null };
    jaRetomadas.add(sessao);
    return { numero, args: retomada, faixa: null, sessaoClaude: sessao, retomada: sessao };
  });
}

/**
 * A sessão ainda pode ser retomada nesta partida: uuid válido e ainda não retomado (cada um no máximo uma vez, R-19.6). É
 * isso, e não a faixa na tela, que decide o botão e a retomada na primeira ativação.
 */
export function sessaoARetomar(sessao: string | null, jaRetomadas: ReadonlySet<string>): sessao is string {
  return sessaoValida(sessao) && !jaRetomadas.has(sessao);
}

/**
 * "Tentar de novo" e "Reiniciar" (R-05.11) de uma aba que guarda sessão: o shell novo leva a sessão; a faixa "sessao-a-retomar"
 * (com o botão) só se a sessão ainda não foi retomada nesta partida. Nada retoma sozinho. Sem sessão, volta sem faixa.
 */
export function aoReiniciar(antigo: { sessaoClaude: string | null }, jaRetomadas: ReadonlySet<string>): { sessaoClaude: string | null; faixa: FaixaDaAba } {
  const sessao = sessaoValida(antigo.sessaoClaude) ? antigo.sessaoClaude : null;
  return { sessaoClaude: sessao, faixa: sessaoARetomar(sessao, jaRetomadas) ? 'sessao-a-retomar' : null };
}

/**
 * Fila dos shells dos projetos que não são o ativo (R-19.5): nada começa até `abrir()` (os do ativo prontos) e daí um por vez,
 * cada um esperando o anterior terminar de subir (ou falhar).
 */
export class FilaDeUmPorVez {
  private liberar: () => void = () => undefined;
  private cadeia: Promise<void> = new Promise<void>((resolver) => {
    this.liberar = resolver;
  });
  private aberta = false;

  abrir(): void {
    this.aberta = true;
    this.liberar();
  }

  estaAberta(): boolean {
    return this.aberta;
  }

  vez<T>(tarefa: () => Promise<T>): Promise<T> {
    const vez = this.cadeia.then(tarefa);
    this.cadeia = vez.then(
      () => undefined,
      () => undefined,
    );
    return vez;
  }
}

export interface VisaoParaRestaurar {
  ativoId: string | null;
  projetos: readonly { id: string; estado: string }[];
}

/** Um terminal recriado, como o supervisor o devolve. */
export interface RecriadoNaRestauracao {
  terminal: { id: string; sessaoClaude: string | null; faixa: FaixaDaAba };
  iniciado: Promise<unknown>;
}

export interface DependenciasDoRestaurador {
  visao(): VisaoParaRestaurar;
  /** A entrada guardada do projeto (`TerminaisGuardados.entrada`). */
  entrada(projetoId: string): { abas: readonly AbaARestaurar[] } | undefined;
  /** A restauração do projeto terminou: daí em diante as abas vivas dele valem como o estado a guardar. */
  marcarRestaurado(projetoId: string): void;
  /** `Supervisor.restaurar`; `emFila` põe os shells na fila dos outros projetos. */
  restaurar(projetoId: string, abas: readonly AbaARestaurar[], opcoes: OpcoesDaRestauracao & { emFila: boolean }): RecriadoNaRestauracao[];
  /** As abas do projeto agora. */
  abas(projetoId: string): readonly { id: string; faixa: FaixaDaAba; sessaoClaude: string | null }[];
  /** A sessão da aba ainda pode ser retomada nesta partida (`Supervisor.podeRetomar`): não depende da faixa. */
  podeRetomar(terminalId: string): boolean;
  /** `Supervisor.retomar`: resolve com o terminal novo, ou `undefined` se não retomou. */
  retomar(terminalId: string): Promise<unknown>;
  /** Libera a fila dos shells dos outros projetos. */
  liberarFila(): void;
  confiavel(projetoId: string): boolean;
  /** Espera o que a confiança precisa saber antes de valer (se o Mimic roda como administrador). */
  esperarConfianca(): Promise<unknown>;
  resolverClaude(): Promise<string | null>;
  /** Só códigos e contagens (R-19.10). */
  log(codigo: 'terminais.restaurados' | 'terminais.retomados', estado: string): void;
  erro(erro: unknown): void;
}

/**
 * Quem decide quando cada projeto volta (R-19.5) e quando as sessões dele retomam (R-19.6, D-309). Cada projeto volta uma vez
 * por partida, na primeira vez que fica disponível; voltar de indisponível depois não recria. O ativo vem antes dos outros, e
 * só ele retoma na partida; os outros retomam quando forem ativados pela primeira vez. Recarregar a interface não passa por
 * aqui (só a visão dos projetos chama `mudou`).
 */
export class RestauradorDeTerminais {
  private readonly restaurados = new Set<string>();
  /** Projetos que já tiveram a vez de retomar (o ativo da restauração, ou ativado depois dela). */
  private readonly tiveramAVez = new Set<string>();
  private cadeia: Promise<void> = Promise.resolve();
  private filaLiberada = false;

  constructor(private readonly dependencias: DependenciasDoRestaurador) {}

  /** A visão dos projetos mudou (estado, ativo, lista). */
  mudou(): Promise<void> {
    return this.enfileirar(() => this.passo());
  }

  /** A verificação de partida terminou: se o ativo não voltou (indisponível, sem ativo), os outros projetos não esperam mais. */
  partidaConcluida(): Promise<void> {
    return this.enfileirar(async () => {
      await this.passo();
      const { ativoId } = this.dependencias.visao();
      if (ativoId === null || !this.restaurados.has(ativoId)) this.liberarFila();
    });
  }

  private enfileirar(tarefa: () => Promise<void>): Promise<void> {
    this.cadeia = this.cadeia.then(tarefa).catch((erro: unknown) => this.dependencias.erro(erro));
    return this.cadeia;
  }

  private liberarFila(): void {
    if (this.filaLiberada) return;
    this.filaLiberada = true;
    this.dependencias.liberarFila();
  }

  private async passo(): Promise<void> {
    const pendentes = () => this.dependencias.visao().projetos.filter((p) => p.estado === 'disponivel' && !this.restaurados.has(p.id));
    if (pendentes().length > 0) {
      await this.dependencias.esperarConfianca();
      const claude = await this.dependencias.resolverClaude();
      // A visão de agora (as esperas acima deixam a partida andar): o ativo primeiro, depois os outros na ordem da barra.
      const { ativoId } = this.dependencias.visao();
      const ordem = pendentes().sort((a, b) => Number(b.id === ativoId) - Number(a.id === ativoId));
      for (const projeto of ordem) this.restaurarProjeto(projeto.id, projeto.id === ativoId, claude);
    }
    const { ativoId } = this.dependencias.visao();
    if (ativoId !== null && this.restaurados.has(ativoId) && !this.tiveramAVez.has(ativoId)) {
      this.tiveramAVez.add(ativoId);
      await this.retomarPendentes(ativoId);
    }
  }

  /**
   * Síncrono do começo ao fim: entre ler a entrada e reservar as abas nada mais entra (números e ordem de uma vez). Se algo
   * lança no meio, o erro vai ao log, o projeto vale como restaurado (não fica preso na entrada lida) e, se é o ativo, a fila
   * dos outros projetos é liberada na hora: nenhum shell de outro projeto fica esperando para sempre.
   */
  private restaurarProjeto(projetoId: string, ehAtivo: boolean, claude: string | null): void {
    this.restaurados.add(projetoId);
    if (ehAtivo) this.tiveramAVez.add(projetoId);
    let esperarOsShells = false;
    try {
      const abas = this.dependencias.entrada(projetoId)?.abas ?? [];
      if (abas.length === 0) return;
      const retomar = ehAtivo && this.dependencias.confiavel(projetoId) && claude !== null;
      const recriados = this.dependencias.restaurar(projetoId, abas, { retomar, claude: retomar ? claude : null, emFila: !ehAtivo });
      const retomadas = recriados.filter((r) => r.terminal.sessaoClaude !== null && r.terminal.faixa === null).length;
      if (ehAtivo) {
        void Promise.allSettled(recriados.map((r) => r.iniciado)).then(() => this.liberarFila());
        esperarOsShells = true;
      }
      this.dependencias.log('terminais.restaurados', `abas=${recriados.length} retomadas=${retomadas}`);
    } catch (erro) {
      this.dependencias.erro(erro);
    } finally {
      this.dependencias.marcarRestaurado(projetoId);
      if (ehAtivo && !esperarOsShells) this.liberarFila();
    }
  }

  /** Primeira ativação de um projeto restaurado fora da vez (D-309): as abas com sessão a retomar retomam, se há confiança. */
  private async retomarPendentes(projetoId: string): Promise<void> {
    // A confiança só vale depois de saber se o Mimic roda como administrador.
    await this.dependencias.esperarConfianca();
    if (!this.dependencias.confiavel(projetoId)) return;
    // Pela sessão, não pela faixa: um processo breve na aba (ajudante do prompt) tira a faixa, mas a sessão continua a retomar.
    const pendentes = this.dependencias.abas(projetoId).filter((aba) => this.dependencias.podeRetomar(aba.id));
    if (pendentes.length === 0) return;
    let retomadas = 0;
    for (const aba of pendentes) if ((await this.dependencias.retomar(aba.id)) !== undefined) retomadas++;
    this.dependencias.log('terminais.retomados', `retomadas=${retomadas}`);
  }
}
