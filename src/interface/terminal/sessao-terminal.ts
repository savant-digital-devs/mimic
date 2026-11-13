// Uma instância de xterm ligada a um terminal do principal. Uma por terminal; o xterm de um terminal escondido continua
// recebendo a saída (o buffer fica atual), mas sem renderização por GPU e sem redimensionar o pseudoterminal.
import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from '@xterm/addon-webgl';
import { Terminal, type ITheme } from '@xterm/xterm';
import { NEUTRO, TOKENS } from '../estilo/tokens';
import { abrirPorta, type PortaDoTerminal } from './porta-terminais';
import { teclaDoMimic } from './teclas-do-mimic';

/** Tamanho com que o principal cria os shells; o xterm começa igual até a primeira medição. */
const COLUNAS_INICIAIS = 120;
const LINHAS_INICIAIS = 30;

function token(nome: string): string {
  const valor = TOKENS[nome];
  if (valor === undefined) throw new Error(`token ${nome} não existe em TOKENS`);
  return valor;
}

/**
 * Tema do xterm pelos tokens (M-1, tokens.md, "Terminal"): fundo `--fundo`, texto `--texto`, seleção `--selecao-texto` e as
 * 16 cores `--terminal-ansi-*`. O terminal não é tingido pelo projeto (D-063), só o cursor, que é `--pc`; a área de
 * terminais provisória ainda não pertence a um projeto, então o cursor fica no neutro até a fatia 05.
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

export class SessaoDeTerminal {
  readonly terminal: Terminal;
  /** Quantas mensagens `redimensionar` já foram enviadas ao processo de terminais. */
  redimensionamentos = 0;
  /** Chamado com cada pedaço de saída recebido (usado só pela ponte de teste). */
  aoReceberDados: ((dados: string) => void) | undefined;

  private readonly fit = new FitAddon();
  private readonly observador: ResizeObserver;
  private webgl: WebglAddon | undefined;
  private porta: PortaDoTerminal | undefined;
  private aberto = false;
  private visivel = false;
  private ultimoEnviado: { colunas: number; linhas: number } | undefined;
  private quadroPendente = 0;
  private descartada = false;

  constructor(
    readonly terminalId: string,
    private readonly elemento: HTMLElement,
  ) {
    this.terminal = new Terminal({
      cols: COLUNAS_INICIAIS,
      rows: LINHAS_INICIAIS,
      scrollback: 2000,
      fontFamily: '"Cascadia Mono", Consolas, monospace',
      fontSize: 14,
      cursorBlink: false,
      allowProposedApi: false,
      theme: temaDoTerminal(),
    });
    this.terminal.loadAddon(this.fit);
    this.terminal.onData((dados) => this.porta?.escrever(dados));
    // R-05.14: as teclas do Mimic não vão ao programa; chegam ao registro de atalhos da janela (F6, Ctrl+Shift+J...).
    this.terminal.attachCustomKeyEventHandler((evento) => !teclaDoMimic(evento));
    this.observador = new ResizeObserver(() => {
      if (!this.visivel || this.quadroPendente) return;
      this.quadroPendente = requestAnimationFrame(() => {
        this.quadroPendente = 0;
        this.ajustar(false);
      });
    });
    this.observador.observe(elemento);
  }

  /** Abre a porta, anexa (recebe o buffer guardado) e, se estiver visível, ajusta o tamanho. */
  async iniciar(): Promise<void> {
    const porta = await abrirPorta(this.terminalId);
    if (this.descartada) {
      porta.fechar();
      return;
    }
    this.porta = porta;
    porta.aoReceber((resposta) => {
      if (resposta.tipo === 'dados') {
        this.aoReceberDados?.(resposta.dados);
        // A confirmação sai quando o xterm termina de processar: é ela que deixa o pseudoterminal correr de novo.
        this.terminal.write(resposta.dados, () => porta.consumido(resposta.dados.length));
      } else if (resposta.tipo === 'saiu') {
        this.terminal.write(`\r\n\x1b[2mO terminal terminou (código ${resposta.codigo}).\x1b[0m\r\n`);
      }
    });
    // Depois do anexo o programa precisa saber o tamanho: o primeiro ajuste visível reenvia sempre.
    this.ultimoEnviado = undefined;
    porta.anexar();
    if (this.visivel) this.ajustar(true);
  }

  definirVisivel(visivel: boolean): void {
    if (visivel === this.visivel) return;
    this.visivel = visivel;
    if (visivel) {
      if (!this.aberto) {
        this.terminal.open(this.elemento);
        this.aberto = true;
      }
      this.ajustar(false);
      this.ligarGpu();
      this.terminal.refresh(0, this.terminal.rows - 1);
    } else {
      this.desligarGpu();
    }
  }

  get estaVisivel(): boolean {
    return this.visivel;
  }

  /** Mede o espaço, ajusta o xterm e, se o tamanho mudou (ou `forcar`), avisa o pseudoterminal. */
  private ajustar(forcar: boolean): void {
    if (!this.aberto || !this.visivel) return;
    const proposta = this.fit.proposeDimensions();
    if (!proposta || !Number.isFinite(proposta.cols) || !Number.isFinite(proposta.rows)) return;
    if (proposta.cols !== this.terminal.cols || proposta.rows !== this.terminal.rows) this.terminal.resize(proposta.cols, proposta.rows);
    const { cols: colunas, rows: linhas } = this.terminal;
    const mudou = this.ultimoEnviado?.colunas !== colunas || this.ultimoEnviado.linhas !== linhas;
    if (this.porta && (forcar || mudou)) {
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

  escrever(dados: string): void {
    this.porta?.escrever(dados);
  }

  dispose(): void {
    this.descartada = true;
    if (this.quadroPendente) cancelAnimationFrame(this.quadroPendente);
    this.observador.disconnect();
    this.desligarGpu();
    this.porta?.fechar();
    this.terminal.dispose();
  }
}
