// "Agente aguardando" (D-316, decisão 1; no lugar do BEL e do OSC de R-18.2): um terminal fora da tela cujo Claude passa a
// `waiting`, ou de `busy` para `idle` (o turno terminou), ganha um aviso. Um aviso por terminal, só em memória. O aviso some
// quando o terminal fica visível com a janela em foco, quando o `status` volta a `busy` ou vai a `null` (o Claude saiu),
// quando o terminal encerra ou fecha e quando o projeto fecha. "Fora da tela": não é o terminal visível, ou a janela está sem foco.
import type { EstadoDoAgente } from '../arquivos/sessoes-do-claude';

export interface AvisoDoAgente {
  id: string;
  terminalId: string;
  projetoId: string;
  quando: number;
  lido: boolean;
}

export interface DependenciasDosAvisosDoAgente {
  agora(): number;
  idNovo(): string;
}

export class AvisosDoAgente {
  /** Por terminal: o aviso ativo. */
  private readonly ativos = new Map<string, AvisoDoAgente>();
  /** Por terminal: o último `status` visto e o projeto. */
  private readonly estados = new Map<string, { projetoId: string; status: EstadoDoAgente | null }>();
  private readonly ouvintes = new Set<() => void>();
  private visivelId: string | null = null;
  private janelaComFoco = false;

  constructor(private readonly dependencias: DependenciasDosAvisosDoAgente) {}

  status(terminal: { id: string; projetoId: string }, status: EstadoDoAgente | null): void {
    const anterior = this.estados.get(terminal.id)?.status ?? null;
    this.estados.set(terminal.id, { projetoId: terminal.projetoId, status });
    // `busy` (o turno voltou a rodar) e `null` (o Claude saiu, a sessão foi limpa) tiram o aviso.
    if (status === 'busy' || status === null) {
      if (this.ativos.delete(terminal.id)) this.avisar();
      return;
    }
    const aguardando = status === 'waiting' || (status === 'idle' && anterior === 'busy');
    if (!aguardando || this.naTela(terminal.id)) return;
    const quando = this.dependencias.agora();
    const ativo = this.ativos.get(terminal.id);
    if (ativo) ativo.quando = quando;
    else this.ativos.set(terminal.id, { id: this.dependencias.idNovo(), terminalId: terminal.id, projetoId: terminal.projetoId, quando, lido: false });
    this.avisar();
  }

  /** O terminal que a interface mostra agora (ou nenhum) e se a janela tem foco. */
  visivel(terminalId: string | null, janelaComFoco: boolean): void {
    this.visivelId = terminalId;
    this.janelaComFoco = janelaComFoco;
    if (terminalId !== null && janelaComFoco && this.ativos.delete(terminalId)) this.avisar();
  }

  /** O terminal encerrou ou fechou. */
  terminalSaiu(terminalId: string): void {
    this.estados.delete(terminalId);
    if (this.ativos.delete(terminalId)) this.avisar();
  }

  projetoFechou(projetoId: string): void {
    let mudou = false;
    for (const [id, estado] of this.estados) if (estado.projetoId === projetoId) this.estados.delete(id);
    for (const [id, aviso] of this.ativos) {
      if (aviso.projetoId !== projetoId) continue;
      this.ativos.delete(id);
      mudou = true;
    }
    if (mudou) this.avisar();
  }

  /** Cópias, do mais recente para o mais antigo. */
  avisos(): AvisoDoAgente[] {
    return [...this.ativos.values()].map((aviso) => ({ ...aviso })).sort((a, b) => b.quando - a.quando);
  }

  marcarLido(id: string): boolean {
    for (const aviso of this.ativos.values()) {
      if (aviso.id !== id) continue;
      if (!aviso.lido) {
        aviso.lido = true;
        this.avisar();
      }
      return true;
    }
    return false;
  }

  aoMudar(ouvinte: () => void): () => void {
    this.ouvintes.add(ouvinte);
    return () => this.ouvintes.delete(ouvinte);
  }

  private naTela(terminalId: string): boolean {
    return this.janelaComFoco && this.visivelId === terminalId;
  }

  private avisar(): void {
    for (const ouvinte of [...this.ouvintes]) ouvinte();
  }
}
