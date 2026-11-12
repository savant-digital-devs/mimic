import { podeEscrever, transicao, type EstadoTerminal } from './maquina-estados';

/** O que o terminal precisa de um pseudoterminal; o IPty do node-pty cumpre, e o teste usa um falso. */
export interface PtyMinimo {
  readonly pid: number;
  write(dados: string): void;
  resize(colunas: number, linhas: number): void;
  kill(): void;
  onData(ouvinte: (dados: string) => void): unknown;
  onExit(ouvinte: (codigo: number) => void): unknown;
}

/** Um terminal vivo dentro do processo de terminais: o pseudoterminal mais a máquina de estados. */
export class TerminalPty {
  private _estado: EstadoTerminal = 'vivo';

  constructor(
    private readonly pty: PtyMinimo,
    aoReceberDados: (dados: string) => void,
    aoSair: (codigo: number) => void,
  ) {
    pty.onData(aoReceberDados);
    pty.onExit((codigo) => {
      this._estado = transicao(this._estado, 'saiu');
      aoSair(codigo);
    });
  }

  get estado(): EstadoTerminal {
    return this._estado;
  }

  get pid(): number {
    return this.pty.pid;
  }

  escrever(dados: string): void {
    if (!podeEscrever(this._estado)) return;
    this.pty.write(dados);
  }

  redimensionar(colunas: number, linhas: number): void {
    if (this._estado !== 'vivo') return;
    try {
      this.pty.resize(colunas, linhas);
    } catch {
      // O pseudoterminal pode ter acabado de fechar; redimensionar um terminal que morre não é erro.
    }
  }

  /** Pede o fim do terminal. Repetir o pedido não faz nada. */
  encerrar(): void {
    if (this._estado === 'encerrando') return;
    this._estado = transicao(this._estado, 'pediu-encerrar');
    this.pty.kill();
  }
}
