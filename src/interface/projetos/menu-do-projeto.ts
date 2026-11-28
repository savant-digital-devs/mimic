// O que o menu do projeto oferece (R-07.2), as teclas que o abrem e as setas do grupo de cores das configurações (plano 03,
// tarefa 13). Puro: sem DOM, para ser testado sem janela.
import { CORES_DE_PROJETO, type CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { CONFIGURACOES_DO_PROJETO, FECHAR_PROJETO, MOSTRAR_NO_EXPLORER, MOVER_PARA, REMOVER_DA_LISTA } from '../../compartilhado/textos';

export type AcaoDoMenu = 'configuracoes' | 'explorer' | 'mover' | 'fechar' | 'remover';

/** Um workspace para onde o projeto pode ir ("Mover para…", R-17.10). */
export interface DestinoDoProjeto {
  id: string;
  nome: string;
}

export interface ItemDoMenu {
  acao: AcaoDoMenu;
  rotulo: string;
  /** Só em "Mover para…": os outros workspaces abertos, na ordem da coluna (o submenu). */
  destinos?: readonly DestinoDoProjeto[];
}

/**
 * R-07.2: "Configurações do projeto", "Mostrar no Explorer", "Mover para…" (F-17) e "Fechar projeto"; no indisponível, só "Remover da lista" (até a
 * fatia 08 remove direto: o projeto ainda não tem aba nem terminal próprios). O "verificando" tem o menu do disponível: a
 * spec só troca o menu do indisponível, e o Explorer de um projeto ainda verificando dá a mensagem de pasta indisponível (D-125).
 */
export function itensDoMenu(projeto: Pick<ProjetoNaBarra, 'estado'>, outrosWorkspaces: readonly DestinoDoProjeto[] = []): ItemDoMenu[] {
  if (projeto.estado === 'indisponivel') return [{ acao: 'remover', rotulo: REMOVER_DA_LISTA }];
  return [
    { acao: 'configuracoes', rotulo: CONFIGURACOES_DO_PROJETO },
    { acao: 'explorer', rotulo: MOSTRAR_NO_EXPLORER },
    // F-17 (R-07.2 alterada, R-17.10): o submenu com os outros workspaces; sem nenhum outro, não há para onde mover.
    ...(outrosWorkspaces.length > 0 ? [{ acao: 'mover' as const, rotulo: MOVER_PARA, destinos: outrosWorkspaces }] : []),
    { acao: 'fechar', rotulo: FECHAR_PROJETO },
  ];
}

interface Tecla {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

/** R-07.2: a tecla de menu ou Shift+F10 (sem Ctrl, Alt nem Meta) abrem o menu do projeto com o foco no ícone. */
export function abreOMenu(tecla: Tecla): boolean {
  if (tecla.ctrlKey || tecla.altKey || tecla.metaKey) return false;
  if (tecla.key === 'ContextMenu') return true;
  return tecla.key === 'F10' && tecla.shiftKey;
}

/**
 * As setas do grupo de 8 cores (`role="radiogroup"`): direita e baixo avançam, esquerda e cima voltam, dando a volta; Home e
 * End vão às pontas. Como num grupo de opções, andar escolhe (a cor vale na hora, R-07.3). Outras teclas: `null`.
 */
export function proximaCorPelaTecla(tecla: string, atual: CorDeProjeto): CorDeProjeto | null {
  const total = CORES_DE_PROJETO.length;
  const indice = CORES_DE_PROJETO.indexOf(atual);
  switch (tecla) {
    case 'ArrowRight':
    case 'ArrowDown':
      return CORES_DE_PROJETO[(indice + 1) % total]!;
    case 'ArrowLeft':
    case 'ArrowUp':
      return CORES_DE_PROJETO[(indice - 1 + total) % total]!;
    case 'Home':
      return CORES_DE_PROJETO[0];
    case 'End':
      return CORES_DE_PROJETO[total - 1]!;
    default:
      return null;
  }
}
