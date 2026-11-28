// Supervisor de terminais, no processo principal. Só ele cria e encerra terminais (R-05.15): a interface nunca
// fala com o processo de terminais para isso. Cuida do ciclo de vida do processo de terminais (utilityProcess), do
// vigia (processo auxiliar que encerra árvores de shell órfãs) e do estado de cada terminal.
// Nada aqui registra conteúdo de terminal nem variáveis de ambiente.
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { MessageChannelMain, utilityProcess, type App, type MessagePortMain, type UtilityProcess } from 'electron';
import type { CodigoComMotivo } from '../../compartilhado/erros';
import { menorNumeroLivre, type FaixaDaAba } from '../../compartilhado/terminais/aba';
import { transicao } from '../../terminais/maquina-estados';
import { RespostaAoPrincipal, type MensagemDoPrincipal } from '../../terminais/mensagens';
import { type EstadoDoAgente, lerSessaoDoClaude } from '../arquivos/sessoes-do-claude';
import { registrar, registrarErro, type DadosDeLog } from '../log/log';
import { montarAmbiente } from './ambiente';
import type { Terminal } from './entidade';
import { ObservacaoDosTerminais } from './observacao';
import { mensagensDeReligar } from './religar-vigia';
import { resolverClaude, resolverShell } from './resolver-shell';
import { aoReiniciar, argumentosDeRetomada, ARGUMENTOS_DO_SHELL, FilaDeUmPorVez, abasCortadas, planejarRestauracao, sessaoARetomar, type AbaARestaurar, type OpcoesDaRestauracao } from './restaurar';
import { SessoesDasAbas } from './sessoes-das-abas';

/** Quais mecanismos de encerramento de árvore estão ligados. O pseudoterminal sempre é fechado; os demais são reforços. */
export interface Mecanismos {
  /** (b) `taskkill /T /F` no shell, feito pelo principal, antes de fechar o pseudoterminal. */
  taskkill: boolean;
  /** (c) vigia: processo auxiliar que varre a árvore do shell e age se o principal ou o processo de terminais morrer. */
  vigia: boolean;
}

export interface OpcoesSupervisor {
  /** Pasta de dados do Mimic (onde fica o log). */
  pastaDados: string;
  /** Pasta de trabalho do projeto; vem do cadastro de projetos, nunca da interface. Lança se o projeto não tem pasta disponível. */
  pastaDoProjeto(projetoId: string): string;
  /** Todas as pastas de projeto abertas: o resolvedor de shell não executa nada que esteja dentro delas. */
  pastasDeProjeto(): string[];
  /** Arquivo do processo de terminais. Padrão: terminais.cjs ao lado do principal. */
  caminhoTerminais?: string;
  /** Arquivo do vigia. Padrão: vigia.cjs ao lado do principal. */
  caminhoVigia?: string;
  /** Padrão: process.env. */
  ambienteBase?: NodeJS.ProcessEnv;
  /**
   * R-17.12: a conta do `gh` do workspace do projeto (o perfil e a pasta do `gh`; nula = a pasta padrão), resolvida a cada início
   * do shell, também no "Reiniciar". Padrão: sem perfil e sem pasta. Se lançar, o terminal falha ao iniciar (nunca sobe com outra conta).
   */
  ambienteDoProjeto?(projetoId: string): { pasta: string | null; perfil: string | null };
  mecanismos?: Partial<Mecanismos>;
  /** Prazo para o shell confirmar que iniciou (padrão 30 s). */
  prazoDeInicioMs?: number;
}

interface Registro {
  terminal: Terminal;
  pid?: number;
  /** Limite inferior (ms) da criação do shell: o instante anterior ao pedido de criação, menos folga. */
  desde: number;
  fim: Promise<void>;
  concluir: () => void;
  /** Instante em que o terminal falhou pela queda do processo de terminais (reenviado ao vigia religado, D-116). */
  caiuComUtilidadeEm?: number;
  /** Posição da aba entre as do projeto: cresce a cada terminal novo; o reinício herda a do terminal que substitui. */
  ordem: number;
  /** A aba foi fechada (R-05.10): o terminal sai da lista de abas na hora e o registro some quando o shell terminar. */
  fechada: boolean;
  /** Recriado na partida num projeto que não é o ativo, com o shell ainda esperando a vez na fila (R-19.5). */
  naFila: boolean;
}

/** O que uma aba nova recebe além do shell: a sessão guardada, a faixa e se espera a vez na fila. */
interface ExtrasDaAba {
  sessaoClaude?: string | null;
  faixa?: FaixaDaAba;
  emFila?: boolean;
  /** O shell nasce com o comando que retoma `sessaoClaude`: se o Claude nunca registrar a sessão, ela sai (R-19.6). */
  retomando?: boolean;
}

/** Erro de `criar` com o código do motivo que a aba mostra ("Não foi possível iniciar o PowerShell: <motivo>"). */
export class FalhaDeInicio extends Error {
  constructor(
    mensagem: string,
    readonly codigo: CodigoComMotivo,
  ) {
    super(mensagem);
  }
}

/** O que `abrir` devolve: o terminal já registrado (em `iniciando`) e a promessa do início do shell. */
export interface TerminalAberto {
  terminal: Terminal;
  /** Resolve quando o shell está vivo; rejeita se não subir (o terminal fica em `falha`, com o motivo). */
  iniciado: Promise<Terminal>;
}

interface Pendente {
  resolver: (terminal: Terminal) => void;
  rejeitar: (erro: Error) => void;
  limite: NodeJS.Timeout;
}

