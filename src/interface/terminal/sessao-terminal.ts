// Uma instância de xterm ligada a um terminal do principal. Uma por terminal; o xterm de um terminal escondido continua
// recebendo a saída (o buffer fica atual), mas sem renderização por GPU e sem redimensionar o pseudoterminal. Tudo o que a
// sessão faz fora dela (porta, área de transferência, links, confirmação de colagem, título) entra por `ServicosDaSessao`,
// para a regra ser testada sem Electron. Todo texto vindo do programa é texto puro (D-051).
import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from '@xterm/addon-webgl';
import { ACRESCIMO_DA_FONTE_DO_TERMINAL, ALTURA_DA_LINHA_DO_TERMINAL, corrigirFonteDoCanvas } from './fonte-do-terminal';
import { Terminal, type IDisposable, type ILink, type ITheme } from '@xterm/xterm';
import type { EstadoDaAba } from '../../compartilhado/terminais/aba';
import { NEUTRO, TIPOGRAFIA, TOKENS } from '../estilo/tokens';
import { planejarColagem } from './colagem';
import { tomarComandoPendente } from './comandos-pendentes';
import { linksDaLinha } from './links-na-saida';
import type { PortaDoTerminal } from './porta-terminais';
import { acaoDaTecla } from './teclas-do-mimic';

/** Tamanho com que o principal cria os shells; o xterm começa igual até a primeira medição. */
const COLUNAS_INICIAIS = 120;
const LINHAS_INICIAIS = 30;
/** R-05.13: linhas de rolagem por terminal. */
export const LINHAS_DE_ROLAGEM = 10_000;
/** Shift+Enter (R-05.14): a quebra de linha que vai ao programa, no lugar do Enter que executa (D-165). */
export const NOVA_LINHA = '\n';
/** Unidades de texto por mensagem de escrita: no pior caso (3 bytes por unidade) fica bem abaixo do teto de 1 MiB da porta. */
const PEDACO_DE_ESCRITA = 200_000;
/** Quanto a abertura do xterm espera a fonte embutida antes de seguir com a de reserva. */
const PRAZO_DA_FONTE_MS = 3000;

function token(nome: string): string {
  const valor = TOKENS[nome];
  if (valor === undefined) throw new Error(`token ${nome} não existe em TOKENS`);
  return valor;
}

function tipografia(nome: string): string {
  const valor = TIPOGRAFIA[nome];
  if (valor === undefined) throw new Error(`token ${nome} não existe em TIPOGRAFIA`);
  return valor;
}

/**
 * Tema do xterm pelos tokens (M-1, tokens.md, "Terminal"): fundo `--fundo`, texto `--texto`, seleção `--selecao-texto` e as
 * 16 cores `--terminal-ansi-*` (R-05.13). O terminal não é tingido pelo projeto (D-063), só o cursor, que é `--pc`: a cor
 * do projeto dono do terminal (sem ela, o neutro).
 */
export function temaDoTerminal(cursor: string = NEUTRO): ITheme {
  return {
    background: token('--fundo'),
    foreground: token('--texto'),
    cursor,
    cursorAccent: token('--fundo'),
    selectionBackground: token('--selecao-texto'),
    black: token('--terminal-ansi-preto'),
    red: token('--terminal-ansi-vermelho'),
    green: token('--terminal-ansi-verde'),
    yellow: token('--terminal-ansi-amarelo'),
    blue: token('--terminal-ansi-azul'),
    magenta: token('--terminal-ansi-magenta'),
    cyan: token('--terminal-ansi-ciano'),
    white: token('--terminal-ansi-branco'),
    brightBlack: token('--terminal-ansi-preto-brilhante'),
    brightRed: token('--terminal-ansi-vermelho-brilhante'),
    brightGreen: token('--terminal-ansi-verde-brilhante'),
    brightYellow: token('--terminal-ansi-amarelo-brilhante'),
    brightBlue: token('--terminal-ansi-azul-brilhante'),
    brightMagenta: token('--terminal-ansi-magenta-brilhante'),
    brightCyan: token('--terminal-ansi-ciano-brilhante'),
    brightWhite: token('--terminal-ansi-branco-brilhante'),
  };
}

let fontePronta: Promise<void> | undefined;

/**
 * A fonte do terminal (JetBrains Mono embutida, R-06.6) carregada: o xterm mede a célula ao abrir, e medir antes de a fonte
 * chegar deixaria a grade com a largura da fonte de reserva. Resolve também se a fonte não vier (o terminal abre igual).
 */
