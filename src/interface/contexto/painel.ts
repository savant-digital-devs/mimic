// Abrir e fechar o painel de contexto (R-16.2, R-16.13): um só caminho para o chip, para Ctrl+Shift+K e para o botão de
// fechar. Aberto ou fechado é do projeto e é gravado (R-01.7); a tela muda na hora (D-108). Abrir leva o foco à aba ativa do
// painel e guarda de onde ele saiu; fechar o devolve à origem (ou, se ela já não existe, ao lado da área principal em uso).
// Abrir também pede ao principal a task e a PR que ainda faltam (R-16.5: a task é buscada quando o painel é aberto).
import type { ContextoDoProjeto } from '../../compartilhado/contexto/contrato';
import {
  CLICKUP_DEMOROU,
  GH_DEMOROU,
  limiteDePedidos,
  RESPOSTA_INESPERADA_DO_CLICKUP,
  RESPOSTA_INESPERADA_DO_GH,
  SEM_CONEXAO_COM_O_CLICKUP,
  SEM_CONEXAO_COM_O_GITHUB,
  taskNaoEncontrada,
  TOKEN_RECUSADO,
} from '../../compartilhado/textos';
import { segundosAte } from '../../compartilhado/contexto/tempo';
import type { Loja } from '../estado/loja';
import { focarElemento } from '../foco/focar';
import { pedirFoco } from '../foco/foco-pendente';
import { estadoDoContexto } from './fonte-do-contexto';

/** De onde o foco saiu quando o painel abriu, por projeto. */
const origens = new Map<string, HTMLElement>();

export function abrirPainel(loja: Loja, projetoId: string): void {
  const projeto = loja.obter().projetos.projetos.find((p) => p.id === projetoId);
  if (!projeto || projeto.estado !== 'disponivel') return;
  if (!projeto.interface.painelAberto) {
    const comFoco = document.activeElement;
    if (comFoco instanceof HTMLElement && comFoco !== document.body) origens.set(projetoId, comFoco);
    void loja.mudarInterface(projetoId, { painelAberto: true });
    void estadoDoContexto().porta.atualizar({ projetoId, forcar: false }).catch(() => undefined);
  }
  pedirFoco({ regiao: 'painel-de-contexto', elemento: 'aba-do-painel' });
}

export function fecharPainel(loja: Loja, projetoId: string): void {
  const projeto = loja.obter().projetos.projetos.find((p) => p.id === projetoId);
  if (!projeto?.interface.painelAberto) return;
  // Só devolve o foco se ele estava no painel: fechar pelo chip com o foco no editor não o tira de lá.
  const focoNoPainel = document.activeElement?.closest('[data-regiao="painel-de-contexto"]') != null || document.activeElement?.closest('[data-parte="chip"]') != null;
  const origem = origens.get(projetoId);
  origens.delete(projetoId);
  void loja.mudarInterface(projetoId, { painelAberto: false });
  if (!focoNoPainel) return;
  if (origem?.isConnected && origem.closest('[inert], [hidden]') === null) {
    focarElemento(origem);
    if (document.activeElement === origem) return;
  }
  const memoria = loja.obter().memoriaDeFoco.get(projetoId);
  const lado = projeto.interface.visao === 'dividir' ? (memoria?.lado ?? 'editor') : projeto.interface.visao;
  pedirFoco({ regiao: lado, elemento: memoria?.porRegiao[lado] ?? null });
}

export function alternarPainel(loja: Loja, projetoId: string): void {
  const projeto = loja.obter().projetos.projetos.find((p) => p.id === projetoId);
  if (!projeto) return;
  if (projeto.interface.painelAberto) fecharPainel(loja, projetoId);
  else abrirPainel(loja, projetoId);
}

/** O projeto saiu da barra: a origem lembrada dele não vale mais. */
export function esquecerPainel(projetoId: string): void {
  origens.delete(projetoId);
}

/** O motivo da falha da task, com os textos de R-16.9. */
export function motivoDaTask(task: ContextoDoProjeto['task'], agora: number): string | null {
  switch (task.erro) {
    case null:
      return null;
    case 'sem-conexao':
      return SEM_CONEXAO_COM_O_CLICKUP;
    case 'token-recusado':
      return TOKEN_RECUSADO;
    case 'nao-encontrada':
      return taskNaoEncontrada(task.id ?? '');
    case 'limite':
      return limiteDePedidos(segundosAte(task.esperarAte ?? agora, agora));
    case 'demorou':
      return CLICKUP_DEMOROU;
    case 'inesperada':
      return RESPOSTA_INESPERADA_DO_CLICKUP;
  }
}

/** O motivo da falha da PR (textos da D-213). */
export function motivoDaPr(pr: ContextoDoProjeto['pr']): string | null {
  switch (pr.erro) {
    case null:
      return null;
    case 'sem-conexao':
      return SEM_CONEXAO_COM_O_GITHUB;
    case 'demorou':
      return GH_DEMOROU;
    case 'inesperada':
      return RESPOSTA_INESPERADA_DO_GH;
  }
}
