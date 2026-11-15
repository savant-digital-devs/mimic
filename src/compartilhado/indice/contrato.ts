// Contrato puro de "abrir arquivo pelo nome" (F-12; fatia 09): só tipos e constantes, sem Node, sem DOM e sem zod, porque a
// interface importa daqui (D-139). Os esquemas dos canais ficam em `compartilhado/canais-indice.ts`.
//
// A interface nunca manda nem recebe caminho absoluto (D-050): pede por `projetoId` + `pastaId` e o texto digitado, e recebe
// caminhos relativos à pasta do projeto, com `\`.
import { escondidoNaArvore } from '../arvore/escondidos';

/** R-12.2: a lista para aqui, e o campo mostra "Lista limitada aos primeiros 50.000 arquivos". */
export const LIMITE_DO_INDICE = 50_000;
/** R-12.1: os melhores 50. */
export const LIMITE_DE_RESULTADOS = 50;
/** Maior texto de busca aceito, em caracteres (um caminho relativo cabe com folga). */
export const LIMITE_DA_CONSULTA = 256;

/** `indexando`: a primeira montagem da lista ainda não terminou (R-12.2: ela é assíncrona). */
export type EstadoDoIndice = 'indexando' | 'pronto';

export interface ResultadoDaBusca {
  estado: EstadoDoIndice;
  /** Os melhores, do melhor para o pior, relativos à pasta do projeto. Vazio com o campo vazio (R-12.3 é da interface). */
  resultados: string[];
  /** Quantos arquivos casam com o texto, antes do corte em `LIMITE_DE_RESULTADOS`. */
  total: number;
  /** A lista parou em `LIMITE_DO_INDICE` arquivos (R-12.2). */
  limitado: boolean;
}

/** A lista de um projeto mudou (a primeira montagem terminou, ou o disco mudou): quem está com o campo aberto pede de novo. */
export interface MudancaDoIndice {
  projetoId: string;
  pastaId: string;
  estado: EstadoDoIndice;
}

/**
 * R-12.2: a lista ignora `.git` e `node_modules` em qualquer nível (o Windows não diferencia maiúsculas), além do que a árvore
 * já esconde (o temporário de gravação do Mimic, D-154).
 */
export function ignoradoNoIndice(nome: string): boolean {
  return nome.toLowerCase() === 'node_modules' || escondidoNaArvore(nome);
}

/** Verdadeiro se algum trecho do relativo é ignorado (o índice usa sobre o caminho dos eventos de disco). */
export function caminhoIgnoradoNoIndice(relativo: string): boolean {
  return relativo.split(/[\\/]/).some(ignoradoNoIndice);
}