const PRAZO_DE_INICIO_MS = 30_000;
/** Folga entre o relógio do principal e a data de criação que o Windows registra. */
const FOLGA_DE_RELOGIO_MS = 2000;
/** Religações do vigia aceitas por minuto antes de desistir (evita laço se ele não consegue subir). */
const RELIGACOES_POR_MINUTO = 3;
const PRAZO_DE_ENCERRAMENTO_MS = 10_000;
const SISTEMA = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
const TASKKILL = join(SISTEMA, 'taskkill.exe');

function copia(terminal: Terminal): Terminal {
  return {
    ...terminal,
    comando: { ...terminal.comando, args: [...terminal.comando.args] },
    envAdicional: { ...terminal.envAdicional },
    metadados: { ...terminal.metadados },
    ...(terminal.falha ? { falha: { ...terminal.falha } } : {}),
  };
}

function valorDe(env: NodeJS.ProcessEnv, nome: string): string {
  const chave = Object.keys(env).find((candidata) => candidata.toUpperCase() === nome);
  return (chave && env[chave]) || '';
}

export class Supervisor {
  private readonly registros = new Map<string, Registro>();
  private readonly pendentes = new Map<string, Pendente>();
  private readonly ouvintes: ((terminal: Terminal) => void)[] = [];
  private readonly ouvintesDoAgente: ((terminal: { id: string; projetoId: string }, status: EstadoDoAgente | null) => void)[] = [];
  private readonly ouvintesDaSaida: ((terminalId: string) => void)[] = [];
  private readonly observacao: ObservacaoDosTerminais;
  private readonly sessoes: SessoesDasAbas;
  /** Última queda do processo de terminais, para um vigia religado logo depois varrer os órfãos dela. */
  private utilidadeCaida: { pid: number; desde: number; em: number } | undefined;
  private readonly mecanismos: Mecanismos;
  private utilidade: UtilityProcess | undefined;
  private subindoUtilidade: Promise<UtilityProcess> | undefined;
  private vigia: ChildProcess | undefined;
  private encerrado = false;
  private ganchoAntesDeEncerrar: (() => void) | undefined;
  private religacoes: number[] = [];
  private utilidadeDesde = 0;
  private proximaOrdem = 1;
  /** Sessões do Claude já retomadas nesta partida: cada uma no máximo uma vez (R-19.6). */
  private readonly retomadas = new Set<string>();
  /** Por projeto: quantas abas guardadas ficaram de fora da restauração (R-19.7). */
  private readonly cortadas = new Map<string, number>();
  /** Os shells recriados dos projetos que não são o ativo sobem um por vez, depois dos do ativo (R-19.5). */
  private readonly fila = new FilaDeUmPorVez();
  /** PID e limite inferior de criação de cada processo de terminais (o UtilityProcess perde o PID ao sair, e
   * `utilidadeDesde` já pode ser do processo seguinte quando o `exit` do anterior chega). */
  private readonly dadosDaUtilidade = new WeakMap<UtilityProcess, { pid: number; desde: number }>();

  constructor(private readonly opcoes: OpcoesSupervisor) {
    this.mecanismos = { taskkill: opcoes.mecanismos?.taskkill ?? false, vigia: opcoes.mecanismos?.vigia ?? true };
    this.observacao = new ObservacaoDosTerminais({
      enviar: (mensagem) => this.avisarVigia(mensagem),
      vigiaLigado: () => this.vigia?.stdin?.writable === true,
      terminal: (id) => {
        const registro = this.registros.get(id);
        return registro && { pid: registro.pid, estado: registro.terminal.estado };
      },
      log: (codigo) => this.log('erro', codigo),
    });
    // Sessão do Claude de cada aba (D-308, D-311): a pasta pessoal é a do ambiente do Mimic, lida a cada consulta.
    this.sessoes = new SessoesDasAbas({
      ler: (pid, criado) => {
        const pessoal = process.env.USERPROFILE;
        return pessoal ? lerSessaoDoClaude(pessoal, pid, criado) : Promise.resolve('ausente');
      },
      agora: () => Date.now(),
      relogio: (tique, intervaloMs) => {
        const relogio = setInterval(tique, intervaloMs);
        relogio.unref();
        return () => clearInterval(relogio);
      },
      ilegiveis: (contagem) => this.log('aviso', 'terminais.sessao-ilegivel', { estado: String(contagem) }),
    });
    this.observacao.aoConsole((id, processos) => this.sessoes.console(id, processos));
    this.sessoes.aoMudar((id, sessao) => {
      const registro = this.registros.get(id);
      if (!registro || registro.fechada) return;
      registro.terminal.sessaoClaude = sessao;
      this.notificar(registro.terminal);
    });
    // Status do Claude da aba (D-316): o `null` de uma aba já fechada também passa (quem guarda avisos o ignora ou já esqueceu).
    this.sessoes.aoAgente((id, status) => {
      const registro = this.registros.get(id);
      if (!registro || (registro.fechada && status !== null)) return;
      const terminal = { id, projetoId: registro.terminal.projetoId };
      for (const ouvinte of this.ouvintesDoAgente) ouvinte(terminal, status);
    });
    // "Em execução" (D-047) fica no próprio terminal, para a aba e o ícone do projeto: quem ouve `aoMudar` recebe a mudança.
    this.observacao.aoEmExecucao((id, valor) => {
      const registro = this.registros.get(id);
      if (!registro || registro.fechada) return;
      // O primeiro aviso do vigia confirma que o console da aba é observado (a retomada que falha só é vista daí).
      if (registro.terminal.estado === 'vivo') this.sessoes.observado(id);
      const emExecucao = valor && registro.terminal.estado === 'vivo';
      // Algo rodou na aba: a faixa da restauração some (R-19.7); a sessão guardada fica.
      const tirarFaixa = emExecucao && registro.terminal.faixa !== null;
      if (registro.terminal.emExecucao === emExecucao && !tirarFaixa) return;
      registro.terminal.emExecucao = emExecucao;
      if (tirarFaixa) registro.terminal.faixa = null;
      this.notificar(registro.terminal);
    });
  }

