// Supervisor dos servidores de linguagem, no processo principal (R-15.4 a R-15.7, D-085 item 6). Só ele inicia e encerra
// servidor: sob demanda (no primeiro documento da linguagem), com a conferência de integridade antes, o `initialize` com
// prazo de 10 s, o reinício automático depois de queda (até 3 vezes, esperando 1, 5 e 15 s; a contagem zera depois de 10
// minutos sem queda), o teto de memória da árvore de processos (uma vez reinicia, na segunda para), a ociosidade (10 minutos
// sem documento) e o projeto inativo (30 minutos). Nada disso segura a edição: tudo aqui é assíncrono e fora do caminho da
// tecla. O que cada servidor diz não vai para o log; o log leva só o id do servidor e o estado.
import {
  PRAZO_DE_INICIO_MS,
  type EstadoDoServidor,
  type ItemDeConfianca,
  type MotivoDeIndisponivel,
  type ServidorDeLinguagem,
} from '../../compartilhado/linguagem/contrato';
import type { ProgramasDoProjeto } from '../arquivos/apoio-da-linguagem';
import type { VerificacaoDaLinguagem } from '../arquivos/servidores-de-linguagem';
import { registrar } from '../log/log';
import { ambienteDoServidor } from './ambiente';
import { caminhoParaEndereco } from './enderecos';
import type { ContextoDoComando, DefinicaoDeServidor } from './inventario';
import { medirMemoriaDasArvores, type MedidorDeMemoria } from './memoria';
import { BORDAS_DE_VERDADE, FalhaDoPedido, iniciarProcesso, type BordasDoProcesso, type ProcessoDeServidor } from './processo';

/** Os tempos de R-15.4 e R-15.5. A configuração de teste os reduz (D-092); o uso diário usa estes. */
export interface TemposDoSupervisor {
  /** Espera antes de cada reinício automático; o tamanho da lista é o número de reinícios. */
  esperasDeReinicioMs: readonly number[];
  /** Sem queda por este tempo, a contagem de quedas zera. */
  janelaDeQuedasMs: number;
  /** Sem documento aberto por este tempo, o servidor encerra. */
  ociosoMs: number;
  /** Projeto que não é o ativo por este tempo tem os servidores dele encerrados até voltar. */
  projetoInativoMs: number;
  /** De quanto em quanto tempo a memória das árvores é medida. */
  intervaloDaMemoriaMs: number;
}

export const TEMPOS_PADRAO: TemposDoSupervisor = {
  esperasDeReinicioMs: [1_000, 5_000, 15_000],
  janelaDeQuedasMs: 10 * 60_000,
  ociosoMs: 10 * 60_000,
  projetoInativoMs: 30 * 60_000,
  intervaloDaMemoriaMs: 60_000,
};

/** O que o cliente do Mimic declara aos servidores: o que o editor sabe desenhar e o que o intermediário responde. */
const CAPACIDADES_DO_CLIENTE = {
  general: { markdown: { parser: 'marked' }, positionEncodings: ['utf-16'] },
  textDocument: {
    synchronization: { dynamicRegistration: false, didSave: false, willSave: false },
    completion: {
      completionItem: { snippetSupport: true, documentationFormat: ['markdown', 'plaintext'], insertReplaceSupport: false },
      completionList: { itemDefaults: ['commitCharacters', 'editRange', 'insertTextFormat'] },
      contextSupport: true,
    },
    hover: { contentFormat: ['markdown', 'plaintext'] },
    signatureHelp: {
      contextSupport: true,
      signatureInformation: { documentationFormat: ['markdown', 'plaintext'], parameterInformation: { labelOffsetSupport: true }, activeParameterSupport: true },
    },
    publishDiagnostics: { versionSupport: true, relatedInformation: false },
    // Fatia 14 (D-231 a D-233): navegação, referências, renomear com preparo, formatar e correções com a edição dentro da
    // resposta (sem `resolveSupport`: o TypeScript manda a edição junto; correção que só traz comando é descartada).
    definition: { linkSupport: true },
    typeDefinition: { linkSupport: true },
    implementation: { linkSupport: true },
    references: {},
    rename: { prepareSupport: true },
    formatting: {},
    codeAction: { codeActionLiteralSupport: { codeActionKind: { valueSet: ['quickfix', 'source.organizeImports'] } }, isPreferredSupport: true },
  },
  // `configuration`: respondida pela lista fechada do inventário. Edição pedida pelo servidor e pastas de trabalho: não. As
  // edições de renomear e das correções vêm na resposta e passam pelo aplicador (R-15.12): só edição de texto, sem criar,
  // renomear ou apagar arquivo.
  workspace: { configuration: true, applyEdit: false, workspaceFolders: false, workspaceEdit: { documentChanges: true, resourceOperations: [] } },
  window: { workDoneProgress: false, showDocument: { support: false } },
};

