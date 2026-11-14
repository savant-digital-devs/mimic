// Contrato puro da árvore de arquivos completa (fatia 03): só tipos e constantes, sem Node, sem DOM e sem zod, porque a
// interface importa daqui (D-139). Os esquemas dos canais ficam em `compartilhado/canais-arvore.ts`.
//
// Caminho relativo da árvore: sempre com `\`, sem barra no começo nem no fim; a raiz é `''`.

export type TipoDeItem = 'arquivo' | 'pasta' | 'outro';

/**
 * Marca de link de cada item (D-147): `nao` não é link; `dentro` e `fora` dizem onde o alvo está em relação ao projeto;
 * `quebrado` é link sem alvo; `nao-conferido` ficou além do teto ou do prazo e é conferido quando a pessoa abre o item.
 */
export type LinkDoItem = 'nao' | 'dentro' | 'fora' | 'quebrado' | 'nao-conferido';

/**
 * Listagem de uma pasta em listas paralelas (D-146): as três do mesmo tamanho, na ordem da árvore. `total` conta tudo o
 * que seria mostrado, antes do corte em `LIMITE_DA_PASTA` (D-141 (2)).
 */
export interface ListagemDaPasta {
  total: number;
  nomes: string[];
  tipos: TipoDeItem[];
  links: LinkDoItem[];
}

/** Teto de itens por pasta (D-146, emenda 2 da auditoria); acima disso a interface mostra "e mais <n> itens". */
export const LIMITE_DA_PASTA = 50_000;

/** Teto de links resolvidos por listagem (D-147); do seguinte em diante vão como `nao-conferido`. */
export const LIMITE_DE_LINKS_RESOLVIDOS = 256;

export type EstadoDaObservacao = 'iniciando' | 'ativa' | 'consulta' | 'falhou' | 'parada';

export type MudancaNaArvore = { tipo: 'pastas'; pastas: string[] } | { tipo: 'todas' } | { tipo: 'observacao'; estado: EstadoDaObservacao };

export interface MudancaDoProjeto {
  projetoId: string;
  pastaId: string;
  mudanca: MudancaNaArvore;
}

/** Até quantas pastas sujas uma emissão de `arvore.mudou` leva; acima disso vai `{ tipo: 'todas' }` (D-144). */
export const LIMITE_DE_PASTAS_POR_MUDANCA = 256;

/** Pasta em rede: intervalo da reconsulta das pastas abertas e quantas por rodada (D-145). */
export const INTERVALO_DA_CONSULTA_MS = 5_000;
export const LIMITE_DE_PASTAS_POR_CONSULTA = 32;

export type FormaDoCaminho = 'absoluto' | 'relativo';