  /** Sessão do Claude Code da aba (D-308), ou `null`. */
  sessaoDoClaude(id: string): string | null {
    return this.sessoes.sessao(id);
  }

  /** Daqui em diante nenhuma sessão é limpa nem trocada: o estado de agora é o que vai para o disco. Síncrono. */
  congelarSessoes(): void {
    this.sessoes.congelar();
  }

  /** D-314: a sessão do Windows não terminou; as sessões voltam a ser lidas e limpas. */
  descongelarSessoes(): void {
    if (!this.encerrado) this.sessoes.descongelar();
  }

  /** PID do processo de terminais, se estiver de pé. */
  get pidTerminais(): number | undefined {
    return this.utilidade?.pid;
  }

  /** PID do vigia, se estiver de pé. */
  get pidVigia(): number | undefined {
    return this.vigia?.pid;
  }

  /** PID de cada shell que já iniciou (diagnóstico e testes; o PID nunca vai para a interface). */
  pidsDosShells(): { id: string; pid: number }[] {
    return [...this.registros.entries()].flatMap(([id, registro]) => (registro.pid === undefined ? [] : [{ id, pid: registro.pid }]));
  }

  aoMudar(ouvinte: (terminal: Terminal) => void): void {
    this.ouvintes.push(ouvinte);
  }

  /** O `status` do Claude dono de um terminal mudou (D-316); `null` quando a sessão é limpa ou a aba esquecida. */
  aoAgente(ouvinte: (terminal: { id: string; projetoId: string }, status: EstadoDoAgente | null) => void): void {
    this.ouvintesDoAgente.push(ouvinte);
  }

  /** O terminal encerrou (shell saiu, falhou, caiu com o processo de terminais) ou a aba fechou. */
  aoTerminalSaiu(ouvinte: (terminalId: string) => void): void {
    this.ouvintesDaSaida.push(ouvinte);
  }

  /** Avisa quando um terminal observado passa a ter (ou deixa de ter) programa rodando no shell. */
  aoEmExecucao(ouvinte: (terminalId: string, valor: boolean) => void): void {
    this.observacao.aoEmExecucao(ouvinte);
  }

  /**
   * Pede ao vigia para observar se o shell do terminal está rodando algum programa (R-01.9). O primeiro aviso chega logo;
   * depois, só mudanças, com no máximo 1 s de atraso. Precisa do vigia ligado; terminal sem shell vivo é ignorado.
   */
  observar(id: string): void {
    this.observacao.observar(id);
  }

  /** Todos os terminais registrados do projeto, inclusive os de aba já fechada que ainda estão encerrando. */
  listar(projetoId: string): Terminal[] {
    return [...this.registros.values()].filter((r) => r.terminal.projetoId === projetoId).map((r) => copia(r.terminal));
  }

  /** As abas de terminal do projeto, na ordem da barra (R-05.1): sem as fechadas. */
  abas(projetoId: string): Terminal[] {
    return [...this.registros.values()]
      .filter((r) => r.terminal.projetoId === projetoId && !r.fechada)
      .sort((a, b) => a.ordem - b.ordem)
      .map((r) => copia(r.terminal));
  }

  /**
   * R-17.13: as abas do projeto cujo shell, ainda de pé, nasceu com outro perfil que não `perfilAtual` (a marca "perfil anterior"
   * e o aviso de quantos continuam com ele até serem reiniciados). Na ordem da barra.
   */
  terminaisComPerfilAnterior(projetoId: string, perfilAtual: string | null): string[] {
    return this.abas(projetoId)
      .filter((t) => (t.estado === 'iniciando' || t.estado === 'vivo') && t.perfilDeOrigem !== undefined && t.perfilDeOrigem !== perfilAtual)
      .map((t) => t.id);
  }

  /** O terminal com este id, se tem aba (a fechada não conta). */
  obter(id: string): Terminal | undefined {
    const registro = this.registros.get(id);
    return registro && !registro.fechada ? copia(registro.terminal) : undefined;
  }

  /** Cria um terminal de shell na pasta do projeto. Resolve quando o shell está vivo; rejeita se não subir. */
  criar(projetoId: string, opcoes: { args?: string[] } = {}): Promise<Terminal> {
    return this.abrir(projetoId, opcoes).iniciado;
  }

  /**
   * Registra o terminal na hora (a aba aparece em `iniciando`, com o menor número livre do projeto, R-05.9) e sobe o shell
   * em segundo plano. Recebe só o projeto (R-05.15): shell, pasta e ambiente saem daqui; `args` é só dos testes.
   */
  abrir(projetoId: string, opcoes: { args?: string[] } = {}): TerminalAberto {
    const numero = menorNumeroLivre(this.abas(projetoId).map((t) => t.numero));
    return this.registrar(projetoId, numero, this.proximaOrdem++, opcoes.args);
  }

  /**
   * "Reiniciar" e "Tentar de novo" (R-05.11): um shell novo no lugar do terminal encerrado ou que falhou, na mesma posição e
   * com o mesmo número. O terminal antigo sai da lista; `undefined` se ele não existe ou ainda não terminou.
   */
  reiniciar(id: string): TerminalAberto | undefined {
    const antigo = this.registros.get(id);
    if (!antigo || antigo.fechada || (antigo.terminal.estado !== 'encerrado' && antigo.terminal.estado !== 'falha')) return undefined;
    this.registros.delete(id);
    // A sessão guardada vai junto, com a faixa que a retoma pelo botão (nada retoma sozinho no reinício).
    return this.registrar(antigo.terminal.projetoId, antigo.terminal.numero, antigo.ordem, undefined, aoReiniciar(antigo.terminal, this.retomadas));
  }

