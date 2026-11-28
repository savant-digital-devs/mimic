// terminais.json (F-19, R-19.1 a R-19.4): as abas de terminal de cada projeto, para voltarem na próxima abertura. Um gravador por
// projeto: a entrada de um projeto é refeita só a partir das abas dele, e as dos outros ficam como estavam. Projeto que não
// está liberado (verificando, indisponível, ainda não restaurado) mantém a entrada lida. No encerramento o estado é fotografado e
// congelado numa passada síncrona, antes de qualquer terminal ser encerrado: o que o encerramento causa (shell que sai, Claude
// que morre, queda do processo de terminais) nunca muda o arquivo.
// Nada da saída, da linha de comando, do título ou da pasta atual passa por aqui; o uuid da sessão nunca vai ao log (R-19.10).
import type { EntradaGuardada, TerminaisGuardadosDados } from '../dados/esquemas';
import type { Armazem } from '../dados/armazem';
import { registrar } from '../log/log';
import type { EstadoTerminal } from './entidade';

export type MotivoDoCongelamento = 'sair' | 'sessao-do-windows' | 'reiniciar';

/** O que se lê de uma aba do supervisor. */
export interface AbaParaGuardar {
  numero: number;
  estado: EstadoTerminal;
  sessaoClaude: string | null;
  emExecucao: boolean;
}

export interface DependenciasDosGuardados {
  armazem: Pick<Armazem<TerminaisGuardadosDados>, 'alterar' | 'descarregar' | 'esvaziar'>;
  /** As abas de terminal do projeto, na ordem da barra. */
  abas(projetoId: string): AbaParaGuardar[];
  /** Os projetos que podem ter aba agora (para a fotografia do congelamento). */
  projetos(): string[];
  /** O projeto está disponível e já foi restaurado: só então as abas dele valem como o estado a guardar. */
  liberado(projetoId: string): boolean;
  /** Congela a leitura das sessões do Claude, no mesmo passo síncrono (R-19.4). */
  congelarSessoes(): void;
  /** Volta a ler as sessões do Claude (D-314: a sessão do Windows que não terminou). */
  descongelarSessoes(): void;
  /** O que foi lido de `terminais.json`. */
  inicial: TerminaisGuardadosDados;
  /** Versão mais nova ou arquivo ilegível: nada é restaurado e nenhum arquivo é tocado (R-19.9); só vale em memória. */
  somenteMemoria?: boolean;
  /** "Continuar de onde parei" (R-19.8): desligado, nada é restaurado nem guardado. Padrão: ligado. */
  continuar?: boolean;
}