/**
 * Para o servidor que avisa quando carrega o projeto (D-256): o mesmo cliente, declarando o progresso de trabalho. Só ele
 * recebe a declaração; os outros nem mandariam o progresso que o Mimic não usa.
 */
const CAPACIDADES_COM_PROGRESSO = { ...CAPACIDADES_DO_CLIENTE, window: { ...CAPACIDADES_DO_CLIENTE.window, workDoneProgress: true } };

/**
 * Sem nenhum sinal do servidor (progresso, problemas ou resposta) por este tempo depois do primeiro documento, o estado
 * "carregando" acaba sozinho (D-256): um servidor que não avisa não fica preso nele.
 */
export const ESPERA_MAXIMA_DO_CARREGAMENTO_MS = 30_000;
/** Trabalhos de progresso em andamento guardados por instância: um servidor que só começa e nunca termina não cresce a lista. */
const MAXIMO_DE_TRABALHOS = 32;

export interface InstanciaDeServidor {
  /** O id do servidor, mais o projeto quando o escopo é `projeto`. */
  readonly chave: string;
  readonly definicao: DefinicaoDeServidor;
  readonly projetoId: string | null;
  estado(): EstadoDoServidor;
  /** As capacidades que o servidor declarou no `initialize`; `null` fora de `pronto`. */
  capacidades(): Readonly<Record<string, unknown>> | null;
  /** Inicia o servidor se ele está parado. Quem está em erro, parado por memória ou indisponível só volta por `reiniciar`. */
  garantir(): void;
  /** Pedido ao servidor; fora de `pronto` rejeita com `FalhaDoPedido('encerrado')`. */
  pedir(metodo: string, params: unknown, opcoes: { prazoMs: number; sinal?: AbortSignal }): Promise<unknown>;
  /** Aviso ao servidor; fora de `pronto` não faz nada. */
  avisar(metodo: string, params: unknown): void;
  /** O contexto com que o processo atual foi montado (a configuração do Python depende dele, D-244); `null` sem processo. */
  contextoDoComando?(): ContextoDoComando | null;
}

export interface OuvintesDoSupervisor {
  /** O servidor acabou de ficar `pronto` (primeira vez ou depois de reiniciar): é a hora de reabrir os documentos nele (R-15.5). */
  aoPronto(instancia: InstanciaDeServidor): void;
  aoMudarEstado(instancia: InstanciaDeServidor): void;
  aoAviso(instancia: InstanciaDeServidor, metodo: string, params: unknown): void;
  /** Pedido do servidor ao editor: quem responde é o intermediário, nunca a interface. */
  aoPedido(instancia: InstanciaDeServidor, metodo: string, params: unknown): unknown;
  /** Quantos documentos estão abertos na instância (decide a ociosidade). */
  documentosDe(instancia: InstanciaDeServidor): number;
}

export interface OpcoesDoSupervisor {
  definicoes: readonly DefinicaoDeServidor[];
  /** Confere os arquivos dos servidores contra o inventário; chamada uma vez por sessão que dá certo. */
  verificar(): Promise<VerificacaoDaLinguagem>;
  /** Pasta real do projeto aberto e disponível; `null` se não há. */
  raizDoProjeto(projetoId: string): string | null;
  versao: string;
  /**
   * A pasta do projeto é confiável (R-15.8; a confiança guardada nos dados do Mimic, D-243). Sem a função, todo projeto é
   * restrito. Iniciado como administrador, quem liga responde sempre `false`.
   */
  confiavel?: (projetoId: string) => boolean;
  /** Os programas da pasta que a confiança libera (D-244), lidos só em projeto confiável, a cada início do servidor. */
  programasDoProjeto?: (raiz: string) => Promise<ProgramasDoProjeto>;
  /** O que a pasta tem e só roda com confiança, já detectado (D-243); decide os servidores com `soCom`. */
  pedemConfianca?: (projetoId: string) => readonly ItemDeConfianca[];
  /**
   * O número maior do TypeScript do projeto (R-15.9, D-241), lido a cada início do servidor que o usa; `null` se não há ou
   * não se sabe. Só leitura de arquivo: nada da pasta é executado.
   */
  versaoMaiorDoTypeScript?: (raiz: string) => Promise<number | null>;
  tempos?: Partial<TemposDoSupervisor>;
  bordas?: BordasDoProcesso;
  medirMemoria?: MedidorDeMemoria;
  ambienteBase?: () => NodeJS.ProcessEnv;
}