export function fonteDoTerminalPronta(): Promise<void> {
  if (fontePronta) return fontePronta;
  if (typeof document === 'undefined' || !document.fonts) return (fontePronta = Promise.resolve());
  const familia = tipografia('--fonte-codigo');
  const tamanho = tipografia('--tamanho-codigo');
  // Normal, negrito e itálico, com uma letra de cada subconjunto embutido (latino e latino estendido).
  const cargas = ['', 'bold ', 'italic '].map((estilo) => document.fonts.load(`${estilo}${tamanho} ${familia}`, 'aĀ'));
  const prazo = new Promise<void>((resolver) => setTimeout(resolver, PRAZO_DA_FONTE_MS));
  fontePronta = Promise.race([Promise.allSettled(cargas).then(() => undefined), prazo]);
  return fontePronta;
}

/** O link sob o mouse: o destino real e onde o ponteiro está (R-05.7). */
export interface LinkApontado {
  url: string;
  x: number;
  y: number;
}

/** O que a sessão usa de fora dela. */
export interface ServicosDaSessao {
  /** Pede ao principal a porta direta com o processo de terminais. */
  abrirPorta(terminalId: string): Promise<PortaDoTerminal>;
  /** O texto da área de transferência, ou `null` se não deu para ler (quem implementa já avisou). */
  lerAreaDeTransferencia(): Promise<string | null>;
  copiar(texto: string): void;
  /** Mostra o texto e pergunta (várias linhas num programa sem colagem delimitada, R-05.6). */
  confirmarColagem(texto: string): Promise<boolean>;
  /** Ctrl+clique num link: quem decide se abre é o principal (só `http` e `https`). */
  abrirLink(url: string): void;
  /** O programa definiu o título (R-05.8): texto bruto; quem recebe limpa e corta. */
  aoTitulo(terminalId: string, titulo: string): void;
  aoApontarLink(link: LinkApontado | null): void;
  /** A campainha não é descartada (D-055): ponto de extensão da entrega de agentes; hoje ninguém ouve. */
  aoCampainha?(terminalId: string): void;
  /** Padrão: `fonteDoTerminalPronta`. */
  fontePronta?(): Promise<void>;
}

export class SessaoDeTerminal {
  readonly terminal: Terminal;
  /** Quantas mensagens `redimensionar` já foram enviadas ao processo de terminais. */
  redimensionamentos = 0;
  /** Chamado com cada pedaço de saída recebido, antes do xterm: é a saída bruta, com todas as sequências (D-055). */
  aoReceberDados: ((dados: string) => void) | undefined;

  private readonly fit = new FitAddon();
  private readonly observador: ResizeObserver;
  private readonly descartaveis: IDisposable[] = [];
  private webgl: WebglAddon | undefined;
  private porta: PortaDoTerminal | undefined;
  private conectando = false;
  private aberto = false;
  private abrindo = false;
  private visivel = false;
  /** Só o terminal vivo recebe digitação, colagem e redimensionamento (R-05.11: digitar no encerrado não faz nada). */
  private vivo = false;
  private focoPendente = false;
  private ultimoEnviado: { colunas: number; linhas: number } | undefined;
  private quadroPendente = 0;
  private descartada = false;