  /**
   * Recria as abas guardadas do projeto na partida (R-19.5): números e ordem reservados de uma vez, antes de qualquer aviso (a
   * lista sai inteira), no máximo 20. A aba com sessão, com `retomar` e `claude`, nasce com o comando que retoma (R-19.6); sem
   * isso, com a faixa "sessao-a-retomar"; a que rodava algo sem sessão, com a faixa "rodava". Com `emFila`, os shells esperam
   * `liberarFila` e sobem um por vez.
   */
  restaurar(projetoId: string, abas: readonly AbaARestaurar[], opcoes: OpcoesDaRestauracao & { emFila?: boolean }): TerminalAberto[] {
    // As abas acima do limite são esquecidas; quantas foram vai à área de terminais (R-19.7).
    const cortadas = abasCortadas(abas.length);
    if (cortadas > 0) this.cortadas.set(projetoId, cortadas);
    const plano = planejarRestauracao(abas, opcoes, this.retomadas, this.abas(projetoId).map((t) => t.numero));
    const abertos = plano.map((aba) =>
      this.registrar(projetoId, aba.numero, this.proximaOrdem++, aba.args, { sessaoClaude: aba.sessaoClaude, faixa: aba.faixa, emFila: opcoes.emFila ?? false, retomando: aba.retomada !== null }, false),
    );
    for (const { terminal } of abertos) {
      const registro = this.registros.get(terminal.id);
      if (registro) this.notificar(registro.terminal);
    }
    return abertos;
  }

  /** Quantas abas guardadas do projeto ficaram de fora da restauração (R-19.7); 0 se nenhuma. */
  naoVoltaram(projetoId: string): number {
    return this.cortadas.get(projetoId) ?? 0;
  }

  /** Os shells recriados dos outros projetos podem subir (os do projeto ativo estão prontos, ou ele não voltou). */
  liberarFila(): void {
    this.fila.abrir();
  }

  /**
   * "Retomar sessão do Claude" (R-19.6) e a retomada na primeira ativação do projeto (D-309): o shell da aba é aberto de novo,
   * no mesmo lugar e com o mesmo número, já com o comando que retoma a sessão guardada. `undefined` se a aba não existe, não
   * tem sessão válida, a sessão já foi retomada nesta partida ou não há `claude` resolvido.
   */
  /** A aba existe e a sessão dela ainda pode ser retomada nesta partida (uuid válido, ainda não retomado). Não olha a faixa. */
  podeRetomar(id: string): boolean {
    const registro = this.registros.get(id);
    return registro !== undefined && !registro.fechada && sessaoARetomar(registro.terminal.sessaoClaude, this.retomadas);
  }

  async retomar(id: string): Promise<TerminalAberto | undefined> {
    const sessao = this.registros.get(id)?.terminal.sessaoClaude ?? null;
    if (!sessaoARetomar(sessao, this.retomadas)) return undefined;
    const claude = await resolverClaude(valorDe(this.opcoes.ambienteBase ?? process.env, 'PATH'), this.opcoes.pastasDeProjeto());
    // A espera acima deixa a aba ser fechada, ou a mesma sessão ser retomada por outro caminho.
    const antigo = this.registros.get(id);
    if (claude === null || !antigo || antigo.fechada || this.encerrado || antigo.terminal.sessaoClaude !== sessao || this.retomadas.has(sessao)) return undefined;
    const args = argumentosDeRetomada(claude, sessao);
    if (args === null) return undefined;
    this.retomadas.add(sessao);
    // A aba antiga sai da lista sem aviso e a nova entra no lugar dela (a lista nunca fica sem a aba); só então o shell antigo encerra.
    antigo.fechada = true;
    antigo.terminal.emExecucao = false;
    this.sessoes.esquecer(id);
    this.avisarSaida(id);
    void antigo.fim.then(() => this.registros.delete(id));
    const novo = this.registrar(antigo.terminal.projetoId, antigo.terminal.numero, antigo.ordem, args, { sessaoClaude: sessao, faixa: null, retomando: true });
    const { estado } = antigo.terminal;
    if (estado === 'iniciando' || estado === 'vivo') void this.encerrar(id);
    return novo;
  }

  /** "Dispensar" (R-19.7): a faixa some; a sessão guardada fica. `false` se a aba não existe. */
  dispensarFaixa(id: string): boolean {
    const registro = this.registros.get(id);
    if (!registro || registro.fechada) return false;
    if (registro.terminal.faixa !== null) {
      registro.terminal.faixa = null;
      this.notificar(registro.terminal);
    }
    return true;
  }