export interface SupervisorDeServidores {
  /** O inventário com que o supervisor foi criado. */
  readonly definicoes: readonly DefinicaoDeServidor[];
  /** Liga quem recebe os eventos (o intermediário). Antes disso nenhum servidor inicia. */
  ligar(ouvintes: OuvintesDoSupervisor): void;
  /** As instâncias que atendem a linguagem no projeto (criadas paradas na primeira vez). */
  instanciasPara(projetoId: string, linguagem: string): InstanciaDeServidor[];
  /** O estado de cada servidor do inventário para o projeto, na ordem do inventário. */
  estadoPara(projetoId: string): ServidorDeLinguagem[];
  /** "Reiniciar" (R-15.5); `false` se o servidor não existe. */
  reiniciar(projetoId: string, servidorId: string): boolean;
  /** O número de documentos de uma instância mudou: reavalia a ociosidade. */
  documentosMudaram(instancia: InstanciaDeServidor): void;
  /** O projeto ativo mudou (ou não há nenhum): conta a inatividade dos servidores de projeto. */
  projetoAtivo(projetoId: string | null): void;
  /** O projeto saiu da barra: os servidores dele encerram. */
  projetoFechou(projetoId: string): void;
  /** O projeto está em modo restrito (R-15.8): nenhum servidor que executa código da pasta inicia nele. */
  restrito(projetoId: string): boolean;
  /**
   * A confiança no projeto mudou (fatia 16: "Confiar nesta pasta" e revogar). Revogada, os servidores que exigem confiança
   * encerram na hora e ficam "indisponível: modo restrito"; concedida, voltam a "parado" e iniciam se há documento deles.
   */
  confiancaMudou(projetoId: string): void;
  /** Encerra tudo (saída do Mimic). Resolve quando nenhum servidor está de pé. */
  encerrar(): Promise<void>;
}

class Instancia implements InstanciaDeServidor {
  readonly chave: string;
  private atual: EstadoDoServidor = 'parado';
  private motivo: MotivoDeIndisponivel | null = null;
  private processo: ProcessoDeServidor | undefined;
  private declaradas: Record<string, unknown> | null = null;
  /** Instantes das quedas dentro da janela. */
  private quedas: number[] = [];
  private reiniciadoPorMemoria = false;
  private reinicio: NodeJS.Timeout | undefined;
  /**
   * O projeto ainda está carregando no servidor (D-256), para os servidores com `avisaCarregamento`: os trabalhos de
   * progresso começados e não terminados, e se ainda não veio nenhum sinal depois do primeiro documento. Só o estado
   * atravessa para a interface; título e mensagem do progresso são texto do servidor e ficam aqui.
   */
  private trabalhos = new Set<string | number>();
  private semSinal = false;
  private abriuDocumento = false;
  private esperaDoCarregamento: NodeJS.Timeout | undefined;
  /** Cresce a cada início e a cada parada: o que é de uma geração antiga é ignorado. */
  private geracao = 0;
  ocioso: NodeJS.Timeout | undefined;
  inativo: NodeJS.Timeout | undefined;
  /** Parado porque o projeto ficou inativo: volta sozinho quando o projeto voltar a ser o ativo. */
  suspenso = false;

  constructor(
    readonly definicao: DefinicaoDeServidor,
    readonly projetoId: string | null,
    private readonly dono: {
      opcoes: OpcoesDoSupervisor;
      tempos: TemposDoSupervisor;
      ouvintes(): OuvintesDoSupervisor | undefined;
      verificar(): Promise<VerificacaoDaLinguagem>;
      /** O servidor executa código da pasta e o projeto não é confiável: não pode iniciar (R-15.8). */
      bloqueado(definicao: DefinicaoDeServidor, projetoId: string | null): boolean;
      /** O projeto (não o compartilhado) é confiável agora. */
      confiavel(projetoId: string | null): boolean;
    },
  ) {
    this.chave = projetoId === null ? definicao.id : `${definicao.id}|${projetoId}`;
  }

  private contexto: ContextoDoComando | null = null;
  contextoDoComando = (): ContextoDoComando | null => (this.processo ? this.contexto : null);
  estado = (): EstadoDoServidor => this.atual;
  capacidades = (): Readonly<Record<string, unknown>> | null => (this.atual === 'pronto' ? this.declaradas : null);
  pid = (): number | undefined => this.processo?.pid;