  constructor(
    readonly terminalId: string,
    private readonly elemento: HTMLElement,
    private readonly servicos: ServicosDaSessao,
    cursor: string = NEUTRO,
    /** R-03.4: o tamanho da fonte em vigor (o mesmo do editor); sem ele, o padrão do token. */
    tamanhoDaFonte: number = Number.parseFloat(tipografia('--tamanho-codigo')),
  ) {
    corrigirFonteDoCanvas();
    this.terminal = new Terminal({
      cols: COLUNAS_INICIAIS,
      rows: LINHAS_INICIAIS,
      scrollback: LINHAS_DE_ROLAGEM,
      fontFamily: tipografia('--fonte-codigo'),
      fontSize: tamanhoDaFonte + ACRESCIMO_DA_FONTE_DO_TERMINAL,
      lineHeight: ALTURA_DA_LINHA_DO_TERMINAL,
      cursorBlink: false,
      // R-06.3: cursor vazado quando o terminal não tem o foco.
      cursorInactiveStyle: 'outline',
      allowProposedApi: false,
      theme: temaDoTerminal(cursor),
      // Link embutido por sequência de escape (D-051): só abre com Ctrl+clique e pelo ponto único do principal, que bloqueia
      // o que não for `http` nem `https` com o aviso (por isso os outros esquemas chegam até aqui, em vez de sumirem).
      linkHandler: {
        allowNonHttpProtocols: true,
        activate: (evento, url) => this.ativarLink(evento, url),
        hover: (evento, url) => this.servicos.aoApontarLink({ url, x: evento.clientX, y: evento.clientY }),
        leave: () => this.servicos.aoApontarLink(null),
      },
    });
    this.terminal.loadAddon(this.fit);
    this.descartaveis.push(
      this.terminal.onData((dados) => this.enviar(dados)),
      // R-05.8: o título vai para a aba como texto puro; a campainha fica disponível para quem quiser ouvi-la.
      this.terminal.onTitleChange((titulo) => this.servicos.aoTitulo(this.terminalId, titulo)),
      this.terminal.onBell(() => this.servicos.aoCampainha?.(this.terminalId)),
      // R-05.7: endereços `http` e `https` escritos na saída.
      this.terminal.registerLinkProvider({
        provideLinks: (linha, entregar) => {
          const links = linksDaLinha(this.terminal.buffer.active, linha).map(
            ({ url, inicio, fim }): ILink => ({
              text: url,
              range: { start: inicio, end: fim },
              activate: (evento, texto) => this.ativarLink(evento, texto),
              hover: (evento, texto) => this.servicos.aoApontarLink({ url: texto, x: evento.clientX, y: evento.clientY }),
              leave: () => this.servicos.aoApontarLink(null),
            }),
          );
          entregar(links.length > 0 ? links : undefined);
        },
      }),
    );
    this.terminal.attachCustomKeyEventHandler((evento) => this.aoTeclar(evento));
    // Colagem nativa (Shift+Insert, menu do sistema): passa pelas mesmas regras, em vez de ir direto do xterm ao programa.
    elemento.addEventListener('paste', this.aoColarNativo, true);
    elemento.addEventListener('contextmenu', this.aoBotaoDireito);
    this.observador = new ResizeObserver(() => {
      if (!this.visivel || this.quadroPendente) return;
      this.quadroPendente = requestAnimationFrame(() => {
        this.quadroPendente = 0;
        this.ajustar(false);
      });
    });
    this.observador.observe(elemento);
  }

  /**
   * O estado do terminal no principal mudou. Vivo: abre a porta e anexa (uma vez). Encerrado ou sem iniciar: a tela fica
   * com a saída que tem, sem cursor, e não aceita mais digitação (R-05.11).
   */
  definirEstado(estado: EstadoDaAba): void {
    if (this.descartada) return;
    this.vivo = estado === 'vivo';
    if (estado === 'vivo' || estado === 'encerrando') {
      if (!this.porta && !this.conectando) this.iniciar().catch((erro: unknown) => console.error('Falha ao abrir o terminal:', erro instanceof Error ? erro.message : erro));
    }
    if (estado === 'encerrado' || estado === 'falha-ao-iniciar') {
      this.terminal.options.disableStdin = true;
      // Esconde o cursor (só nesta tela): não há mais programa para recebê-lo.
      this.terminal.write('\x1b[?25l');
    }
  }

  /** Abre a porta, anexa (recebe o buffer guardado) e, se estiver visível, ajusta o tamanho. */
  async iniciar(): Promise<void> {
    this.conectando = true;
    let porta: PortaDoTerminal;
    try {
      porta = await this.servicos.abrirPorta(this.terminalId);
    } finally {
      this.conectando = false;
    }
    if (this.descartada) {
      porta.fechar();
      return;
    }
    this.porta = porta;
    porta.aoReceber((resposta) => {
      if (resposta.tipo !== 'dados') return;
      this.aoReceberDados?.(resposta.dados);
      // A confirmação sai quando o xterm termina de processar: é ela que deixa o pseudoterminal correr de novo.
      this.terminal.write(resposta.dados, () => porta.consumido(resposta.dados.length));
    });
    // Depois do anexo o programa precisa saber o tamanho: o primeiro ajuste visível reenvia sempre.
    this.ultimoEnviado = undefined;
    porta.anexar();
    if (this.visivel) this.ajustar(true);
    // D-258: terminal criado para rodar um comando (git, Kaiser): o shell recebe o comando como se a pessoa o digitasse. O
    // PowerShell guarda o que chega antes do prompt e executa quando ele aparece.
    const comando = tomarComandoPendente(this.terminalId);
    if (comando !== undefined) porta.escrever(`${comando}\r`);
  }

