// F-18: quando cada conta é consultada. Ciclo de 5 min escalonado entre as contas; retomada da suspensão e rede de volta
// marcam uma consulta por conta em até 30 s; teto de 4 consultas por conta em qualquer janela de 5 min (ciclo, retomada e
// rede somados, D-316); com limite do GitHub, nada daquela conta sai antes do fim da espera. A janela minimizada não muda
// nada (D-299). Uma conta nunca tem duas consultas ao mesmo tempo; entre contas, a fila `fundo` do executor já serializa.
import type { ResultadoDaConsulta } from './consulta-do-github';
import type { ContaParaConsulta } from './contas-a-consultar';

export const INTERVALO_MS = 300_000;
export const JANELA_MS = 300_000;
export const TETO_POR_JANELA = 4;
export const ESPALHAMENTO_DA_RETOMADA_MS = 30_000;

export interface DependenciasDaAgenda {
  consultar(conta: ContaParaConsulta): Promise<ResultadoDaConsulta>;
  aoResultado(conta: ContaParaConsulta, resultado: ResultadoDaConsulta): void;
  agora(): number;
  agendar(fn: () => void, ms: number): () => void;
  aleatorio(): number;
}

interface EstadoDaConta {
  conta: ContaParaConsulta;
  /** A próxima consulta marcada: quando e como desmarcar. */
  marcada: { quando: number; cancelar: () => void } | null;
  emAndamento: boolean;
  /** Pedido de retomada ou rede de volta enquanto a consulta estava em andamento. */
  repetir: boolean;
}

export class AgendaDasContas {
  private readonly contas = new Map<string, EstadoDaConta>();
  // Por chave, sobrevivem à saída da conta: tirar e pôr o workspace de volta não zera o teto nem o limite.
  private readonly inicios = new Map<string, number[]>();
  private readonly limites = new Map<string, number>();
  private readonly comDados = new Set<string>();
  private encerrada = false;

  constructor(private readonly deps: DependenciasDaAgenda) {}

  definirContas(contas: ContaParaConsulta[]): void {
    if (this.encerrada) return;
    const chaves = new Set(contas.map((c) => c.chave));
    for (const [chave, estado] of this.contas) {
      if (chaves.has(chave)) continue;
      estado.marcada?.cancelar();
      estado.marcada = null;
      // O resultado de uma consulta em andamento é descartado: `concluir` confere se o estado ainda é o da lista.
      this.contas.delete(chave);
    }
    const agora = this.deps.agora();
    contas.forEach((conta, i) => {
      const atual = this.contas.get(conta.chave);
      if (atual) {
        atual.conta = conta;
        return;
      }
      const estado: EstadoDaConta = { conta, marcada: null, emAndamento: false, repetir: false };
      this.contas.set(conta.chave, estado);
      this.marcar(estado, agora + (i * INTERVALO_MS) / contas.length);
    });
  }

  retomou(): void {
    this.espalhar();
  }

  redeVoltou(): void {
    this.espalhar();
  }

  /** Gancho de teste: consulta cada conta já, respeitando limite e teto (o que não cabe fica marcado para quando cabe). */
  async consultarAgora(): Promise<void> {
    if (this.encerrada) return;
    const agora = this.deps.agora();
    for (const estado of [...this.contas.values()]) {
      if (this.contas.get(estado.conta.chave) !== estado || estado.emAndamento) continue;
      if (this.permitidaEm(estado.conta.chave, agora) <= agora) await this.consultar(estado);
      else this.adiantar(estado, agora);
    }
  }

  estado(chave: string): { primeira: boolean; limiteAte: number | null } {
    const limite = this.limites.get(chave);
    return { primeira: !this.comDados.has(chave), limiteAte: limite !== undefined && limite > this.deps.agora() ? limite : null };
  }

  encerrar(): void {
    this.encerrada = true;
    for (const estado of this.contas.values()) estado.marcada?.cancelar();
    this.contas.clear();
  }