  paraAInterface(): ServidorDeLinguagem {
    const { id, nome, linguagens } = this.definicao;
    const estado = this.atual === 'pronto' && this.carregando() ? 'carregando' : this.atual;
    return { id, nome, linguagens: [...linguagens], estado, motivo: this.motivo, reiniciadoPorMemoria: this.reiniciadoPorMemoria };
  }

  /** Pronto para pedidos, mas ainda carregando o projeto (D-256): é o que a barra mostra como "carregando". */
  carregando(): boolean {
    return this.trabalhos.size > 0 || (this.semSinal && this.abriuDocumento);
  }

  /** Começa a contar o carregamento de um processo (`semSinal`: no `pronto`, à espera do primeiro sinal) ou o esquece. */
  private zerarCarregamento(semSinal: boolean): void {
    clearTimeout(this.esperaDoCarregamento);
    this.esperaDoCarregamento = undefined;
    this.trabalhos.clear();
    this.abriuDocumento = false;
    this.semSinal = semSinal && this.definicao.avisaCarregamento === true;
  }

  /** Muda o que conta para o carregamento e avisa a interface só quando o "carregando" liga ou desliga. */
  private mudarCarregamento(mudanca: () => void): void {
    const antes = this.carregando();
    mudanca();
    if (!this.semSinal) {
      clearTimeout(this.esperaDoCarregamento);
      this.esperaDoCarregamento = undefined;
    }
    if (antes !== this.carregando() && this.atual === 'pronto') this.dono.ouvintes()?.aoMudarEstado(this);
  }

  /**
   * O servidor recebeu (ou vai receber, no `aoPronto`) o primeiro documento: liga o "carregando" até o primeiro sinal, com
   * prazo. Sem documento nenhum (reiniciado à mão, sem aba), o servidor não tem o que carregar e fica "pronto".
   */
  private esperarCarregamento(): void {
    if (!this.semSinal || this.abriuDocumento || !this.processo) return;
    const processo = this.processo;
    this.mudarCarregamento(() => (this.abriuDocumento = true));
    this.esperaDoCarregamento = setTimeout(() => {
      this.esperaDoCarregamento = undefined;
      if (this.processo === processo) this.sinal();
    }, ESPERA_MAXIMA_DO_CARREGAMENTO_MS);
    this.esperaDoCarregamento.unref?.();
  }

  /** Um sinal de que o servidor já atende: progresso, problemas publicados ou resposta a um pedido. */
  private sinal(): void {
    if (this.semSinal) this.mudarCarregamento(() => (this.semSinal = false));
  }

  /**
   * O que o servidor avisa e conta para o carregamento (D-256): `$/progress` com `begin` e `end` (o `report` não muda nada),
   * pelo token, que só é guardado. Os problemas publicados encerram a espera pelo primeiro sinal.
   */
  private acompanharCarregamento(metodo: string, params: unknown): void {
    if (this.definicao.avisaCarregamento !== true) return;
    if (metodo === 'textDocument/publishDiagnostics') return this.sinal();
    if (metodo !== '$/progress' || params === null || typeof params !== 'object') return;
    const { token, value } = params as { token?: unknown; value?: unknown };
    const tipo = value !== null && typeof value === 'object' ? (value as { kind?: unknown }).kind : undefined;
    if ((typeof token !== 'string' && typeof token !== 'number') || (typeof token === 'string' && token.length > 200)) return;
    if (tipo === 'begin' && this.trabalhos.size < MAXIMO_DE_TRABALHOS) {
      this.mudarCarregamento(() => {
        this.trabalhos.add(token);
        this.semSinal = false;
      });
    } else if (tipo === 'end') {
      this.mudarCarregamento(() => {
        this.trabalhos.delete(token);
        this.semSinal = false;
      });
    }
  }

  private mudar(estado: EstadoDoServidor, motivo: MotivoDeIndisponivel | null = null): void {
    if (this.atual === estado && this.motivo === motivo) return;
    this.atual = estado;
    this.motivo = motivo;
    registrar({ nivel: estado === 'erro' || estado === 'indisponivel' || estado === 'parado-por-memoria' ? 'erro' : 'info', origem: 'linguagem', codigo: 'linguagem.estado', dados: { operacao: this.definicao.id, estado: motivo ? `${estado} ${motivo}` : estado } });
    this.dono.ouvintes()?.aoMudarEstado(this);
  }

  garantir(): void {
    this.suspenso = false;
    if (this.atual === 'parado') void this.iniciar('iniciando');
  }