  private registrar(projetoId: string, numero: number, ordem: number, args: string[] = [...ARGUMENTOS_DO_SHELL], extras: ExtrasDaAba = {}, avisar = true): TerminalAberto {
    const id = randomUUID();
    const terminal: Terminal = {
      id,
      projetoId,
      tipo: 'shell',
      // O caminho do shell só é conhecido depois de resolvido no PATH (em `iniciar`).
      comando: { caminho: '', args },
      envAdicional: { TERM_PROGRAM: 'Mimic', COLORTERM: 'truecolor' },
      metadados: {},
      estado: 'iniciando',
      numero,
      emExecucao: false,
      sessaoClaude: extras.sessaoClaude ?? null,
      faixa: extras.faixa ?? null,
    };
    let concluir: () => void = () => undefined;
    const fim = new Promise<void>((resolver) => (concluir = resolver));
    const registro: Registro = { terminal, fim, concluir, desde: Date.now() - FOLGA_DE_RELOGIO_MS, ordem, fechada: false, naFila: extras.emFila ?? false };
    this.registros.set(id, registro);
    // A sessão guardada vale desde já: o Claude retomado leva um instante para regravar o arquivo dele.
    if (terminal.sessaoClaude !== null) this.sessoes.semear(id, terminal.sessaoClaude, extras.retomando ?? false);
    if (avisar) this.notificar(terminal);
    const iniciado = registro.naFila
      ? this.fila.vez(() => {
          registro.naFila = false;
          // Encerrado (aba fechada, Mimic saindo) enquanto esperava a vez: o shell nem é pedido.
          if (terminal.estado !== 'iniciando') return Promise.reject(new Error('o terminal foi encerrado antes de iniciar'));
          return this.iniciar(registro);
        })
      : this.iniciar(registro);
    // Quem só quer a aba (os canais) não espera o início: a rejeição já virou estado `falha`, com o motivo.
    iniciado.catch(() => undefined);
    return { terminal: copia(terminal), iniciado };
  }

  private async iniciar(registro: Registro): Promise<Terminal> {
    const { terminal } = registro;
    const id = terminal.id;
    const base = this.opcoes.ambienteBase ?? process.env;
    let shell: Awaited<ReturnType<typeof resolverShell>>;
    try {
      shell = await resolverShell(valorDe(base, 'PATH'), this.opcoes.pastasDeProjeto());
    } catch (erro) {
      this.falhar(registro, 'NAO_ENCONTRADO');
      throw erro;
    }
    let pasta: string;
    try {
      pasta = this.opcoes.pastaDoProjeto(terminal.projetoId);
    } catch (erro) {
      this.falhar(registro, 'UNIDADE_INDISPONIVEL');
      throw erro;
    }
    terminal.comando.caminho = shell.caminho;
    terminal.metadados.shell = shell.nome;

    let utilidade: UtilityProcess;
    try {
      utilidade = await this.garantirUtilidade();
    } catch (erro) {
      this.falhar(registro, 'INESPERADO');
      throw erro;
    }
    // Um encerrar pode ter chegado enquanto o shell era resolvido ou o processo de terminais subia: nesse caso nem se pede o shell.
    if (terminal.estado !== 'iniciando') {
      if (terminal.estado === 'encerrando') {
        terminal.estado = transicao(terminal.estado, 'saiu');
        this.notificar(terminal);
        registro.concluir();
      }
      throw new Error('o terminal foi encerrado antes de iniciar');
    }
    // A conta do perfil vale a de agora (R-17.12): resolvida depois das esperas acima, logo antes de pedir o shell.
    let conta: { pasta: string | null; perfil: string | null };
    try {
      conta = this.opcoes.ambienteDoProjeto?.(terminal.projetoId) ?? { pasta: null, perfil: null };
    } catch (erro) {
      this.falhar(registro, 'INESPERADO');
      throw erro;
    }
    terminal.perfilDeOrigem = conta.perfil;
    const iniciado = new Promise<Terminal>((resolver, rejeitar) => {
      const limite = setTimeout(() => {
        this.pendentes.delete(id);
        // O shell pode nascer depois do prazo: o pedido de encerrar já vai, e o início tardio é encerrado ao chegar.
        this.falhar(registro, 'TEMPO_ESGOTADO');
        if (this.utilidade) this.enviar(this.utilidade, { tipo: 'encerrar', terminalId: id });
        rejeitar(new FalhaDeInicio('o terminal não iniciou a tempo', 'TEMPO_ESGOTADO'));
      }, this.opcoes.prazoDeInicioMs ?? PRAZO_DE_INICIO_MS);
      this.pendentes.set(id, { resolver, rejeitar, limite });
    });
    this.enviar(utilidade, {
      tipo: 'criar',
      terminalId: id,
      caminho: shell.caminho,
      args: terminal.comando.args,
      pasta,
      env: montarAmbiente(base, terminal.envAdicional, { pasta: conta.pasta }),
      colunas: 120,
      linhas: 30,
    });
    return iniciado;
  }

  /** O terminal não vai existir: estado `falha` com o motivo, aviso aos ouvintes e fim resolvido. */
  private falhar(registro: Registro, codigo: CodigoComMotivo): void {
    const { terminal } = registro;
    if (terminal.estado === 'falha' || terminal.estado === 'encerrado') return;
    terminal.estado = transicao(terminal.estado, 'falhou');
    terminal.falha = { causa: 'inicio', codigo };
    terminal.emExecucao = false;
    this.notificar(terminal);
    registro.concluir();
  }

  /** Escreve no terminal; fora do estado vivo é ignorado. */
  escrever(id: string, dados: string): void {
    const registro = this.registros.get(id);
    if (!registro || registro.terminal.estado !== 'vivo' || !this.utilidade) return;
    this.enviar(this.utilidade, { tipo: 'escrever', terminalId: id, dados });
  }

  /**
   * Abre uma porta para uma interface falar com o terminal (escrever, redimensionar, anexar). Devolve a ponta
   * que vai à interface; a outra fica com o processo de terminais, que só aceita aquelas três mensagens.
   */
  async conceder(id: string): Promise<MessagePortMain> {
    const utilidade = await this.garantirUtilidade();
    const canal = new MessageChannelMain();
    utilidade.postMessage({ tipo: 'conceder', terminalId: id, portaId: randomUUID() } satisfies MensagemDoPrincipal, [canal.port1]);
    return canal.port2;
  }

