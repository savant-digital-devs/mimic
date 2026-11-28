// A pasta escolhida no seletor de "Abrir pasta…" fica no processo principal (D-050): a interface recebe só um id e o devolve em
// `projetos.adicionarA` (e na procura, tarefa 7). Poucas guardadas: a mais antiga sai quando passa do limite.
export const MAXIMO_DE_ESCOLHAS = 16;

export class EscolhasDePasta {
  private readonly guardadas = new Map<string, string>();

  constructor(private readonly novoId: () => string) {}

  guardar(caminho: string): string {
    const id = this.novoId();
    this.guardadas.set(id, caminho);
    while (this.guardadas.size > MAXIMO_DE_ESCOLHAS) this.guardadas.delete(this.guardadas.keys().next().value!);
    return id;
  }

  /** O caminho, sem consumir (a procura lê a raiz e a escolha continua valendo). */
  ver(id: string): string | null {
    return this.guardadas.get(id) ?? null;
  }

  /** O caminho, de uso único. */
  tomar(id: string): string | null {
    const caminho = this.guardadas.get(id) ?? null;
    this.guardadas.delete(id);
    return caminho;
  }
}