  private async iniciar(como: 'iniciando' | 'reiniciando'): Promise<void> {
    const ouvintes = this.dono.ouvintes();
    if (!ouvintes) return;
    const geracao = ++this.geracao;
    // R-15.8: em modo restrito o servidor que executa código da pasta nem chega a ter linha de comando montada. É a primeira
    // barreira dos canários (CA-15.7); a segunda é a própria definição, que nunca aponta para nada da pasta sem confiança.
    if (this.dono.bloqueado(this.definicao, this.projetoId)) return this.mudar('indisponivel', 'modo-restrito');
    this.mudar(como);
    const verificacao = await this.dono.verificar();
    if (geracao !== this.geracao) return;
    if (!verificacao.ok) return this.mudar('indisponivel', verificacao.motivo);
    const { terceiro } = this.definicao;
    if (terceiro !== undefined && verificacao.arquivos.terceiros[terceiro] === undefined) return this.mudar('indisponivel', 'ausente');
    // A confiança pode ter sido revogada durante a conferência dos arquivos.
    if (this.dono.bloqueado(this.definicao, this.projetoId)) return this.mudar('indisponivel', 'modo-restrito');
    const raiz = this.projetoId === null ? null : this.dono.opcoes.raizDoProjeto(this.projetoId);
    // Servidor de projeto sem a pasta disponível (o projeto fechou ou a unidade caiu no meio): fica parado até precisar de novo.
    if (this.definicao.escopo === 'projeto' && raiz === null) return this.mudar('parado');
    const lerVersao = this.definicao.usaVersaoDoTypeScript === true && raiz !== null ? this.dono.opcoes.versaoMaiorDoTypeScript : undefined;
    const typescriptDoProjeto = lerVersao && raiz !== null ? await lerVersao(raiz).catch(() => null) : null;
    if (geracao !== this.geracao) return;
    // D-244: só em projeto confiável o Mimic procura os programas da pasta (o TypeScript instalado, o ambiente do Python).
    const confiavel = this.dono.confiavel(this.projetoId);
    const lerProgramas = confiavel && raiz !== null && this.definicao.mudaComConfianca === true ? this.dono.opcoes.programasDoProjeto : undefined;
    const programas = lerProgramas && raiz !== null ? await lerProgramas(raiz).catch(() => null) : null;
    if (geracao !== this.geracao) return;
    // A confiança pode ter mudado durante as leituras: quem liga avisa e o servidor é reiniciado, mas o comando já sai certo.
    const contexto: ContextoDoComando = { arquivos: verificacao.arquivos, raizDoProjeto: raiz, typescriptDoProjeto, confiavel: confiavel && this.dono.confiavel(this.projetoId), programas };
    this.contexto = contexto;
    this.zerarCarregamento(false);
    const { executavel, args, ambiente } = this.definicao.comando(contexto);
    const processo = iniciarProcesso(
      { executavel, args, pasta: verificacao.arquivos.pasta, ambiente: ambienteDoServidor((this.dono.opcoes.ambienteBase ?? (() => process.env))(), ambiente) },
      {
        aoAviso: (metodo, params) => {
          if (this.processo !== processo) return;
          this.acompanharCarregamento(metodo, params);
          // O progresso fica no supervisor (D-256): o intermediário não tem o que fazer com ele.
          if (metodo !== '$/progress') ouvintes.aoAviso(this, metodo, params);
        },
        aoPedido: (metodo, params) => ouvintes.aoPedido(this, metodo, params),
        aoSair: () => this.saiu(processo),
      },
      this.dono.opcoes.bordas ?? BORDAS_DE_VERDADE,
    );
    this.processo = processo;
    try {
      const resposta = (await processo.pedir(
        'initialize',
        {
          // O servidor acompanha o PID do principal e sai sozinho se ele morrer (CA-15.17).
          processId: process.pid,
          clientInfo: { name: 'Mimic', version: this.dono.opcoes.versao },
          rootUri: raiz === null ? null : caminhoParaEndereco(raiz),
          workspaceFolders: null,
          capabilities: this.definicao.avisaCarregamento === true ? CAPACIDADES_COM_PROGRESSO : CAPACIDADES_DO_CLIENTE,
          initializationOptions: this.definicao.opcoesDeInicio?.(contexto),
        },
        { prazoMs: PRAZO_DE_INICIO_MS },
      )) as { capabilities?: unknown } | null;
      if (this.processo !== processo || geracao !== this.geracao) return;
      const capacidades = resposta?.capabilities;
      this.declaradas = capacidades !== null && typeof capacidades === 'object' ? (capacidades as Record<string, unknown>) : {};
      processo.avisar('initialized', {});
      // O progresso começado antes do `pronto` continua valendo; a espera pelo primeiro sinal começa agora (D-256).
      // Com documento à espera, a interface já recebe "carregando" no lugar de "pronto": sem um "pronto" de passagem.
      const trabalhos = [...this.trabalhos];
      this.zerarCarregamento(trabalhos.length === 0);
      for (const token of trabalhos) this.trabalhos.add(token);
      if (ouvintes.documentosDe(this) > 0) this.esperarCarregamento();
      this.mudar('pronto');
      ouvintes.aoPronto(this);
    } catch {
      // Não respondeu em 10 s ou respondeu erro: conta como queda (a saída do processo cuida do reinício).
      if (this.processo === processo) processo.matar();
    }
  }

