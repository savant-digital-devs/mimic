// Armazém do painel de contexto na interface (F-16): o último contexto de cada projeto aberto (branch, task, PR), como o
// principal o publica por `contexto.mudou`, o que a interface sabe do token do ClickUp (se existe e o nome da conta — o token
// nunca chega aqui) e o que só a tela lembra de cada projeto: a aba em uso, as seções recolhidas e quantos lotes de cada lista
// estão à mostra (R-16.12, R-16.13). Tudo só em memória da página: nada do conteúdo vai ao armazenamento do navegador. Sem
// React e sem `window`: a porta é injetada.
import { LOTE_DO_PAINEL, type ContextoDoProjeto, type EstadoDoClickUp, type ModeloDeTask, type MudancaDoContexto, type ResultadoDoToken } from '../../compartilhado/contexto/contrato';
import type { Resultado } from '../../compartilhado/erros';

export interface PortaDoContexto {
  estado(e: { projetoId: string }): Promise<Resultado<{ contexto: ContextoDoProjeto | null }>>;
  atualizar(e: { projetoId: string; forcar: boolean }): Promise<Resultado<null>>;
  vincular(e: { projetoId: string; colado: string }): Promise<Resultado<{ aceito: boolean }>>;
  desvincular(e: { projetoId: string }): Promise<Resultado<null>>;
  definirModelo(e: { projetoId: string; modelo: ModeloDeTask }): Promise<Resultado<null>>;
  abrirFora(e: { projetoId: string; destino: 'clickup' | 'github' }): Promise<Resultado<{ aberto: boolean }>>;
  estadoDoClickUp(): Promise<Resultado<EstadoDoClickUp>>;
  guardarToken(e: { token: string }): Promise<Resultado<{ resultado: ResultadoDoToken; conta: string | null; esperaS: number | null }>>;
  removerToken(): Promise<Resultado<{ removido: boolean }>>;
  aoMudar(ouvinte: (m: MudancaDoContexto) => void): () => void;
  aoMudarClickUp(ouvinte: (estado: EstadoDoClickUp) => void): () => void;
}

export type AbaDoPainel = 'task' | 'pr';

/** O que a tela lembra do painel de um projeto (some quando o projeto sai da barra). */
export interface MemoriaDoPainel {
  /** A última aba usada no projeto (R-16.13). */
  aba: AbaDoPainel;
  /** As seções recolhidas, pelo nome interno de cada uma (R-16.12: o estado é lembrado). */
  recolhidas: ReadonlySet<string>;
  /** Quantos itens de cada lista estão à mostra (lotes de 30, R-16.12). */
  visiveis: Readonly<Record<string, number>>;
  /** A rolagem do corpo de cada aba, para a atualização automática e a troca de aba não a perderem. */
  rolagem: Readonly<Record<AbaDoPainel, number>>;
}

const MEMORIA_PADRAO: MemoriaDoPainel = { aba: 'task', recolhidas: new Set(), visiveis: {}, rolagem: { task: 0, pr: 0 } };
const SEM_CLICKUP: EstadoDoClickUp = { temToken: false, conta: null, recusado: false };

export interface EstadoDoContextoNaInterface {
  /** O contexto do projeto, ou `null` antes de o principal ler o git. A mesma referência enquanto não muda. */
  retrato(projetoId: string): ContextoDoProjeto | null;
  clickup(): EstadoDoClickUp;
  memoria(projetoId: string): MemoriaDoPainel;
  /** O diálogo do token está aberto (um só, da janela). */
  dialogoDoToken(): boolean;
  assinar(ouvinte: () => void): () => void;
  /** Pede ao principal o contexto do projeto, uma vez por projeto; depois valem os eventos. */
  pedir(projetoId: string): void;
  /** Pede o estado do token (as configurações do Mimic podem abrir sem projeto nenhum). */
  pedirClickUp(): void;
  esquecer(projetoId: string): void;
  mudarAba(projetoId: string, aba: AbaDoPainel): void;
  alternarSecao(projetoId: string, secao: string): void;
  mostrarMais(projetoId: string, lista: string): void;
  guardarRolagem(projetoId: string, aba: AbaDoPainel, topo: number): void;
  abrirDialogoDoToken(): void;
  fecharDialogoDoToken(): void;
  porta: PortaDoContexto;
}

