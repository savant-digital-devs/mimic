// De onde o sino lê (F-18, D-316): a visão pronta do principal (`notificacoes.estado` e o evento `notificacoes.mudou`) num
// armazém único da página, e o clique num aviso, que manda só o id e leva a pessoa ao destino que o principal devolveu.
import type { ApiMimic } from '../../compartilhado/canais';
import type { DestinoDoAviso, VisaoDasNotificacoes } from '../../compartilhado/notificacoes';
import { abrirConfiguracoes } from '../configuracoes/abrir-configuracoes';
import { estadoDoContexto } from '../contexto/fonte-do-contexto';
import { abrirPainel } from '../contexto/painel';
import type { Loja } from '../estado/loja';
import { pedirFoco } from '../foco/foco-pendente';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';

export const VISAO_VAZIA: VisaoDasNotificacoes = { naoLidos: 0, buscando: false, erros: [], linhasDeBase: [], grupos: [] };

/** O `data-foco` da linha "Atualização" das Configurações (o aviso de versão nova leva até ela). */
export const FOCO_DA_ATUALIZACAO = 'atualizacao';

export interface FonteDasNotificacoes {
  obter(): VisaoDasNotificacoes;
  assinar(ouvinte: () => void): () => void;
  marcarLido(avisoId: string): void;
  marcarTodos(): void;
  /** Marca como lido e diz para onde ir; `null` se o canal falhou. */
  abrir(avisoId: string): Promise<DestinoDoAviso | null>;
}

type Api = Pick<ApiMimic, 'notificacoes' | 'aoEvento'>;

export function criarFonteDasNotificacoes(api: Api): FonteDasNotificacoes {
  let visao = VISAO_VAZIA;
  let recebeuEvento = false;
  const ouvintes = new Set<() => void>();
  const mudar = (nova: VisaoDasNotificacoes): void => {
    visao = nova;
    for (const ouvinte of [...ouvintes]) ouvinte();
  };
  api.aoEvento.notificacoes.mudou((nova) => {
    recebeuEvento = true;
    mudar(nova);
  });
  void api.notificacoes
    .estado({})
    .then((r) => {
      // Um evento que chegou antes da resposta é mais novo que ela.
      if (r.ok && !recebeuEvento) mudar(r.valor);
    })
    .catch(() => undefined);
  return {
    obter: () => visao,
    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
    marcarLido(avisoId) {
      void api.notificacoes.marcarLido({ avisoId }).catch(() => undefined);
    },
    marcarTodos() {
      void api.notificacoes.marcarTodos({}).catch(() => undefined);
    },
    async abrir(avisoId) {
      try {
        const r = await api.notificacoes.abrir({ avisoId });
        return r.ok ? r.valor : null;
      } catch {
        return null;
      }
    },
  };
}

let unica: FonteDasNotificacoes | null = null;

/** O armazém do sino da página: um só, criado na primeira chamada. */
export function fonteDasNotificacoes(): FonteDasNotificacoes {
  unica ??= criarFonteDasNotificacoes(window.mimic);
  return unica;
}

/** Ativa o workspace e o projeto do destino (o principal já ativou o projeto; isto alinha a tela sem esperar o evento). */
async function irAoProjeto(loja: Loja, workspaceId: string, projetoId: string): Promise<void> {
  if (loja.obter().projetos.workspaceAtivoId !== workspaceId) await loja.ativarWorkspace(workspaceId);
  await loja.ativar(projetoId);
}

/**
 * Leva a pessoa ao destino do aviso: `terminal` ativa workspace, projeto, a visão Terminal e a aba (com o foco nela);
 * `pr-no-projeto` abre o painel de contexto na aba PR; `configuracoes` abre as Configurações na linha Atualização. Devolve
 * se a tela foi a algum lugar (o foco não volta ao sino).
 */
export async function irAoDestino(loja: Loja, destino: DestinoDoAviso): Promise<boolean> {
  switch (destino.tipo) {
    case 'terminal': {
      await irAoProjeto(loja, destino.workspaceId, destino.projetoId);
      const projeto = loja.obter().projetos.projetos.find((p) => p.id === destino.projetoId);
      if (projeto && projeto.interface.visao === 'editor') await loja.mudarInterface(projeto.id, { visao: 'terminal' });
      const terminais = estadoDosTerminais();
      terminais.ativar(destino.projetoId, destino.terminalId);
      terminais.pedirFoco(destino.terminalId);
      return true;
    }
    case 'pr-no-projeto':
      await irAoProjeto(loja, destino.workspaceId, destino.projetoId);
      estadoDoContexto().mudarAba(destino.projetoId, 'pr');
      abrirPainel(loja, destino.projetoId);
      return true;
    case 'configuracoes':
      abrirConfiguracoes(loja);
      if (loja.obter().projetos.ativoId !== null) pedirFoco({ regiao: 'editor', elemento: FOCO_DA_ATUALIZACAO });
      return true;
    case 'navegador':
      return destino.aberto;
    case 'terminal-fechado':
    case 'nao-encontrado':
      return false;
  }
}