  /** O processo saiu. Se era o atual e ninguém pediu, é queda: reinicia com espera crescente ou fica em erro (R-15.5). */
  private saiu(processo: ProcessoDeServidor): void {
    if (this.processo !== processo) return;
    this.processo = undefined;
    this.declaradas = null;
    this.zerarCarregamento(false);
    const agora = Date.now();
    const { janelaDeQuedasMs, esperasDeReinicioMs } = this.dono.tempos;
    const ultima = this.quedas[this.quedas.length - 1];
    if (ultima !== undefined && agora - ultima > janelaDeQuedasMs) this.quedas = [];
    this.quedas.push(agora);
    const espera = esperasDeReinicioMs[this.quedas.length - 1];
    if (espera === undefined) return this.mudar('erro');
    this.mudar('reiniciando');
    const geracao = ++this.geracao;
    this.reinicio = setTimeout(() => {
      this.reinicio = undefined;
      if (geracao === this.geracao) void this.iniciar('reiniciando');
    }, espera);
  }

  /** Tira o processo de cena sem contar como queda e deixa o servidor no estado pedido. */
  async parar(estado: EstadoDoServidor = 'parado', aForca = false, motivo: MotivoDeIndisponivel | null = null): Promise<void> {
    this.geracao++;
    clearTimeout(this.reinicio);
    this.reinicio = undefined;
    const processo = this.processo;
    this.processo = undefined;
    this.declaradas = null;
    this.zerarCarregamento(false);
    this.mudar(estado, motivo);
    if (!processo) return;
    if (aForca) processo.matar();
    else await processo.encerrar();
  }

  /** "Reiniciar": a ação manual zera as contagens e começa de novo. */
  async reiniciar(): Promise<void> {
    this.quedas = [];
    this.reiniciadoPorMemoria = false;
    this.suspenso = false;
    await this.parar('parado');
    await this.iniciar('iniciando');
  }

  /** A árvore passou do teto (R-15.5): a primeira vez reinicia com o aviso; a segunda para, com a ação manual. */
  acimaDoTeto(): void {
    if (this.atual !== 'pronto') return;
    registrar({ nivel: 'aviso', origem: 'linguagem', codigo: 'linguagem.teto_de_memoria', dados: { operacao: this.definicao.id, estado: this.reiniciadoPorMemoria ? 'parado' : 'reiniciado' } });
    if (this.reiniciadoPorMemoria) {
      void this.parar('parado-por-memoria', true);
      return;
    }
    this.reiniciadoPorMemoria = true;
    void this.parar('reiniciando', true).then(() => this.iniciar('reiniciando'));
  }

  pedir(metodo: string, params: unknown, opcoes: { prazoMs: number; sinal?: AbortSignal }): Promise<unknown> {
    if (this.atual !== 'pronto' || !this.processo) return Promise.reject(new FalhaDoPedido('encerrado'));
    const processo = this.processo;
    const resposta = processo.pedir(metodo, params, opcoes);
    // Respondeu: o servidor já atende (D-256). Só vale a resposta do processo de agora.
    if (this.semSinal) {
      resposta.then(
        () => {
          if (this.processo === processo) this.sinal();
        },
        () => undefined,
      );
    }
    return resposta;
  }

  avisar(metodo: string, params: unknown): void {
    if (this.atual !== 'pronto' || !this.processo) return;
    this.processo.avisar(metodo, params);
    if (metodo === 'textDocument/didOpen') this.esperarCarregamento();
  }

  /** Parado por modo restrito: só a confiança concedida (`confiancaMudou`) o devolve a "parado". */
  restrito(): boolean {
    return this.atual === 'indisponivel' && this.motivo === 'modo-restrito';
  }

