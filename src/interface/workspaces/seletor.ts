// O que cada opção do seletor de projetos mostra e diz (F-17, R-17.4, R-17.17), o filtro acima de 8 projetos, a busca pela
// digitação e as setas da lista. Puro: sem DOM, para ser testado sem janela. A cor sai como a chave da paleta (`data-cor`).
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { EstadoDoProjeto, ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { ABA_EM_ALERTA_NO_PROJETO, PASTA_INDISPONIVEL_NA_BARRA, rotuloDaOpcaoDeProjeto, TERMINAL_EM_EXECUCAO, VERIFICANDO } from '../../compartilhado/textos';

/** R-17.4: com mais de 8 projetos no workspace, a lista ganha um campo de filtro no topo. */
export const MAXIMO_SEM_FILTRO = 8;

export interface OpcaoDescrita {
  id: string;
  nome: string;
  cor: CorDeProjeto;
  estado: EstadoDoProjeto;
  /** O projeto ativo (`aria-selected`). */
  ativo: boolean;
  /** R-01.9: terminal em execução num projeto que não é o ativo (o triângulo). */
  emExecucao: boolean;
  /** R-03.7: aba com falha ao salvar ou alterada no disco (a exclamação). */
  alerta: boolean;
  /** Os indicadores em texto, na ordem de R-17.17. */
  estados: string[];
  /** O nome falado: "<nome>, <indicadores>". */
  rotulo: string;
}

const TEXTO_DO_ESTADO: Record<EstadoDoProjeto, string | null> = {
  disponivel: null,
  verificando: VERIFICANDO,
  indisponivel: PASTA_INDISPONIVEL_NA_BARRA,
};

/**
 * As opções do workspace ativo, na ordem dele (`projetoIds`). `comTerminalEmExecucao` e `comAbaEmAlerta` são o estado que só a
 * interface conhece (D-047, R-03.7); o terminal em execução não conta no projeto ativo (R-01.9). Id sem projeto publicado: fora.
 */
export function descreverOpcoes(
  projetoIds: readonly string[],
  projetos: readonly ProjetoNaBarra[],
  ativoId: string | null,
  comTerminalEmExecucao: (projetoId: string) => boolean,
  comAbaEmAlerta: (projetoId: string) => boolean,
): OpcaoDescrita[] {
  const porId = new Map(projetos.map((p) => [p.id, p]));
  const opcoes: OpcaoDescrita[] = [];
  for (const id of projetoIds) {
    const projeto = porId.get(id);
    if (!projeto) continue;
    const ativo = id === ativoId;
    const emExecucao = !ativo && comTerminalEmExecucao(id);
    const alerta = comAbaEmAlerta(id);
    const estados = [emExecucao ? TERMINAL_EM_EXECUCAO : null, TEXTO_DO_ESTADO[projeto.estado], alerta ? ABA_EM_ALERTA_NO_PROJETO : null].filter((parte): parte is string => parte !== null);
    opcoes.push({ id, nome: projeto.nome, cor: projeto.cor, estado: projeto.estado, ativo, emExecucao, alerta, estados, rotulo: rotuloDaOpcaoDeProjeto(projeto.nome, estados) });
  }
  return opcoes;
}

export const comFiltro = (total: number): boolean => total > MAXIMO_SEM_FILTRO;

/** Sem caixa e sem acento, para o filtro e a busca pela digitação. */
const normalizar = (texto: string): string =>
  texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-BR');

/** As opções cujo nome contém o texto (sem caixa e sem acento); texto vazio ou só de espaços: todas. */
export function filtrarOpcoes<T extends { nome: string }>(opcoes: readonly T[], filtro: string): T[] {
  const alvo = normalizar(filtro.trim());
  if (alvo === '') return [...opcoes];
  return opcoes.filter((o) => normalizar(o.nome).includes(alvo));
}

/**
 * A busca pela digitação (R-17.4): a primeira opção, a partir da atual e dando a volta, cujo nome começa pelo texto digitado.
 * Uma letra só, ou a mesma letra repetida, começa da seguinte, para andar entre as opções que começam por ela. Sem achado: `null`.
 */
export function indiceDaBusca(nomes: readonly string[], atual: number, busca: string): number | null {
  const total = nomes.length;
  if (total === 0 || busca === '') return null;
  const texto = normalizar(busca);
  const repetida = [...texto].every((c) => c === texto[0]);
  const prefixo = repetida ? texto[0]! : texto;
  const inicio = repetida ? atual + 1 : Math.max(atual, 0);
  for (let passo = 0; passo < total; passo++) {
    const indice = (((inicio + passo) % total) + total) % total;
    if (normalizar(nomes[indice]!).startsWith(prefixo)) return indice;
  }
  return null;
}

/** Setas da lista aberta, sem dar a volta; Home e End nas pontas. Sem opção, ou tecla sem movimento: `null`. */
export function indiceDaTeclaNaLista(tecla: string, atual: number, total: number): number | null {
  if (total <= 0) return null;
  switch (tecla) {
    case 'ArrowDown':
      return Math.min(total - 1, atual + 1);
    case 'ArrowUp':
      return atual < 0 ? total - 1 : Math.max(0, atual - 1);
    case 'Home':
      return 0;
    case 'End':
      return total - 1;
    default:
      return null;
  }
}