const UUID_DA_SESSAO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class TerminaisGuardados {
  private projetos: Record<string, EntradaGuardada>;
  private readonly ativas = new Map<string, number>();
  private estaCongelado = false;
  private ligado: boolean;
  /** Projetos cujas abas guardadas já foram recriadas (ou que nada tinham guardado): só eles são regravados a partir das abas vivas. */
  private readonly restaurados = new Set<string>();

  constructor(private readonly dependencias: DependenciasDosGuardados) {
    this.ligado = dependencias.continuar ?? true;
    this.projetos = dependencias.somenteMemoria || !this.ligado ? {} : { ...dependencias.inicial.projetos };
  }

  /**
   * "Continuar de onde parei" (R-19.8). Desligar esvazia o arquivo e as cópias (o Armazem bloqueado não toca nada) e nada mais
   * é guardado; ligar grava na hora as abas abertas dos projetos liberados.
   */
  async definirLigado(ligado: boolean): Promise<void> {
    if (ligado === this.ligado) return;
    this.ligado = ligado;
    if (!ligado) {
      // A aba ativa avisada pela interface fica em memória: religar grava as abas abertas com ela (não há o que esquecer no disco).
      this.projetos = {};
      await this.dependencias.armazem.esvaziar();
      return;
    }
    if (this.estaCongelado) return;
    for (const projetoId of this.dependencias.projetos()) this.atualizar(projetoId);
    await this.dependencias.armazem.descarregar().catch(() => undefined);
  }

  /** A entrada guardada do projeto (a lida do disco, ou a última atualizada), ou `undefined`. */
  entrada(projetoId: string): EntradaGuardada | undefined {
    return Object.hasOwn(this.projetos, projetoId) ? this.projetos[projetoId] : undefined;
  }

  /** Refaz a entrada do projeto a partir das abas dele agora; as dos outros projetos não mudam. */
  atualizar(projetoId: string): void {
    if (!this.ligado || this.estaCongelado || !this.podeGravar(projetoId)) return;
    const anterior = this.entrada(projetoId);
    const abas = this.dependencias.abas(projetoId);
    if (abas.length === 0 && anterior === undefined) return;
    const doAnterior = (numero: number) => anterior?.abas.find((aba) => aba.numero === numero);
    const guardadas = abas.map((aba) => {
      const antes = doAnterior(aba.numero);
      // Só o shell vivo diz o que está rodando e qual é a sessão; o que ainda não subiu, caiu ou encerrou fica como estava.
      if (aba.estado !== 'vivo') return { ...antes, numero: aba.numero, sessaoClaude: antes?.sessaoClaude ?? null, rodando: antes?.rodando ?? false };
      const sessao = aba.sessaoClaude !== null && UUID_DA_SESSAO.test(aba.sessaoClaude) ? aba.sessaoClaude : null;
      return { ...antes, numero: aba.numero, sessaoClaude: sessao, rodando: aba.emExecucao };
    });
    // A ativa que a interface avisou; sem ela (ou se a aba saiu), a que já estava guardada, se ainda existe.
    const abaAtiva = [this.ativas.get(projetoId), anterior?.abaAtiva].find((numero) => numero != null && guardadas.some((aba) => aba.numero === numero)) ?? null;
    const depois: EntradaGuardada = { ...anterior, abaAtiva, abas: guardadas };
    if (JSON.stringify(depois) === JSON.stringify(anterior)) return;
    this.gravar({ ...this.projetos, [projetoId]: depois });
  }

  /** A restauração do projeto terminou (a tarefa 4 chama): daqui em diante a entrada reflete as abas vivas. */
  marcarRestaurado(projetoId: string): void {
    this.restaurados.add(projetoId);
  }

  /** Disponível e restaurado; sem entrada lida não há o que perder, então vale como restaurado na hora (R-19.2). */
  private podeGravar(projetoId: string): boolean {
    if (!this.dependencias.liberado(projetoId)) return false;
    if (this.restaurados.has(projetoId)) return true;
    if (this.entrada(projetoId) !== undefined) return false;
    this.restaurados.add(projetoId);
    return true;
  }

  /** O número da aba ativa que se conhece do projeto: a última avisada pela interface, ou a guardada; `null` se nenhuma. */
  abaAtiva(projetoId: string): number | null {
    return this.ativas.get(projetoId) ?? this.entrada(projetoId)?.abaAtiva ?? null;
  }

  /** A aba `numero` é a ativa do projeto (vinda da interface). */
  ativar(projetoId: string, numero: number): void {
    if (this.estaCongelado) return;
    if (!this.ligado) {
      this.ativas.set(projetoId, numero);
      return;
    }
    if (!this.podeGravar(projetoId)) return;
    this.ativas.set(projetoId, numero);
    this.atualizar(projetoId);
  }

  /** O projeto foi fechado ou removido da lista: a entrada dele sai. */
  esquecer(projetoId: string): void {
    this.ativas.delete(projetoId);
    if (!this.ligado || this.estaCongelado || !Object.hasOwn(this.projetos, projetoId)) return;
    const resto = { ...this.projetos };
    delete resto[projetoId];
    this.gravar(resto);
  }

  /**
   * Fotografa o estado de agora, agenda a gravação imediata e trava (R-19.4). Síncrono: tem de rodar antes de qualquer terminal
   * ser encerrado. Só o primeiro pedido vale (o motivo é o do primeiro).
   */
  congelar(motivo: MotivoDoCongelamento): void {
    if (this.estaCongelado) return;
    this.dependencias.congelarSessoes();
    for (const projetoId of this.dependencias.projetos()) this.atualizar(projetoId);
    this.estaCongelado = true;
    void this.dependencias.armazem.descarregar().catch(() => undefined);
    registrar({ nivel: 'info', origem: 'terminais', codigo: 'terminais.congelado', dados: { estado: motivo } });
  }

  /**
   * D-314: o `query-session-end` congelou e nem o `session-end` nem o `before-quit` vieram (o desligamento foi cancelado). Volta a
   * gravar, com as sessões do Claude lidas de novo, e grava na hora o estado de agora; o próximo pedido congela de novo.
   */
  descongelar(): void {
    if (!this.estaCongelado) return;
    this.estaCongelado = false;
    this.dependencias.descongelarSessoes();
    for (const projetoId of this.dependencias.projetos()) this.atualizar(projetoId);
    void this.dependencias.armazem.descarregar().catch(() => undefined);
    registrar({ nivel: 'info', origem: 'terminais', codigo: 'terminais.descongelado' });
  }

  congelado(): boolean {
    return this.estaCongelado;
  }

  private gravar(projetos: Record<string, EntradaGuardada>): void {
    this.projetos = projetos;
    this.dependencias.armazem.alterar((valor) => ({ ...valor, projetos }));
  }
}
