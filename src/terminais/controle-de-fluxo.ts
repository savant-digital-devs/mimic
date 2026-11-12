/** Fila acima da qual o pseudoterminal é pausado (1 MiB). */
export const LIMITE_DA_FILA = 1_048_576;
/** Fila abaixo da qual o pseudoterminal volta a correr. A folga entre os dois evita pausar e retomar a cada lote. */
export const LIMITE_DE_RETOMADA = 262_144;

export interface AcoesDeFluxo {
  pausar(): void;
  retomar(): void;
}

/**
 * Contrapressão da saída de um terminal. Conta, por interface (a `chave`), os bytes enviados que a interface ainda não
 * confirmou ter consumido. Se a fila de qualquer interface passa do limite, pausa o pseudoterminal; retoma quando todas
 * baixam até o limite de retomada. Assim um terminal que despeja sem parar não enche a memória da interface.
 */
export class ControleDeFluxo<Chave> {
  private readonly filas = new Map<Chave, number>();
  private pausado = false;

  constructor(
    private readonly limite: number = LIMITE_DA_FILA,
    private readonly retomada: number = LIMITE_DE_RETOMADA,
    private readonly acoes: AcoesDeFluxo,
  ) {}

  enviado(chave: Chave, bytes: number): void {
    this.filas.set(chave, (this.filas.get(chave) ?? 0) + bytes);
    this.reavaliar();
  }

  consumido(chave: Chave, bytes: number): void {
    const atual = this.filas.get(chave);
    if (atual === undefined) return;
    this.filas.set(chave, Math.max(0, atual - bytes));
    this.reavaliar();
  }

  remover(chave: Chave): void {
    this.filas.delete(chave);
    this.reavaliar();
  }

  pendente(chave: Chave): number {
    return this.filas.get(chave) ?? 0;
  }

  maiorFila(): number {
    return Math.max(0, ...this.filas.values());
  }

  private reavaliar(): void {
    const maior = this.maiorFila();
    if (!this.pausado && maior > this.limite) {
      this.pausado = true;
      this.acoes.pausar();
    } else if (this.pausado && maior <= this.retomada) {
      this.pausado = false;
      this.acoes.retomar();
    }
  }
}