  /** Encerra o terminal e a árvore de processos dele. Resolve quando ele terminou (ou no prazo). */
  async encerrar(id: string): Promise<void> {
    const registro = this.registros.get(id);
    if (!registro) return;
    const { terminal } = registro;
    if (terminal.estado !== 'iniciando' && terminal.estado !== 'vivo') {
      await registro.fim;
      return;
    }
    terminal.estado = transicao(terminal.estado, 'pediu-encerrar');
    terminal.emExecucao = false;
    if (registro.naFila) {
      // Ainda esperava a vez na fila: não há shell, termina aqui (a vez dele, quando chegar, não pede nada).
      terminal.estado = transicao(terminal.estado, 'saiu');
      this.notificar(terminal);
      registro.concluir();
      return;
    }
    this.notificar(terminal);
    const pid = registro.pid;
    // Fechar o pseudoterminal fecha o console; se o vigia estiver anexado a ele nesse instante, o Windows o encerra junto.
    await this.observacao.antesDeEncerrar(id);
    if (this.mecanismos.taskkill && pid !== undefined) await this.encerrarArvoreDoShell(pid);
    if (this.utilidade) this.enviar(this.utilidade, { tipo: 'encerrar', terminalId: id });
    if (this.mecanismos.vigia && pid !== undefined) this.avisarVigia({ t: 'varrer', pid });
    await Promise.race([registro.fim, new Promise<void>((resolver) => setTimeout(resolver, PRAZO_DE_ENCERRAMENTO_MS).unref())]);
  }

  /**
   * Fecha a aba (R-05.10): o terminal sai da lista de abas na hora, o shell e a árvore dele são encerrados e o registro
   * some quando o shell termina. Resolve quando ele terminou (ou no prazo de `encerrar`). Id desconhecido não faz nada.
   */
  async fechar(id: string): Promise<void> {
    const registro = this.registros.get(id);
    if (!registro || registro.fechada) return;
    registro.fechada = true;
    registro.terminal.emExecucao = false;
    this.sessoes.esquecer(id);
    this.notificar(registro.terminal);
    this.avisarSaida(id);
    // O registro fica até o shell terminar de verdade: a saída atrasada ainda precisa dele (aviso ao vigia).
    void registro.fim.then(() => this.registros.delete(id));
    const { estado } = registro.terminal;
    if (estado === 'iniciando' || estado === 'vivo') await this.encerrar(id);
    else await Promise.race([registro.fim, new Promise<void>((resolver) => setTimeout(resolver, PRAZO_DE_ENCERRAMENTO_MS).unref())]);
  }

  /**
   * O que roda, síncrono, no topo de `encerrarTudo`, antes de qualquer terminal ser encerrado (R-19.4): quem guarda o estado das
   * abas o congela aqui. O fechamento do Mimic registra o `before-quit` do supervisor antes de os serviços existirem, e é por este
   * gancho que eles entram na frente do encerramento.
   */
  antesDeEncerrar(gancho: () => void): void {
    this.ganchoAntesDeEncerrar = gancho;
  }

  /** Encerra todos os terminais, o processo de terminais e o vigia. É o que o fechamento do Mimic chama. */
  async encerrarTudo(): Promise<void> {
    try {
      this.ganchoAntesDeEncerrar?.();
    } catch (erro) {
      registrarErro('terminais', 'terminais.antes-de-encerrar', erro);
    }
    this.encerrado = true;
    this.sessoes.congelar();
    await Promise.all([...this.registros.keys()].map((id) => this.encerrar(id)));
    this.utilidade?.kill();
    this.vigia?.stdin?.end();
  }

  /** Faz o fechamento do Mimic encerrar os terminais antes de sair. */
  instalarEncerramento(app: Pick<App, 'on' | 'quit'>): void {
    let encerrando = false;
    let pronto = false;
    app.on('before-quit', (evento) => {
      if (pronto) return;
      evento.preventDefault();
      if (encerrando) return;
      encerrando = true;
      void this.encerrarTudo().finally(() => {
        pronto = true;
        app.quit();
      });
    });
  }

  private notificar(terminal: Terminal): void {
    for (const ouvinte of this.ouvintes) ouvinte(copia(terminal));
  }

  private avisarSaida(terminalId: string): void {
    for (const ouvinte of this.ouvintesDaSaida) ouvinte(terminalId);
  }

  private enviar(utilidade: UtilityProcess, mensagem: MensagemDoPrincipal): void {
    utilidade.postMessage(mensagem);
  }

  private avisarVigia(mensagem: Record<string, string | number>): void {
    try {
      this.vigia?.stdin?.write(`${JSON.stringify(mensagem)}\n`);
    } catch {
      // O vigia pode ter caído; o log já registrou quando isso aconteceu.
    }
  }

  private log(nivel: 'info' | 'aviso' | 'erro', codigo: string, dados: DadosDeLog = {}): void {
    try {
      registrar({ nivel, origem: 'terminais', codigo, dados });
    } catch {
      // Falha de log nunca derruba o terminal.
    }
  }

  private encerrarArvoreDoShell(pid: number): Promise<void> {
    return new Promise((resolver) => {
      execFile(TASKKILL, ['/T', '/F', '/PID', String(pid)], { windowsHide: true }, () => resolver());
    });
  }

  private garantirUtilidade(): Promise<UtilityProcess> {
    if (this.utilidade) return Promise.resolve(this.utilidade);
    this.subindoUtilidade ??= this.subirUtilidade().finally(() => {
      this.subindoUtilidade = undefined;
    });
    return this.subindoUtilidade;
  }