export function criarEstadoDoContexto(porta: PortaDoContexto): EstadoDoContextoNaInterface {
  const contextos = new Map<string, ContextoDoProjeto>();
  const memorias = new Map<string, MemoriaDoPainel>();
  /** Sobe a cada evento do projeto: a resposta de um pedido feito antes de um evento não o sobrescreve. */
  const versoes = new Map<string, number>();
  const pedidos = new Set<string>();
  const ouvintes = new Set<() => void>();
  let clickup = SEM_CLICKUP;
  let clickupPorEvento = false;
  let clickupPedido = false;
  let dialogo = false;

  const avisar = (): void => {
    for (const ouvinte of [...ouvintes]) ouvinte();
  };

  const guardar = (projetoId: string, contexto: ContextoDoProjeto | null): void => {
    if (contexto === null) {
      if (!contextos.delete(projetoId)) return;
    } else contextos.set(projetoId, contexto);
    avisar();
  };

  const lembrar = (projetoId: string, troca: (atual: MemoriaDoPainel) => MemoriaDoPainel): void => {
    memorias.set(projetoId, troca(memorias.get(projetoId) ?? MEMORIA_PADRAO));
    avisar();
  };

  porta.aoMudar(({ projetoId, contexto }) => {
    versoes.set(projetoId, (versoes.get(projetoId) ?? 0) + 1);
    guardar(projetoId, contexto);
  });
  porta.aoMudarClickUp((estado) => {
    clickupPorEvento = true;
    clickup = estado;
    avisar();
  });

  /** Pede ao principal o estado do token, uma vez por página; depois vale o evento `clickup.mudou`. */
  const pedirClickUp = (): void => {
    if (clickupPedido) return;
    clickupPedido = true;
    void porta.estadoDoClickUp().then(
      (resposta) => {
        if (!resposta.ok) {
          clickupPedido = false;
          return;
        }
        if (clickupPorEvento) return;
        clickup = resposta.valor;
        avisar();
      },
      () => {
        clickupPedido = false;
      },
    );
  };

  return {
    porta,
    retrato: (projetoId) => contextos.get(projetoId) ?? null,
    clickup: () => clickup,
    memoria: (projetoId) => memorias.get(projetoId) ?? MEMORIA_PADRAO,
    dialogoDoToken: () => dialogo,

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    pedirClickUp,

    pedir(projetoId) {
      pedirClickUp();
      if (pedidos.has(projetoId)) return;
      pedidos.add(projetoId);
      const versao = versoes.get(projetoId) ?? 0;
      void porta.estado({ projetoId }).then(
        (resposta) => {
          if (!pedidos.has(projetoId) || (versoes.get(projetoId) ?? 0) !== versao) return;
          if (!resposta.ok) {
            pedidos.delete(projetoId);
            return;
          }
          guardar(projetoId, resposta.valor.contexto);
        },
        () => {
          pedidos.delete(projetoId);
        },
      );
    },

    esquecer(projetoId) {
      pedidos.delete(projetoId);
      versoes.delete(projetoId);
      memorias.delete(projetoId);
      guardar(projetoId, null);
    },

    mudarAba(projetoId, aba) {
      if ((memorias.get(projetoId) ?? MEMORIA_PADRAO).aba !== aba) lembrar(projetoId, (m) => ({ ...m, aba }));
    },

    alternarSecao(projetoId, secao) {
      lembrar(projetoId, (m) => {
        const recolhidas = new Set(m.recolhidas);
        if (!recolhidas.delete(secao)) recolhidas.add(secao);
        return { ...m, recolhidas };
      });
    },

    mostrarMais(projetoId, lista) {
      lembrar(projetoId, (m) => ({ ...m, visiveis: { ...m.visiveis, [lista]: (m.visiveis[lista] ?? LOTE_DO_PAINEL) + LOTE_DO_PAINEL } }));
    },

    guardarRolagem(projetoId, aba, topo) {
      // Sem avisar: a rolagem não redesenha nada, só é lida quando o corpo volta a ser montado.
      const atual = memorias.get(projetoId) ?? MEMORIA_PADRAO;
      memorias.set(projetoId, { ...atual, rolagem: { ...atual.rolagem, [aba]: topo } });
    },

    abrirDialogoDoToken() {
      if (dialogo) return;
      dialogo = true;
      avisar();
    },
    fecharDialogoDoToken() {
      if (!dialogo) return;
      dialogo = false;
      avisar();
    },
  };
}
