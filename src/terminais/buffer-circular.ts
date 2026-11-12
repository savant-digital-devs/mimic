const ESC = 0x1b;
const CR = 0x0d;
const LF = 0x0a;

/**
 * Guarda os últimos bytes da saída de um terminal (2 MiB por terminal, D-072). `anexar` devolve esse conteúdo a uma
 * interface nova. O conteúdo nunca começa no meio de um caractere UTF-8 nem de uma sequência de escape: o corte vai
 * para o primeiro limite seguro (um ESC, um CR ou logo depois de um LF). Se não houver nenhum, devolve vazio: o
 * redimensionamento que segue o anexo faz o programa redesenhar a tela.
 */
export class BufferCircular {
  /** Armazenamento linear com folga de um limite: compactado só quando enche, para o custo por byte ser constante. */
  private dados: Uint8Array;
  private usado = 0;
  /** Já se descartou algo do começo: o início do que sobrou pode estar no meio de uma sequência. */
  private cortado = false;

  constructor(private readonly limiteBytes: number) {
    if (!Number.isInteger(limiteBytes) || limiteBytes < 1) throw new RangeError('o limite do buffer precisa ser um inteiro positivo');
    this.dados = new Uint8Array(Math.min(limiteBytes * 2, 64 * 1024));
  }

  acrescentar(novos: Uint8Array): void {
    // Um bloco maior que o limite só contribui com o fim dele.
    if (novos.length > this.limiteBytes) this.cortado = true;
    const util = novos.length > this.limiteBytes ? novos.subarray(novos.length - this.limiteBytes) : novos;
    if (this.usado + util.length > this.limiteBytes * 2) this.compactar();
    if (this.usado + util.length > this.dados.length) this.crescer(this.usado + util.length);
    this.dados.set(util, this.usado);
    this.usado += util.length;
  }

  /** Cópia do conteúdo guardado: no máximo `limiteBytes`, começando num limite seguro. */
  conteudo(): Uint8Array {
    const truncado = this.cortado || this.usado > this.limiteBytes;
    const inicio = Math.max(0, this.usado - this.limiteBytes);
    const janela = this.dados.subarray(inicio, this.usado);
    if (!truncado) return janela.slice();
    // Pode ter havido corte antes de `inicio` (ou ele mesmo cai no meio de algo): procura o primeiro ponto seguro.
    for (let i = 0; i < janela.length; i++) {
      const byte = janela[i]!;
      if (byte === ESC || byte === CR) return janela.slice(i);
      if (byte === LF) return janela.slice(i + 1);
    }
    return new Uint8Array(0);
  }

  private compactar(): void {
    this.cortado = true;
    const mantido = Math.min(this.usado, this.limiteBytes);
    this.dados.copyWithin(0, this.usado - mantido, this.usado);
    this.usado = mantido;
  }

  private crescer(minimo: number): void {
    const maior = new Uint8Array(Math.min(Math.max(this.dados.length * 2, minimo), Math.max(this.limiteBytes * 2, minimo)));
    maior.set(this.dados.subarray(0, this.usado));
    this.dados = maior;
  }
}