  private async subirUtilidade(): Promise<UtilityProcess> {
    if (this.mecanismos.vigia) this.garantirVigia();
    const caminho = this.opcoes.caminhoTerminais ?? join(__dirname, 'terminais.cjs');
    // O limite inferior vem de antes do fork: o spawn pode demorar e a data de criação do processo não pode ficar abaixo dele.
    this.utilidadeDesde = Date.now() - FOLGA_DE_RELOGIO_MS;
    const utilidade = utilityProcess.fork(caminho, [], { serviceName: 'mimic-terminais', stdio: 'ignore' });
    const pronto = new Promise<void>((resolver, rejeitar) => {
      const limite = setTimeout(() => rejeitar(new Error('o processo de terminais não ficou pronto a tempo')), PRAZO_DE_INICIO_MS);
      utilidade.once('exit', () => {
        clearTimeout(limite);
        rejeitar(new Error('o processo de terminais saiu antes de ficar pronto'));
      });
      utilidade.on('message', (dados: unknown) => {
        const analise = RespostaAoPrincipal.safeParse(dados);
        if (!analise.success) {
          this.log('erro', 'terminais.mensagem-invalida');
          return;
        }
        if (analise.data.tipo === 'pronto') {
          clearTimeout(limite);
          resolver();
        } else {
          this.aoReceber(analise.data);
        }
      });
    });
    utilidade.on('exit', (codigo) => this.aoSairUtilidade(utilidade, codigo));
    await new Promise<void>((resolver) => utilidade.once('spawn', () => resolver()));
    this.utilidade = utilidade;
    if (utilidade.pid !== undefined) this.dadosDaUtilidade.set(utilidade, { pid: utilidade.pid, desde: this.utilidadeDesde });
    // Processo de terminais novo de pé: a queda anterior não pode mais ir a um vigia religado (D-116).
    this.esquecerQueda();
    if (utilidade.pid !== undefined) this.avisarVigia({ t: 'registrar', papel: 'terminais', pid: utilidade.pid, desde: this.utilidadeDesde, ate: Date.now() });
    this.log('info', 'terminais.processo-iniciado', { pid: utilidade.pid ?? 0 });
    try {
      await pronto;
    } catch (erro) {
      this.utilidade = undefined;
      utilidade.kill();
      throw erro;
    }
    return utilidade;
  }

