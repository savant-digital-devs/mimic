// Gerente da observação de disco (D-144, D-145, D-153): assina e desassina cada projeto conforme a visão do serviço e guarda o
// estado da observação. Projeto disponível em disco local ou removível: uma assinatura recursiva; em rede: `consulta`, sem
// assinatura (a interface relista sozinha). Eventos viram pastas sujas pelo agrupador do projeto. Nada aqui lança para fora nem
// espera disco sem prazo (o observador põe o prazo na assinatura); o log leva só estado e contagem, nunca caminho nem nome.
import type { EstadoDaObservacao, MudancaDoProjeto, MudancaNaArvore } from '../../compartilhado/arvore/contrato';
import type { VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import type { Assinatura, EventoDeDisco, Observador } from '../arquivos/observador';
import { registrar, registrarErro } from '../log/log';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Relogio } from '../projetos/sonda';
import type { TipoDeUnidade } from '../projetos/tipo-de-unidade';
import { criarAgrupador, type Agrupador } from './agrupador';
import { ehAPropriaRaiz, pastaMaeDoRelativo, relativoDoEvento } from './caminho-do-evento';

/** Erros do observador que, dentro desta janela, deixam a observação `falhou` (D-153). */
export const ERROS_ATE_FALHAR = 3;
export const JANELA_DE_ERROS_MS = 60_000;

const RELOGIO_REAL: Relogio = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as NodeJS.Timeout),
};

export interface DependenciasDoGerente {
  servico: Pick<ServicoDeProjetos, 'visao' | 'aoMudar' | 'raizDe'>;
  observador: Observador;
  tipoDeUnidade: (chave: string) => Promise<TipoDeUnidade>;
  /** Relativo do caminho do evento (não da pasta-mãe) que pode seguir; a tarefa 5 passa `(r) => !caminhoEscondido(r)`. */
  filtro?: (relativo: string) => boolean;
  relogio?: Relogio;
}

export interface GerenteDeObservacao {
  iniciar(): void;
  estado(projetoId: string): EstadoDaObservacao;
  atualizar(projetoId: string): Promise<void>;
  aoMudar(ouvinte: (m: MudancaDoProjeto) => void): () => void;
  /**
   * Os caminhos dos eventos de disco de um projeto, sem filtro e sem agrupar (fatia 07): quem acompanha os arquivos abertos
   * em aba ouve por aqui, na mesma assinatura da árvore (D-052). `relativos` nulo: pode ter mudado qualquer coisa (a
   * observação acabou de ligar, houve erro ou o evento é da própria raiz).
   */
  aoEventosDeDisco(ouvinte: (e: EventosDeDiscoDoProjeto) => void): () => void;
  encerrar(): Promise<void>;
}

export interface EventosDeDiscoDoProjeto {
  projetoId: string;
  relativos: readonly string[] | null;
}

interface Acompanhado {
  projetoId: string;
  pastaId: string;
  /** Raiz em que a observação atual foi ligada; `null` quando parada. */
  raiz: string | null;
  estado: EstadoDaObservacao;
  assinatura: Assinatura | null;
  agrupador: Agrupador;
  /** Temporizadores dos erros recentes: cada um tira o próprio erro da conta ao fim da janela de 60 s. */
  erros: Set<unknown>;
  /** Sobe a cada ligar e desligar: resposta de uma ligação antiga é descartada (e a assinatura dela, cancelada). */
  geracao: number;
}

