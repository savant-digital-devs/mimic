// Supervisor de terminais, no processo principal. Só ele cria e encerra terminais (R-05.15): a interface nunca
// fala com o processo de terminais para isso. Cuida do ciclo de vida do processo de terminais (utilityProcess), do
// vigia (processo auxiliar que encerra árvores de shell órfãs) e do estado de cada terminal.
// Nada aqui registra conteúdo de terminal nem variáveis de ambiente.
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { MessageChannelMain, utilityProcess, type App, type MessagePortMain, type UtilityProcess } from 'electron';
import { transicao } from '../../terminais/maquina-estados';
import { RespostaAoPrincipal, type MensagemDoPrincipal } from '../../terminais/mensagens';
import { registrar, registrarErro, type DadosDeLog } from '../log/log';
import { montarAmbiente } from './ambiente';
import type { Terminal } from './entidade';
import { resolverShell } from './resolver-shell';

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
  /** Pasta de trabalho do projeto; vem do cadastro de projetos, nunca da interface. */
  pastaDoProjeto(projetoId: string): string;
  /** Todas as pastas de projeto abertas: o resolvedor de shell não executa nada que esteja dentro delas. */
  pastasDeProjeto(): string[];
  /** Arquivo do processo de terminais. Padrão: terminais.cjs ao lado do principal. */
  caminhoTerminais?: string;
  /** Arquivo do vigia. Padrão: vigia.cjs ao lado do principal. */
  caminhoVigia?: string;
  /** Padrão: process.env. */
  ambienteBase?: NodeJS.ProcessEnv;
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
/** Espera máxima pela confirmação do vigia de que deixou de consultar o console de um shell que vai ser encerrado. */
const PRAZO_DE_DESOBSERVAR_MS = 1000;
const SISTEMA = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
const TASKKILL = join(SISTEMA, 'taskkill.exe');

function copia(terminal: Terminal): Terminal {
  return { ...terminal, comando: { ...terminal.comando, args: [...terminal.comando.args] }, envAdicional: { ...terminal.envAdicional }, metadados: { ...terminal.metadados } };
}

function valorDe(env: NodeJS.ProcessEnv, nome: string): string {
  const chave = Object.keys(env).find((candidata) => candidata.toUpperCase() === nome);
  return (chave && env[chave]) || '';
}

export class Supervisor {
  private readonly registros = new Map<string, Registro>();
  private readonly pendentes = new Map<string, Pendente>();
  private readonly ouvintes: ((terminal: Terminal) => void)[] = [];
  private readonly ouvintesEmExecucao: ((terminalId: string, valor: boolean) => void)[] = [];
  /** Terminais cujo "em execução" o vigia observa: reenviados se o vigia for religado. */
  private readonly observados = new Set<string>();
  /** Quem espera o vigia confirmar que deixou de consultar o console de um shell (PID -> confirmações pendentes). */
  private readonly esperandoDesobservar = new Map<number, (() => void)[]>();
  private readonly mecanismos: Mecanismos;
  private utilidade: UtilityProcess | undefined;
  private subindoUtilidade: Promise<UtilityProcess> | undefined;
  private vigia: ChildProcess | undefined;
  private encerrado = false;
  private religacoes: number[] = [];
  private utilidadeDesde = 0;