  private espalhar(): void {
    if (this.encerrada) return;
    const agora = this.deps.agora();
    for (const estado of this.contas.values()) {
      const quando = agora + Math.floor(this.deps.aleatorio() * ESPALHAMENTO_DA_RETOMADA_MS);
      if (estado.emAndamento) estado.repetir = true;
      else this.adiantar(estado, quando);
    }
  }

  /** Marca para `quando` (ou para quando caber), só se for antes da já marcada: nunca duas marcadas para a mesma conta. */
  private adiantar(estado: EstadoDaConta, quando: number): void {
    const alvo = Math.max(quando, this.permitidaEm(estado.conta.chave, quando));
    if (estado.marcada && estado.marcada.quando <= alvo) return;
    this.marcar(estado, alvo);
  }

  private marcar(estado: EstadoDaConta, quando: number): void {
    estado.marcada?.cancelar();
    const alvo = Math.max(quando, this.permitidaEm(estado.conta.chave, quando));
    const atraso = Math.max(0, alvo - this.deps.agora());
    const cancelar = this.deps.agendar(() => {
      if (estado.marcada?.cancelar !== cancelar) return;
      estado.marcada = null;
      this.disparar(estado);
    }, atraso);
    estado.marcada = { quando: alvo, cancelar };
  }

  private disparar(estado: EstadoDaConta): void {
    if (this.encerrada || this.contas.get(estado.conta.chave) !== estado) return;
    if (estado.emAndamento) {
      estado.repetir = true;
      return;
    }
    const agora = this.deps.agora();
    const permitida = this.permitidaEm(estado.conta.chave, agora);
    if (permitida > agora) {
      this.marcar(estado, permitida);
      return;
    }
    void this.consultar(estado);
  }

  /** O primeiro instante, a partir de `desde`, em que a conta pode consultar: fora do limite e abaixo do teto da janela. */
  private permitidaEm(chave: string, desde: number): number {
    let quando = desde;
    const limite = this.limites.get(chave);
    if (limite !== undefined && limite > quando) quando = limite;
    const inicios = this.inicios.get(chave) ?? [];
    if (inicios.length >= TETO_POR_JANELA) {
      // Cabe quando a 4ª mais recente sai da janela.
      const liberaEm = (inicios[inicios.length - TETO_POR_JANELA] as number) + JANELA_MS;
      if (liberaEm > quando) quando = liberaEm;
    }
    return quando;
  }

  private async consultar(estado: EstadoDaConta): Promise<void> {
    const chave = estado.conta.chave;
    estado.marcada?.cancelar();
    estado.marcada = null;
    estado.emAndamento = true;
    estado.repetir = false;
    const inicio = this.deps.agora();
    this.inicios.set(chave, [...(this.inicios.get(chave) ?? []), inicio].slice(-TETO_POR_JANELA));
    const conta = estado.conta;
    let resultado: ResultadoDaConsulta;
    try {
      resultado = await this.deps.consultar(conta);
    } catch {
      resultado = { tipo: 'inesperada' };
    }
    estado.emAndamento = false;
    // A conta saiu da lista (ou a agenda encerrou) durante a consulta: o resultado é descartado.
    if (this.encerrada || this.contas.get(chave) !== estado) return;
    if (resultado.tipo === 'limite') this.limites.set(chave, resultado.ate);
    else if (resultado.tipo === 'ok') {
      this.limites.delete(chave);
      this.comDados.add(chave);
    }
    try {
      this.deps.aoResultado(conta, resultado);
    } catch {
      // Quem ouve não derruba a agenda.
    }
    if (this.encerrada || this.contas.get(chave) !== estado) return;
    this.marcar(estado, inicio + INTERVALO_MS);
    if (estado.repetir) {
      estado.repetir = false;
      this.adiantar(estado, this.deps.agora() + Math.floor(this.deps.aleatorio() * ESPALHAMENTO_DA_RETOMADA_MS));
    }
  }
}