export function criarGerenteDeObservacao(deps: DependenciasDoGerente): GerenteDeObservacao {
  const relogio = deps.relogio ?? RELOGIO_REAL;
  const filtro = deps.filtro ?? (() => true);
  const acompanhados = new Map<string, Acompanhado>();
  const ouvintes = new Set<(m: MudancaDoProjeto) => void>();
  const ligacoesEmAndamento = new Set<Promise<void>>();
  let pararDeOuvir: (() => void) | null = null;
  let iniciado = false;
  let encerrado = false;
  /** O encerramento da primeira chamada de `encerrar`: as seguintes devolvem esta mesma promessa. */
  let encerramento: Promise<void> | null = null;

  const emitir = (a: Acompanhado, mudanca: MudancaNaArvore): void => {
    if (encerrado) return;
    const m: MudancaDoProjeto = { projetoId: a.projetoId, pastaId: a.pastaId, mudanca };
    for (const ouvinte of [...ouvintes]) {
      try {
        ouvinte(m);
      } catch (erro) {
        registrarErro('arvore', 'arvore.ouvinte', erro);
      }
    }
  };

  const ouvintesDeDisco = new Set<(e: EventosDeDiscoDoProjeto) => void>();
  const emitirDeDisco = (a: Acompanhado, relativos: readonly string[] | null): void => {
    if (encerrado) return;
    for (const ouvinte of [...ouvintesDeDisco]) {
      try {
        ouvinte({ projetoId: a.projetoId, relativos });
      } catch (erro) {
        registrarErro('arvore', 'arvore.ouvinte', erro);
      }
    }
  };

  const mudarEstado = (a: Acompanhado, estado: EstadoDaObservacao): void => {
    if (a.estado === estado) return;
    a.estado = estado;
    emitir(a, { tipo: 'observacao', estado });
  };

  const zerarErros = (a: Acompanhado): void => {
    for (const alca of a.erros) relogio.clearTimeout(alca);
    a.erros.clear();
  };

  const cancelarAssinatura = async (a: Acompanhado): Promise<void> => {
    const assinatura = a.assinatura;
    a.assinatura = null;
    if (!assinatura) return;
    try {
      await assinatura.cancelar();
    } catch (erro) {
      registrarErro('arvore', 'arvore.cancelar', erro);
    }
  };

  const novo = (projetoId: string, pastaId: string): Acompanhado => {
    const a: Acompanhado = {
      projetoId,
      pastaId,
      raiz: null,
      estado: 'parada',
      assinatura: null,
      agrupador: criarAgrupador({ emitir: (m) => emitir(a, m), relogio }),
      erros: new Set(),
      geracao: 0,
    };
    return a;
  };

  /** Desliga sem esperar o cancelamento (a assinatura já não repassa nada depois da geração nova). */
  const desligar = (a: Acompanhado): Promise<void> => {
    a.geracao++;
    a.raiz = null;
    a.agrupador.descartar();
    zerarErros(a);
    const cancelamento = cancelarAssinatura(a);
    mudarEstado(a, 'parada');
    return cancelamento;
  };

  const aoEventos = (a: Acompanhado, geracao: number, raiz: string, eventos: readonly EventoDeDisco[]): void => {
    if (encerrado || a.geracao !== geracao) return;
    const pastas: string[] = [];
    const caminhos: string[] = [];
    let aRaiz = false;
    for (const evento of eventos) {
      // A própria raiz (apagada ou renomeada) não se descarta: vira a pasta suja `''`, e a releitura da raiz leva o projeto a
      // indisponível pelo caminho normal.
      if (ehAPropriaRaiz(raiz, evento.caminho)) {
        pastas.push('');
        aRaiz = true;
        continue;
      }
      const relativo = relativoDoEvento(raiz, evento.caminho);
      if (relativo === null) continue;
      caminhos.push(relativo);
      // O filtro olha o caminho do próprio evento (emenda 5): `.git\index` some, mesmo que a pasta-mãe seja `.git`.
      if (!filtro(relativo)) continue;
      pastas.push(pastaMaeDoRelativo(relativo));
    }
    if (pastas.length > 0) a.agrupador.acrescentar(pastas);
    if (aRaiz) emitirDeDisco(a, null);
    else if (caminhos.length > 0) emitirDeDisco(a, caminhos);
  };

  const aoErro = (a: Acompanhado, geracao: number): void => {
    if (encerrado || a.geracao !== geracao) return;
    const alca = relogio.setTimeout(() => a.erros.delete(alca), JANELA_DE_ERROS_MS);
    a.erros.add(alca);
    // Relê tudo uma vez: o erro (inclusive o estouro do buffer do Windows) pode ter engolido eventos.
    a.agrupador.todas();
    emitirDeDisco(a, null);
    if (a.erros.size >= ERROS_ATE_FALHAR) {
      const erros = a.erros.size;
      a.geracao++;
      a.agrupador.descartar();
      void cancelarAssinatura(a);
      mudarEstado(a, 'falhou');
      registrar({ nivel: 'aviso', origem: 'arvore', codigo: 'arvore.observacao', dados: { estado: 'falhou', tentativa: erros } });
      return;
    }
    const raiz = a.raiz;
    if (raiz !== null) void religar(a, raiz);
  };

  /** Liga a observação de `a` na `raiz`. Nunca rejeita. */
  const ligarAgora = async (a: Acompanhado, raiz: string): Promise<void> => {
    const geracao = ++a.geracao;
    a.raiz = raiz;
    a.agrupador.descartar();
    // A assinatura anterior (raiz que mudou com o projeto ainda disponível) sai antes de assinar de novo: sem isto ela ficaria
    // viva e sem referência. O desligamento começa já (a referência some agora); a nova assinatura espera ele terminar.
    const anterior = cancelarAssinatura(a);
    try {
      // D-145: rede não recebe assinatura nativa. A chave UNC já basta; letra de unidade pergunta o tipo (com cache, D-110).
      if (raiz.startsWith('\\\\')) {
        mudarEstado(a, 'consulta');
        return;
      }
      mudarEstado(a, 'iniciando');
      let tipo: TipoDeUnidade;
      try {
        tipo = await deps.tipoDeUnidade(raiz);
      } catch {
        tipo = 'desconhecida';
      }
      if (encerrado || a.geracao !== geracao) return;
      if (tipo === 'rede') {
        mudarEstado(a, 'consulta');
        return;
      }
      await anterior;
      if (encerrado || a.geracao !== geracao) return;
      const resultado = await deps.observador.assinar(
        raiz,
        (eventos) => aoEventos(a, geracao, raiz, eventos),
        () => aoErro(a, geracao),
      );
      if (encerrado || a.geracao !== geracao) {
        // Ligação antiga (o projeto fechou, mudou de raiz ou o Mimic saiu): a assinatura não pode sobrar.
        if (resultado.ok) await resultado.valor.cancelar().catch((erro: unknown) => registrarErro('arvore', 'arvore.cancelar', erro));
        return;
      }
      if (!resultado.ok) {
        mudarEstado(a, 'falhou');
        registrar({ nivel: 'aviso', origem: 'arvore', codigo: 'arvore.observacao', dados: { estado: 'falhou', tentativa: a.erros.size } });
        return;
      }
      a.assinatura = resultado.valor;
      mudarEstado(a, 'ativa');
      // Emenda 3: entre listar e assinar o disco pode ter mudado; ao ficar ativa, a interface relê as pastas abertas.
      a.agrupador.todas();
      emitirDeDisco(a, null);
    } catch (erro) {
      registrarErro('arvore', 'arvore.ligar', erro);
      if (!encerrado && a.geracao === geracao) mudarEstado(a, 'falhou');
    } finally {
      // Em toda saída (rede, ligação antiga, falha) o cancelamento da anterior terminou antes de a ligação dar por feita:
      // quem espera a ligação (`encerrar`) espera também ele. `cancelarAssinatura` nunca rejeita.
      await anterior;
    }
  };

  /** `ligarAgora` registrado entre os em andamento: `encerrar` espera também eles (e o cancelamento de assinatura tardia). */
  const ligar = (a: Acompanhado, raiz: string): Promise<void> => {
    const ligacao = ligarAgora(a, raiz);
    ligacoesEmAndamento.add(ligacao);
    void ligacao.finally(() => ligacoesEmAndamento.delete(ligacao));
    return ligacao;
  };

  const religar = async (a: Acompanhado, raiz: string): Promise<void> => {
    const geracao = ++a.geracao;
    await cancelarAssinatura(a);
    // Enquanto cancelava, o projeto pode ter fechado, mudado de raiz ou sido religado por outro caminho: aí não liga de novo.
    if (encerrado || a.geracao !== geracao) return;
    await ligar(a, raiz);
  };

  const sincronizar = (visao: VisaoDosProjetos): void => {
    if (encerrado) return;
    const vistos = new Set<string>();
    for (const projeto of visao.projetos) {
      vistos.add(projeto.id);
      let a = acompanhados.get(projeto.id);
      const raiz = projeto.estado === 'disponivel' ? deps.servico.raizDe(projeto.id, projeto.pastaId) : null;
      if (raiz === null) {
        if (a && a.estado !== 'parada') void desligar(a);
        continue;
      }
      if (!a) {
        a = novo(projeto.id, projeto.pastaId);
        acompanhados.set(projeto.id, a);
      }
      a.pastaId = projeto.pastaId;
      // Já ligado nesta raiz (ou falhou nela): nada muda. `falhou` só sai por `atualizar` ou por o projeto voltar a disponível.
      if (a.raiz === raiz && a.estado !== 'parada') continue;
      void ligar(a, raiz);
    }
    for (const [id, a] of acompanhados) {
      if (vistos.has(id)) continue;
      void desligar(a);
      acompanhados.delete(id);
    }
  };

  const sincronizarSemLancar = (visao: VisaoDosProjetos): void => {
    try {
      sincronizar(visao);
    } catch (erro) {
      registrarErro('arvore', 'arvore.sincronizar', erro);
    }
  };

  /** Para de ouvir o serviço, cancela as assinaturas e espera as ligações em andamento. Nunca rejeita. */
  const encerrarAgora = async (): Promise<void> => {
    encerrado = true;
    pararDeOuvir?.();
    pararDeOuvir = null;
    const cancelamentos: Promise<void>[] = [];
    for (const a of acompanhados.values()) {
      a.geracao++;
      a.raiz = null;
      a.agrupador.descartar();
      zerarErros(a);
      cancelamentos.push(cancelarAssinatura(a));
    }
    acompanhados.clear();
    // As ligações em andamento também: uma assinatura que chega depois do encerramento é cancelada dentro de `ligarAgora`,
    // e o processo não pode sair antes disso.
    await Promise.allSettled([...cancelamentos, ...ligacoesEmAndamento]);
  };

  return {
    iniciar() {
      if (iniciado || encerrado) return;
      iniciado = true;
      pararDeOuvir = deps.servico.aoMudar(sincronizarSemLancar);
      sincronizarSemLancar(deps.servico.visao());
    },

    estado(projetoId) {
      return acompanhados.get(projetoId)?.estado ?? 'parada';
    },

    async atualizar(projetoId) {
      if (encerrado) return;
      try {
        const projeto = deps.servico.visao().projetos.find((p) => p.id === projetoId);
        if (!projeto) return;
        let a = acompanhados.get(projetoId);
        if (!a) {
          a = novo(projeto.id, projeto.pastaId);
          acompanhados.set(projeto.id, a);
        }
        a.pastaId = projeto.pastaId;
        zerarErros(a);
        const raiz = projeto.estado === 'disponivel' ? deps.servico.raizDe(projeto.id, projeto.pastaId) : null;
        if (raiz === null) {
          await desligar(a);
        } else {
          await religar(a, raiz);
        }
        // Ao ficar `ativa`, a ligação já emitiu `todas`; nos outros estados a releitura sai daqui.
        if (a.estado !== 'ativa') a.agrupador.todas();
      } catch (erro) {
        registrarErro('arvore', 'arvore.atualizar', erro);
      }
    },

    aoMudar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    aoEventosDeDisco(ouvinte) {
      ouvintesDeDisco.add(ouvinte);
      return () => {
        ouvintesDeDisco.delete(ouvinte);
      };
    },

    encerrar() {
      // A segunda chamada (outro ouvinte pedindo a saída de novo) espera o mesmo encerramento, não resolve na hora.
      encerramento ??= encerrarAgora();
      return encerramento;
    },
  };
}
