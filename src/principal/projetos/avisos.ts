// Lista dos avisos ativos, no principal (I-6, D-120): quem avisa (serviço de projetos, canais e, na tarefa 15, os dados)
// acrescenta aqui; a interface lê a lista na carga (`avisos.listar`, inclusive os dados antes de ela existir) e recebe cada
// novo por `avisos.novo`. Erro fica até ser dispensado; "aviso" sai sozinho em DURACAO_DO_AVISO_MS. Nada aqui vai ao log:
// o texto pode levar caminho.
import { DURACAO_DO_AVISO_MS, type Aviso } from '../../compartilhado/projetos/visao';

/** Teto de avisos ativos: passou dele, o mais antigo sai (uma fonte com defeito não enche a memória nem a tela). */
export const LIMITE_DE_AVISOS = 100;

export class ListaDeAvisos {
  private readonly ativos: Aviso[] = [];
  private readonly prazos = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly ouvintes = new Set<(aviso: Aviso) => void>();
  private contador = 0;

  /** Acrescenta e avisa quem ouve. Devolve o aviso com o id dado aqui. */
  acrescentar(aviso: Omit<Aviso, 'id'>): Aviso {
    this.contador += 1;
    const novo: Aviso = { id: `aviso-${this.contador}`, nivel: aviso.nivel, texto: aviso.texto };
    this.ativos.push(novo);
    while (this.ativos.length > LIMITE_DE_AVISOS) {
      const antigo = this.ativos[0];
      if (antigo) this.dispensar(antigo.id);
    }
    if (novo.nivel === 'aviso') this.prazos.set(novo.id, setTimeout(() => this.dispensar(novo.id), DURACAO_DO_AVISO_MS));
    for (const ouvinte of [...this.ouvintes]) {
      try {
        ouvinte(novo);
      } catch {
        // Quem ouve não muda a lista.
      }
    }
    return novo;
  }

  listar(): Aviso[] {
    return this.ativos.map((aviso) => ({ ...aviso }));
  }

  /** Tira o aviso da lista; id desconhecido (já saiu) não faz nada. */
  dispensar(id: string): void {
    const prazo = this.prazos.get(id);
    if (prazo !== undefined) clearTimeout(prazo);
    this.prazos.delete(id);
    const indice = this.ativos.findIndex((aviso) => aviso.id === id);
    if (indice >= 0) this.ativos.splice(indice, 1);
  }

  aoNovo(ouvinte: (aviso: Aviso) => void): () => void {
    this.ouvintes.add(ouvinte);
    return () => this.ouvintes.delete(ouvinte);
  }

  encerrar(): void {
    for (const prazo of this.prazos.values()) clearTimeout(prazo);
    this.prazos.clear();
  }
}