  /** A confiança voltou: sai de "indisponível: modo restrito" para "parado", de onde `garantir` o inicia. */
  liberar(): void {
    if (this.restrito()) this.mudar('parado');
  }
}

export function criarSupervisorDeServidores(opcoes: OpcoesDoSupervisor): SupervisorDeServidores {
  const tempos: TemposDoSupervisor = { ...TEMPOS_PADRAO, ...opcoes.tempos };
  const instancias = new Map<string, Instancia>();
  let ouvintes: OuvintesDoSupervisor | undefined;
  let ativoId: string | null = null;
  let encerrado = false;
  let relogioDaMemoria: NodeJS.Timeout | undefined;

  // A conferência dos arquivos é feita uma vez e guardada enquanto der certo: o hash do `node.exe` não é refeito a cada início.
  let verificada: Promise<VerificacaoDaLinguagem> | undefined;
  const verificar = (): Promise<VerificacaoDaLinguagem> => {
    const promessa = (verificada ??= opcoes.verificar().catch((): VerificacaoDaLinguagem => ({ ok: false, motivo: 'integridade' })));
    void promessa.then((resultado) => {
      if (!resultado.ok && verificada === promessa) verificada = undefined;
    });
    return promessa;
  };

  /** Sem a função da fatia 16, nenhum projeto é confiável (R-15.8: valor ausente vale "não confiável"). */
  const restrito = (projetoId: string): boolean => !(opcoes.confiavel?.(projetoId) ?? false);
  // Servidor compartilhado que executasse código de pasta não teria de qual projeto pedir confiança: nunca inicia.
  const bloqueado = (definicao: DefinicaoDeServidor, projetoId: string | null): boolean => definicao.exigeConfianca && (projetoId === null || restrito(projetoId));

  const confiavel = (projetoId: string | null): boolean => projetoId !== null && !restrito(projetoId);
  /** Servidor que só existe com o item na pasta (Tailwind, ESLint) e o projeto não o tem (CA-15.6). */
  const foraDoProjeto = (definicao: DefinicaoDeServidor, projetoId: string): boolean =>
    definicao.soCom !== undefined && !(opcoes.pedemConfianca?.(projetoId) ?? []).includes(definicao.soCom);

  const dono = { opcoes, tempos, ouvintes: () => (encerrado ? undefined : ouvintes), verificar, bloqueado, confiavel };

  const instanciaDe = (definicao: DefinicaoDeServidor, projetoId: string): Instancia => {
    const doProjeto = definicao.escopo === 'projeto' ? projetoId : null;
    const chave = doProjeto === null ? definicao.id : `${definicao.id}|${doProjeto}`;
    let instancia = instancias.get(chave);
    if (!instancia) {
      instancia = new Instancia(definicao, doProjeto, dono);
      instancias.set(chave, instancia);
    }
    return instancia;
  };

  const medir = async (): Promise<void> => {
    const vivas = [...instancias.values()].filter((i) => i.pid() !== undefined);
    if (vivas.length === 0) return;
    const somas = await (opcoes.medirMemoria ?? medirMemoriaDasArvores)(vivas.map((i) => i.pid()!)).catch(() => new Map<number, number>());
    for (const instancia of vivas) {
      const pid = instancia.pid();
      const bytes = pid === undefined ? undefined : somas.get(pid);
      if (bytes !== undefined && bytes > instancia.definicao.tetoDeMemoriaBytes) instancia.acimaDoTeto();
    }
  };

  /** A medição só roda enquanto há servidor de pé. */
  const ajustarMedicao = (): void => {
    const haVivo = [...instancias.values()].some((i) => i.pid() !== undefined);
    if (haVivo && !relogioDaMemoria && !encerrado) {
      relogioDaMemoria = setInterval(() => void medir(), tempos.intervaloDaMemoriaMs);
      relogioDaMemoria.unref();
    } else if (!haVivo && relogioDaMemoria) {
      clearInterval(relogioDaMemoria);
      relogioDaMemoria = undefined;
    }
  };

  const avaliarInatividade = (instancia: Instancia): void => {
    if (instancia.projetoId === null) return;
    if (instancia.projetoId === ativoId) {
      clearTimeout(instancia.inativo);
      instancia.inativo = undefined;
      // Voltou a ser o ativo: o servidor suspenso volta, se ainda há documento dele (R-15.4).
      if (instancia.suspenso && (ouvintes?.documentosDe(instancia) ?? 0) > 0) instancia.garantir();
      return;
    }
    if (instancia.inativo || instancia.estado() === 'parado') return;
    instancia.inativo = setTimeout(() => {
      instancia.inativo = undefined;
      instancia.suspenso = true;
      void instancia.parar('parado');
    }, tempos.projetoInativoMs);
    instancia.inativo.unref();
  };

  return {
    definicoes: opcoes.definicoes,

    ligar(novos) {
      ouvintes = {
        ...novos,
        aoMudarEstado: (instancia) => {
          ajustarMedicao();
          // Servidor de projeto que sobe com o projeto fora de cena já começa a contar a inatividade.
          const real = instancias.get(instancia.chave);
          if (real) avaliarInatividade(real);
          novos.aoMudarEstado(instancia);
        },
      };
    },

    instanciasPara(projetoId, linguagem) {
      return opcoes.definicoes.filter((d) => d.linguagens.includes(linguagem) && !foraDoProjeto(d, projetoId)).map((d) => instanciaDe(d, projetoId));
    },

    estadoPara(projetoId) {
      return opcoes.definicoes.filter((definicao) => !foraDoProjeto(definicao, projetoId)).map((definicao) => {
        const chave = definicao.escopo === 'projeto' ? `${definicao.id}|${projetoId}` : definicao.id;
        const instancia = instancias.get(chave);
        if (instancia) return instancia.paraAInterface();
        // Ainda não foi preciso: em modo restrito, o que exige confiança já aparece como não podendo iniciar (R-15.6).
        const preso = bloqueado(definicao, definicao.escopo === 'projeto' ? projetoId : null);
        return { id: definicao.id, nome: definicao.nome, linguagens: [...definicao.linguagens], estado: preso ? ('indisponivel' as const) : ('parado' as const), motivo: preso ? ('modo-restrito' as const) : null, reiniciadoPorMemoria: false };
      });
    },

    reiniciar(projetoId, servidorId) {
      const definicao = opcoes.definicoes.find((d) => d.id === servidorId);
      if (!definicao || encerrado) return false;
      void instanciaDe(definicao, projetoId).reiniciar();
      return true;
    },

    documentosMudaram(instancia) {
      const real = instancias.get(instancia.chave);
      if (!real) return;
      clearTimeout(real.ocioso);
      real.ocioso = undefined;
      if ((ouvintes?.documentosDe(real) ?? 0) > 0) return;
      real.ocioso = setTimeout(() => {
        real.ocioso = undefined;
        if ((ouvintes?.documentosDe(real) ?? 0) === 0) void real.parar('parado');
      }, tempos.ociosoMs);
      real.ocioso.unref();
    },

    projetoAtivo(projetoId) {
      ativoId = projetoId;
      for (const instancia of instancias.values()) avaliarInatividade(instancia);
    },

    projetoFechou(projetoId) {
      for (const [chave, instancia] of instancias) {
        if (instancia.projetoId !== projetoId) continue;
        clearTimeout(instancia.ocioso);
        clearTimeout(instancia.inativo);
        instancias.delete(chave);
        void instancia.parar('parado');
      }
    },

    restrito,

    confiancaMudou(projetoId) {
      for (const instancia of instancias.values()) {
        if (instancia.projetoId !== projetoId) continue;
        if (!instancia.definicao.exigeConfianca) {
          // D-244: o TypeScript e o Python trocam de linha de comando. Encerra à força (revogada, o que rodava era código da
          // pasta) e volta com a nova se há documento; parado, o próximo início já monta a nova.
          if (instancia.definicao.mudaComConfianca !== true || instancia.estado() === 'parado') continue;
          void instancia.parar('parado', true).then(() => {
            if ((ouvintes?.documentosDe(instancia) ?? 0) > 0) instancia.garantir();
          });
          continue;
        }
        if (bloqueado(instancia.definicao, projetoId)) {
          // Revogada (R-15.8): encerra na hora, à força, sem esperar `shutdown` de quem executa código da pasta.
          if (!instancia.restrito()) void instancia.parar('indisponivel', true, 'modo-restrito');
        } else {
          instancia.liberar();
          if ((ouvintes?.documentosDe(instancia) ?? 0) > 0) instancia.garantir();
        }
      }
    },

    async encerrar() {
      encerrado = true;
      clearInterval(relogioDaMemoria);
      relogioDaMemoria = undefined;
      const todas = [...instancias.values()];
      for (const instancia of todas) {
        clearTimeout(instancia.ocioso);
        clearTimeout(instancia.inativo);
      }
      await Promise.allSettled(todas.map((instancia) => instancia.parar('parado')));
    },
  };
}