  constructor(private readonly opcoes: OpcoesSupervisor) {
    this.mecanismos = { taskkill: opcoes.mecanismos?.taskkill ?? false, vigia: opcoes.mecanismos?.vigia ?? true };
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

  /** Avisa quando um terminal observado passa a ter (ou deixa de ter) programa rodando no shell. */
  aoEmExecucao(ouvinte: (terminalId: string, valor: boolean) => void): void {
    this.ouvintesEmExecucao.push(ouvinte);
  }

  /**
   * Pede ao vigia para observar se o shell do terminal está rodando algum programa (R-01.9). O primeiro aviso chega logo;
   * depois, só mudanças, com no máximo 1 s de atraso. Precisa do vigia ligado; terminal sem shell vivo é ignorado.
   */
  observar(id: string): void {
    const registro = this.registros.get(id);
    if (!registro || registro.pid === undefined || registro.terminal.estado !== 'vivo') return;
    this.observados.add(id);
    this.avisarVigia({ t: 'observar', pid: registro.pid });
  }

  listar(projetoId: string): Terminal[] {
    return [...this.registros.values()].filter((r) => r.terminal.projetoId === projetoId).map((r) => copia(r.terminal));
  }

  /** Cria um terminal de shell na pasta do projeto. Resolve quando o shell está vivo; rejeita se não subir. */
  async criar(projetoId: string, opcoes: { args?: string[] } = {}): Promise<Terminal> {
    const base = this.opcoes.ambienteBase ?? process.env;
    const shell = await resolverShell(valorDe(base, 'PATH'), this.opcoes.pastasDeProjeto());
    const pasta = this.opcoes.pastaDoProjeto(projetoId);
    const args = opcoes.args ?? ['-NoLogo'];
    const id = randomUUID();
    const envAdicional = { TERM_PROGRAM: 'Mimic', COLORTERM: 'truecolor' };
    const terminal: Terminal = {
      id,
      projetoId,
      tipo: 'shell',
      comando: { caminho: shell.caminho, args },
      envAdicional,
      metadados: { shell: shell.nome },
      estado: 'iniciando',
    };
    let concluir: () => void = () => undefined;
    const fim = new Promise<void>((resolver) => (concluir = resolver));
    const registro: Registro = { terminal, fim, concluir, desde: Date.now() - FOLGA_DE_RELOGIO_MS };
    this.registros.set(id, registro);

    let utilidade: UtilityProcess;
    try {
      utilidade = await this.garantirUtilidade();
    } catch (erro) {
      this.falhar(registro);
      throw erro;
    }
    // Um encerrar pode ter chegado enquanto o processo de terminais subia: nesse caso nem se pede o shell.
    if (terminal.estado !== 'iniciando') {
      terminal.estado = transicao(terminal.estado, 'saiu');
      this.notificar(terminal);
      registro.concluir();
      throw new Error('o terminal foi encerrado antes de iniciar');
    }
    const iniciado = new Promise<Terminal>((resolver, rejeitar) => {
      const limite = setTimeout(() => {
        this.pendentes.delete(id);
        // O shell pode nascer depois do prazo: o pedido de encerrar já vai, e o início tardio é encerrado ao chegar.
        this.falhar(registro);
        if (this.utilidade) this.enviar(this.utilidade, { tipo: 'encerrar', terminalId: id });
        rejeitar(new Error('o terminal não iniciou a tempo'));
      }, this.opcoes.prazoDeInicioMs ?? PRAZO_DE_INICIO_MS);
      this.pendentes.set(id, { resolver, rejeitar, limite });
    });
    this.enviar(utilidade, {
      tipo: 'criar',
      terminalId: id,
      caminho: shell.caminho,
      args,
      pasta,
      env: montarAmbiente(base, envAdicional),
      colunas: 120,
      linhas: 30,
    });
    return iniciado;
  }

  /** O terminal não vai existir: estado `falha`, aviso aos ouvintes e fim resolvido. */
  private falhar(registro: Registro): void {
    const { terminal } = registro;
    if (terminal.estado === 'falha' || terminal.estado === 'encerrado') return;
    terminal.estado = transicao(terminal.estado, 'falhou');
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
    this.notificar(terminal);
    const pid = registro.pid;
    // Fechar o pseudoterminal fecha o console; se o vigia estiver anexado a ele nesse instante, o Windows o encerra junto.
    if (pid !== undefined && this.observados.delete(id)) await this.desobservar(pid);
    if (this.mecanismos.taskkill && pid !== undefined) await this.encerrarArvoreDoShell(pid);
    if (this.utilidade) this.enviar(this.utilidade, { tipo: 'encerrar', terminalId: id });
    if (this.mecanismos.vigia && pid !== undefined) this.avisarVigia({ t: 'varrer', pid });
    await Promise.race([registro.fim, new Promise<void>((resolver) => setTimeout(resolver, PRAZO_DE_ENCERRAMENTO_MS).unref())]);
  }

  /** Encerra todos os terminais, o processo de terminais e o vigia. É o que o fechamento do Mimic chama. */
  async encerrarTudo(): Promise<void> {
    this.encerrado = true;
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

  /** Pede ao vigia para deixar de consultar o console do shell e espera a confirmação (ou o prazo, ou o vigia cair). */
  private desobservar(pid: number): Promise<void> {
    if (!this.vigia?.stdin?.writable) return Promise.resolve();
    return new Promise<void>((resolver) => {
      const limite = setTimeout(concluir, PRAZO_DE_DESOBSERVAR_MS);
      const lista = this.esperandoDesobservar.get(pid) ?? [];
      lista.push(concluir);
      this.esperandoDesobservar.set(pid, lista);
      this.avisarVigia({ t: 'desobservar', pid });
      function concluir(): void {
        clearTimeout(limite);
        resolver();
      }
    });
  }

  private confirmarDesobservar(pid: number | undefined): void {
    if (pid === undefined) {
      for (const lista of this.esperandoDesobservar.values()) for (const concluir of lista) concluir();
      this.esperandoDesobservar.clear();
      return;
    }
    for (const concluir of this.esperandoDesobservar.get(pid) ?? []) concluir();
    this.esperandoDesobservar.delete(pid);
  }

  private aoAvisoDeExecucao(pid: number, valor: boolean): void {
    for (const [id, registro] of this.registros) {
      if (registro.pid !== pid || !this.observados.has(id) || registro.terminal.estado !== 'vivo') continue;
      for (const ouvinte of this.ouvintesEmExecucao) ouvinte(id, valor);
    }
  }

  private log(nivel: 'info' | 'erro', codigo: string, dados: DadosDeLog = {}): void {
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
        const evento = JSON.parse(linha) as { t?: string; motivo?: string; raizes?: number; arvores?: number; pid?: unknown; valor?: unknown };
        if (evento.t === 'em-execucao') {
          if (typeof evento.pid === 'number' && typeof evento.valor === 'boolean') this.aoAvisoDeExecucao(evento.pid, evento.valor);
        } else if (evento.t === 'desobservado') {
          if (typeof evento.pid === 'number') this.confirmarDesobservar(evento.pid);
        } else if (evento.t === 'varreu') this.log('info', 'vigia.varreu', { estado: `${evento.motivo ?? ''} raizes=${evento.raizes ?? 0} arvores=${evento.arvores ?? 0}` });
        else if (evento.t === 'falha') this.log('erro', 'vigia.falha', { estado: evento.motivo ?? '' });
      } catch {
        // Linha que não é JSON: ignorada.
      }
    });
    filho.on('error', (erro) => registrarErro('terminais', 'vigia.erro', erro));
    filho.on('exit', (codigo) => {
      if (this.vigia === filho) this.vigia = undefined;
      // O vigia que caiu já não consulta console nenhum: quem esperava a confirmação segue.
      this.confirmarDesobservar(undefined);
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
    if (this.utilidade?.pid !== undefined) this.avisarVigia({ t: 'registrar', papel: 'terminais', pid: this.utilidade.pid, desde: this.utilidadeDesde, ate: Date.now() });
    for (const registro of this.registros.values()) {
      const vivo = registro.terminal.estado === 'vivo' || registro.terminal.estado === 'encerrando';
      if (vivo && registro.pid !== undefined) this.avisarVigia({ t: 'registrar', papel: 'shell', pid: registro.pid, desde: registro.desde, ate: Date.now() });
      if (registro.terminal.estado === 'vivo' && registro.pid !== undefined && this.observados.has(registro.terminal.id)) this.avisarVigia({ t: 'observar', pid: registro.pid });
    }
    this.log('info', 'vigia.religado');
  }

  private aoReceber(resposta: RespostaAoPrincipal): void {
    if (resposta.tipo === 'recusada') {
      this.log('erro', 'terminais.recusada', { estado: resposta.motivo });
      return;
    }
    if (resposta.tipo === 'pronto') return;
    const registro = this.registros.get(resposta.terminalId);
    if (!registro) return;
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
      this.resolverPendente(terminal.id, (pendente) => pendente.resolver(copia(terminal)));
    } else if (resposta.tipo === 'falhou') {
      terminal.estado = transicao(terminal.estado, 'falhou');
      this.log('erro', 'terminal.falhou', { estado: resposta.motivo });
      this.notificar(terminal);
      this.resolverPendente(terminal.id, (pendente) => pendente.rejeitar(new Error(resposta.motivo)));
      registro.concluir();
    } else {
      terminal.estado = transicao(terminal.estado, 'saiu');
      terminal.codigoSaida = resposta.codigo;
      if (registro.pid !== undefined) this.avisarVigia({ t: 'remover', pid: registro.pid });
      this.observados.delete(terminal.id);
      this.log('info', 'terminal.encerrado', { estado: String(resposta.codigo) });
      this.notificar(terminal);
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

  /** O processo de terminais morreu: todo terminal que dependia dele falha. O vigia cuida das árvores. */
  private aoSairUtilidade(utilidade: UtilityProcess, codigo: number | undefined): void {
    if (this.utilidade === utilidade) this.utilidade = undefined;
    this.log('info', 'terminais.processo-saiu', { estado: String(codigo ?? -1) });
    this.observados.clear();
    for (const registro of this.registros.values()) {
      const { terminal } = registro;
      if (terminal.estado === 'encerrado' || terminal.estado === 'falha') continue;
      terminal.estado = transicao(terminal.estado, 'falhou');
      this.notificar(terminal);
      this.resolverPendente(terminal.id, (pendente) => pendente.rejeitar(new Error('o processo de terminais caiu')));
      registro.concluir();
    }
  }
}
