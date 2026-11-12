// O que cada ícone da barra de projetos mostra e diz, e o foco que anda pelas setas (plano 03, tarefa 11). Puro: sem DOM,
// para ser testado sem janela. A cor sai como a chave da paleta (`data-cor`, D-071): o hexadecimal fica em tokens.css.
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import { iniciais } from '../../compartilhado/projetos/regras';
import type { EstadoDoProjeto, ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { PASTA_INDISPONIVEL_NA_BARRA, rotuloDoProjeto, VERIFICANDO } from '../../compartilhado/textos';

/** R-06.8: Ctrl+1 a Ctrl+9; do décimo projeto em diante não há atalho. */
export const MAXIMO_DE_ATALHOS = 9;

export interface AtalhoDoProjeto {
  /** Como aparece na dica (`Ctrl+2`). */
  texto: string;
  /** Para `aria-keyshortcuts` (`Control+2`). */
  aria: string;
  /** `KeyboardEvent.code` da tecla (`Digit2`, a posição física, D-121). */
  codigo: string;
}

export interface IconeDescrito {
  id: string;
  iniciais: string;
  cor: CorDeProjeto;
  estado: EstadoDoProjeto;
  ativo: boolean;
  /** Nome acessível: "<nome> (<caminho>)". */
  rotulo: string;
  /** Linhas da dica: nome, caminho e, fora do disponível, o estado em texto (R-06.2: nunca só pelo traço ou pela cor). */
  dica: string[];
  /**
   * Descrição para o leitor de tela: o estado em texto e o atalho, separados por vírgula (vazia sem os dois). Nome e caminho
   * ficam fora, porque já são o nome acessível (a dica visível continua com tudo).
   */
  descricao: string;
  atalho: AtalhoDoProjeto | null;
}

/** O atalho da posição (0 = primeiro), ou `null` fora de 0 a 8. */
export function atalhoDaPosicao(posicao: number): AtalhoDoProjeto | null {
  if (!Number.isInteger(posicao) || posicao < 0 || posicao >= MAXIMO_DE_ATALHOS) return null;
  const n = posicao + 1;
  return { texto: `Ctrl+${n}`, aria: `Control+${n}`, codigo: `Digit${n}` };
}

const TEXTO_DO_ESTADO: Record<EstadoDoProjeto, string | null> = {
  disponivel: null,
  indisponivel: PASTA_INDISPONIVEL_NA_BARRA,
  verificando: VERIFICANDO,
};

export function descreverIcone(projeto: ProjetoNaBarra, posicao: number, ativoId: string | null): IconeDescrito {
  const estado = TEXTO_DO_ESTADO[projeto.estado];
  const atalho = atalhoDaPosicao(posicao);
  return {
    id: projeto.id,
    iniciais: iniciais(projeto.nome),
    cor: projeto.cor,
    estado: projeto.estado,
    ativo: projeto.id === ativoId,
    rotulo: rotuloDoProjeto(projeto.nome, projeto.caminho),
    dica: estado === null ? [projeto.nome, projeto.caminho] : [projeto.nome, projeto.caminho, estado],
    descricao: [estado, atalho?.texto].filter((parte): parte is string => Boolean(parte)).join(', '),
    atalho,
  };
}

/**
 * Para onde a tecla leva o foco dentro da barra (setas e Home/End; as setas dão a volta), ou `null` se a tecla não é de
 * movimento ou a barra está vazia.
 */
export function indiceDaTecla(tecla: string, atual: number, total: number): number | null {
  if (total <= 0) return null;
  switch (tecla) {
    case 'ArrowDown':
    case 'ArrowRight':
      return (atual + 1) % total;
    case 'ArrowUp':
    case 'ArrowLeft':
      return (atual - 1 + total) % total;
    case 'Home':
      return 0;
    case 'End':
      return total - 1;
    default:
      return null;
  }
}

/**
 * O único ícone na tabulação (os outros têm `tabindex=-1`): o último focado, se continua na barra; senão o ativo; senão o
 * primeiro. Barra vazia: -1.
 */
export function indiceTabulavel(ids: readonly string[], ativoId: string | null, focadoId: string | null): number {
  if (ids.length === 0) return -1;
  const focado = focadoId === null ? -1 : ids.indexOf(focadoId);
  if (focado >= 0) return focado;
  const ativo = ativoId === null ? -1 : ids.indexOf(ativoId);
  return ativo >= 0 ? ativo : 0;
}