  private garantirVigia(): void {
    if (this.vigia) return;
    const caminho = this.opcoes.caminhoVigia ?? join(__dirname, 'vigia.cjs');
    const filho = spawn(process.execPath, [caminho], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    });
    this.vigia = filho;
    filho.stdin?.on('error', () => undefined);
    createInterface({ input: filho.stdout! }).on('line', (linha) => {
      try {
        const evento = JSON.parse(linha) as { t?: string; motivo?: string; raizes?: number; arvores?: number; pid?: unknown; valor?: unknown; processos?: unknown };
        if (evento.t === 'em-execucao' || evento.t === 'desobservado' || evento.t === 'observacao-parou' || evento.t === 'console') this.observacao.aoEvento(evento);
        else if (evento.t === 'varreu') this.log('info', 'vigia.varreu', { estado: `${evento.motivo ?? ''} raizes=${evento.raizes ?? 0} arvores=${evento.arvores ?? 0}` });
        else if (evento.t === 'falha') this.log('erro', 'vigia.falha', { estado: evento.motivo ?? '' });
      } catch {
        // Linha que não é JSON: ignorada.
      }
    });
    filho.on('error', (erro) => registrarErro('terminais', 'vigia.erro', erro));
    filho.on('exit', (codigo) => {
      if (this.vigia === filho) this.vigia = undefined;
      // O vigia que caiu já não consulta console nenhum: quem esperava a confirmação segue.
      this.observacao.vigiaCaiu();
      this.log(this.encerrado ? 'info' : 'erro', 'vigia.saiu', { estado: String(codigo ?? -1) });
      if (!this.encerrado && this.vigia === undefined) this.religarVigia();
    });
    this.avisarVigia({ t: 'registrar', papel: 'principal', pid: process.pid, desde: Date.now() - process.uptime() * 1000 - FOLGA_DE_RELOGIO_MS, ate: Date.now() });
    this.log('info', 'vigia.iniciado', { pid: filho.pid ?? 0 });
  }

  /** O vigia caiu sem o Mimic estar fechando: sobe outro e reenvia o registro de principal, terminais e shells vivos. */
  private religarVigia(): void {
    const agora = Date.now();
    this.religacoes = this.religacoes.filter((instante) => agora - instante < 60_000);
    if (this.religacoes.length >= RELIGACOES_POR_MINUTO) {
      this.log('erro', 'vigia.desistiu');
      return;
    }
    this.religacoes.push(agora);
    this.garantirVigia();
    const mensagens = mensagensDeReligar({
      agora: Date.now(),
      ...(this.utilidade?.pid !== undefined ? { utilidade: { pid: this.utilidade.pid, desde: this.utilidadeDesde } } : {}),
      ...(this.utilidadeCaida ? { utilidadeCaida: this.utilidadeCaida } : {}),
      shells: [...this.registros.values()].map((registro) => ({
        ...(registro.pid !== undefined ? { pid: registro.pid } : {}),
        desde: registro.desde,
        estado: registro.terminal.estado,
        ...(registro.caiuComUtilidadeEm !== undefined ? { caiuComUtilidadeEm: registro.caiuComUtilidadeEm } : {}),
      })),
    });
    for (const mensagem of mensagens) this.avisarVigia(mensagem);
    this.observacao.reenviar();
    this.log('info', 'vigia.religado');
  }

  private aoReceber(resposta: RespostaAoPrincipal): void {
    if (resposta.tipo === 'recusada') {
      this.log('erro', 'terminais.recusada', { estado: resposta.motivo });
      return;
    }
    if (resposta.tipo === 'pronto') return;
    const registro = this.registros.get(resposta.terminalId);
    if (!registro) {
      // Terminal que já saiu da lista (reiniciado depois de estourar o prazo): se o shell nasceu tarde, é encerrado agora.
      if (resposta.tipo === 'iniciou' && this.utilidade) {
        this.enviar(this.utilidade, { tipo: 'encerrar', terminalId: resposta.terminalId });
        this.log('erro', 'terminal.iniciou-tarde', { pid: resposta.pid });
      }
      return;
    }
    const { terminal } = registro;
    if (terminal.estado === 'falha' || terminal.estado === 'encerrado') {
      // Resposta atrasada de um terminal que já foi dado como perdido: se o shell nasceu, é encerrado agora.
      if (resposta.tipo === 'iniciou') {
        registro.pid = resposta.pid;
        this.avisarVigia({ t: 'registrar', papel: 'shell', pid: resposta.pid, desde: registro.desde, ate: Date.now() });
        if (this.utilidade) this.enviar(this.utilidade, { tipo: 'encerrar', terminalId: terminal.id });
        this.log('erro', 'terminal.iniciou-tarde', { pid: resposta.pid });
      } else if (resposta.tipo === 'saiu' && registro.pid !== undefined) {
        this.avisarVigia({ t: 'remover', pid: registro.pid });
      }
      return;
    }
    if (resposta.tipo === 'iniciou') {
      registro.pid = resposta.pid;
      const pedidoDeEncerrar = terminal.estado === 'encerrando';
      terminal.estado = transicao(terminal.estado, 'iniciou');
      this.avisarVigia({ t: 'registrar', papel: 'shell', pid: resposta.pid, desde: registro.desde, ate: Date.now() });
      if (pedidoDeEncerrar && this.utilidade) {
        this.enviar(this.utilidade, { tipo: 'encerrar', terminalId: terminal.id });
        // O pedido veio antes de haver PID: o reforço do vigia também só pode ser acionado agora.
        if (this.mecanismos.vigia) this.avisarVigia({ t: 'varrer', pid: resposta.pid });
      }
      this.log('info', 'terminal.criado', { operacao: terminal.metadados.shell ?? '', pid: resposta.pid });
      this.notificar(terminal);
      // Todo terminal que fica vivo é observado aqui (a interface não pede): "em execução" e a sessão do Claude dependem disso.
      this.observacao.observar(terminal.id);
      this.resolverPendente(terminal.id, (pendente) => pendente.resolver(copia(terminal)));
    } else if (resposta.tipo === 'falhou') {
      terminal.estado = transicao(terminal.estado, 'falhou');
      // O texto do pseudoterminal vai só ao log; a aba mostra o motivo fixo da spec.
      terminal.falha = { causa: 'inicio', codigo: 'INESPERADO' };
      terminal.emExecucao = false;
      this.sessoes.congelarAba(terminal.id);
      this.log('erro', 'terminal.falhou', { estado: resposta.motivo });
      this.notificar(terminal);
      this.avisarSaida(terminal.id);
      this.resolverPendente(terminal.id, (pendente) => pendente.rejeitar(new FalhaDeInicio(resposta.motivo, 'INESPERADO')));
      registro.concluir();
    } else {
      terminal.estado = transicao(terminal.estado, 'saiu');
      terminal.codigoSaida = resposta.codigo;
      terminal.emExecucao = false;
      // Shell que sai (ou é encerrado) com o Claude dentro não limpa a sessão (R-19.4).
      this.sessoes.congelarAba(terminal.id);
      if (registro.pid !== undefined) this.avisarVigia({ t: 'remover', pid: registro.pid });
      this.observacao.aoTerminalSair(terminal.id);
      this.log('info', 'terminal.encerrado', { estado: String(resposta.codigo) });
      this.notificar(terminal);
      this.avisarSaida(terminal.id);
      registro.concluir();
    }
  }

  private resolverPendente(id: string, acao: (pendente: Pendente) => void): void {
    const pendente = this.pendentes.get(id);
    if (!pendente) return;
    clearTimeout(pendente.limite);
    this.pendentes.delete(id);
    acao(pendente);
  }

  private esquecerQueda(): void {
    this.utilidadeCaida = undefined;
    for (const registro of this.registros.values()) delete registro.caiuComUtilidadeEm;
  }

  /** O processo de terminais morreu: todo terminal que dependia dele falha. O vigia cuida das árvores. */
  private aoSairUtilidade(utilidade: UtilityProcess, codigo: number | undefined): void {
    if (this.utilidade === utilidade) this.utilidade = undefined;
    this.log('info', 'terminais.processo-saiu', { estado: String(codigo ?? -1) });
    this.observacao.esquecerTudo();
    const agora = Date.now();
    const caido = this.dadosDaUtilidade.get(utilidade);
    if (caido) this.utilidadeCaida = { ...caido, em: agora };
    for (const registro of this.registros.values()) {
      const { terminal } = registro;
      if (terminal.estado === 'encerrado' || terminal.estado === 'falha') continue;
      // Se o vigia morrer na mesma queda e for religado, este shell é reenviado a ele com a data original.
      if (registro.pid !== undefined) registro.caiuComUtilidadeEm = agora;
      // Quem ainda nem tinha iniciado falhou ao iniciar; os demais foram encerrados pela queda (F-05, "Erros").
      terminal.falha = { causa: terminal.estado === 'iniciando' ? 'inicio' : 'queda', codigo: 'INESPERADO' };
      terminal.emExecucao = false;
      // A queda do processo de terminais fora do encerramento não limpa sessão (R-19.4).
      this.sessoes.congelarAba(terminal.id);
      terminal.estado = transicao(terminal.estado, 'falhou');
      this.notificar(terminal);
      this.avisarSaida(terminal.id);
      this.resolverPendente(terminal.id, (pendente) => pendente.rejeitar(new Error('o processo de terminais caiu')));
      registro.concluir();
    }
  }
}