  definirVisivel(visivel: boolean): void {
    if (visivel === this.visivel) return;
    this.visivel = visivel;
    if (!visivel) {
      this.desligarGpu();
      return;
    }
    if (this.aberto) {
      this.mostrar();
      return;
    }
    if (this.abrindo) return;
    this.abrindo = true;
    // O xterm só abre com a fonte carregada (mede a célula ao abrir) e depois de visível (R-06.13).
    void (this.servicos.fontePronta ?? fonteDoTerminalPronta)().then(() => {
      this.abrindo = false;
      // Escondido de novo enquanto a fonte carregava: abrir sem caixa na tela mediria a célula com zero; fica para a próxima.
      if (this.descartada || this.aberto || !this.visivel) return;
      this.terminal.open(this.elemento);
      this.aberto = true;
      this.mostrar();
      if (this.focoPendente) this.focar();
    });
  }

  private mostrar(): void {
    this.ajustar(false);
    this.ligarGpu();
    this.terminal.refresh(0, this.terminal.rows - 1);
  }

  get estaVisivel(): boolean {
    return this.visivel;
  }

  /** Põe o foco no terminal; se ele ainda não abriu, assim que abrir (R-06.9: terminal novo recebe o foco). */
  focar(): void {
    if (!this.aberto) {
      this.focoPendente = true;
      return;
    }
    this.focoPendente = false;
    this.terminal.focus();
  }

  /** A cor do cursor é a do projeto dono do terminal (`--pc`); muda quando a cor do projeto muda. */
  definirCursor(cor: string): void {
    this.terminal.options.theme = temaDoTerminal(cor);
  }

  /**
   * R-03.4: Ctrl+=, Ctrl+- e Ctrl+0 valem também para o terminal. A célula muda de tamanho, então a grade é medida de novo
   * e o programa é avisado; o terminal escondido só é ajustado quando voltar à tela (R-06.13).
   */
  definirTamanhoDaFonte(px: number): void {
    const doTerminal = px + ACRESCIMO_DA_FONTE_DO_TERMINAL;
    if (this.terminal.options.fontSize === doTerminal) return;
    this.terminal.options.fontSize = doTerminal;
    this.ajustar(false);
  }

  /**
   * R-05.14: as teclas do Mimic não vão ao programa. Copiar e colar são feitos aqui (a sessão conhece a seleção); Shift+Enter
   * manda a nova linha; os atalhos sobem para o registro da janela (o xterm recebe `false` e não impede o padrão).
   */
  private aoTeclar(evento: KeyboardEvent): boolean {
    const acao = acaoDaTecla(evento, this.terminal.hasSelection());
    if (acao === null) return true;
    if (acao === 'atalho') return false;
    // Daqui em diante a tecla é tratada aqui: nem o programa, nem os atalhos da janela, nem a colagem nativa a recebem.
    evento.preventDefault();
    if (evento.type !== 'keydown') return false;
    if (acao === 'copiar') this.copiarSelecao();
    else if (acao === 'colar') void this.colar();
    else this.enviar(NOVA_LINHA);
    return false;
  }

  /**
   * Manda a digitação (ou a colagem) ao programa, só com o terminal vivo. O processo de terminais recusa mensagem acima de
   * 1 MiB: o texto grande vai em pedaços, sem partir um caractere de duas unidades no meio.
   */
  private enviar(dados: string): void {
    if (!this.vivo || !this.porta) return;
    for (let inicio = 0; inicio < dados.length; ) {
      let fim = Math.min(inicio + PEDACO_DE_ESCRITA, dados.length);
      const ultima = dados.charCodeAt(fim - 1);
      if (fim < dados.length && ultima >= 0xd800 && ultima <= 0xdbff) fim++;
      this.porta.escrever(dados.slice(inicio, fim));
      inicio = fim;
    }
  }

  /** Copia a seleção e a limpa (R-05.6); sem seleção, não faz nada. */
  copiarSelecao(): void {
    const texto = this.terminal.getSelection();
    if (texto === '') return;
    this.servicos.copiar(texto);
    this.terminal.clearSelection();
  }

  /** Cola o texto da área de transferência (Ctrl+V, Ctrl+Shift+V, botão direito). */
  async colar(): Promise<void> {
    const texto = await this.servicos.lerAreaDeTransferencia();
    if (texto !== null) await this.colarTexto(texto);
  }

  /**
   * R-05.6: o texto perde os caracteres de controle; com várias linhas num programa sem colagem delimitada, só entra depois
   * da confirmação. O xterm envolve o texto nos marcadores quando o programa ligou a colagem delimitada.
   */
  async colarTexto(bruto: string): Promise<void> {
    if (!this.vivo || this.descartada) return;
    const plano = planejarColagem(bruto, this.terminal.modes.bracketedPasteMode);
    if (plano.texto === '') return;
    if (plano.confirmar && !(await this.servicos.confirmarColagem(plano.texto))) return;
    // O terminal pode ter encerrado enquanto a confirmação estava aberta.
    if (!this.vivo || this.descartada) return;
    this.terminal.paste(plano.texto);
  }

  private readonly aoColarNativo = (evento: ClipboardEvent): void => {
    evento.preventDefault();
    evento.stopPropagation();
    const texto = evento.clipboardData?.getData('text/plain') ?? '';
    if (texto !== '') void this.colarTexto(texto);
  };

  /**
   * Botão direito cola, ou copia se houver seleção (R-05.6). Com o programa capturando o mouse, o clique é dele; com Shift,
   * volta a ser do Mimic (como a seleção por Shift+arrastar).
   */
  private readonly aoBotaoDireito = (evento: MouseEvent): void => {
    evento.preventDefault();
    if (this.terminal.modes.mouseTrackingMode !== 'none' && !evento.shiftKey) return;
    if (this.terminal.hasSelection()) this.copiarSelecao();
    else void this.colar();
  };

  /** R-05.7: o link só abre com Ctrl+clique (sem Alt, que com Ctrl é AltGr). */
  private ativarLink(evento: MouseEvent, url: string): void {
    if (!evento.ctrlKey || evento.altKey) return;
    this.servicos.abrirLink(url);
  }

  /** Mede o espaço, ajusta o xterm e, se o tamanho mudou (ou `forcar`), avisa o pseudoterminal. */
  private ajustar(forcar: boolean): void {
    if (!this.aberto || !this.visivel) return;
    const proposta = this.fit.proposeDimensions();
    if (!proposta || !Number.isFinite(proposta.cols) || !Number.isFinite(proposta.rows)) return;
    if (proposta.cols !== this.terminal.cols || proposta.rows !== this.terminal.rows) this.terminal.resize(proposta.cols, proposta.rows);
    const { cols: colunas, rows: linhas } = this.terminal;
    const mudou = this.ultimoEnviado?.colunas !== colunas || this.ultimoEnviado.linhas !== linhas;
    // O terminal encerrado mantém a saída no tamanho em que parou de ser avisado: não há quem redesenhe.
    if (this.porta && this.vivo && (forcar || mudou)) {
      this.porta.redimensionar(colunas, linhas);
      this.ultimoEnviado = { colunas, linhas };
      this.redimensionamentos++;
    }
  }

  private ligarGpu(): void {
    if (this.webgl) return;
    try {
      const gpu = new WebglAddon();
      // Se a GPU perder o contexto, volta ao renderizador comum em vez de ficar com a tela em branco.
      gpu.onContextLoss(() => this.desligarGpu());
      this.terminal.loadAddon(gpu);
      this.webgl = gpu;
    } catch {
      this.webgl = undefined;
    }
  }

  private desligarGpu(): void {
    this.webgl?.dispose();
    this.webgl = undefined;
  }

  /** Texto de todo o buffer ativo (inclui o histórico), uma linha por linha. */
  texto(): string {
    const buffer = this.terminal.buffer.active;
    const linhas: string[] = [];
    for (let i = 0; i < buffer.length; i++) linhas.push(buffer.getLine(i)?.translateToString(true) ?? '');
    return linhas.join('\n');
  }

  /** Escreve direto no terminal (ponte de teste). */
  escrever(dados: string): void {
    this.porta?.escrever(dados);
  }

  dispose(): void {
    this.descartada = true;
    if (this.quadroPendente) cancelAnimationFrame(this.quadroPendente);
    this.observador.disconnect();
    this.elemento.removeEventListener('paste', this.aoColarNativo, true);
    this.elemento.removeEventListener('contextmenu', this.aoBotaoDireito);
    this.servicos.aoApontarLink(null);
    for (const descartavel of this.descartaveis.splice(0)) descartavel.dispose();
    this.desligarGpu();
    this.porta?.fechar();
    this.terminal.dispose();
  }
}
