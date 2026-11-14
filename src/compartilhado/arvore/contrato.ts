// Contrato puro da árvore completa (fatia 03): só tipos e constantes, sem zod (D-139). O principal e o preload validam pelos
// esquemas de `canais-arvore.ts`; a interface importa daqui só tipos e funções puras.
//
// Caminho relativo: sempre com `\`, sem barra no começo nem no fim; a raiz do projeto é `''`.

export type TipoDeItem = 'arquivo' | 'pasta' | 'outro';
export type LinkDoItem = 'nao' | 'dentro' | 'fora' | 'quebrado' | 'nao-conferido';

/** Listagem de uma pasta em listas paralelas, do mesmo tamanho, na ordem da árvore (D-146). `total` conta tudo o que seria mostrado. */
export interface ListagemDaPasta {
  total: number;
  nomes: string[];
  tipos: TipoDeItem[];
  links: LinkDoItem[];
}

/** Itens por pasta numa resposta (D-146, emenda 2 da auditoria); o resto só conta em `total`. */
export const LIMITE_DA_PASTA = 50_000;
/** Links resolvidos por listagem (D-147); os seguintes vão como `nao-conferido`. */
export const LIMITE_DE_LINKS_RESOLVIDOS = 256;

/** Estado da observação de disco de um projeto (D-144, D-145, D-153). */
export type EstadoDaObservacao = 'iniciando' | 'ativa' | 'consulta' | 'falhou' | 'parada';

export type MudancaNaArvore = { tipo: 'pastas'; pastas: string[] } | { tipo: 'todas' } | { tipo: 'observacao'; estado: EstadoDaObservacao };

export interface MudancaDoProjeto {
  projetoId: string;
  pastaId: string;
  mudanca: MudancaNaArvore;
}

/** Pastas por emissão de `arvore.mudou`; acima disso, `{ tipo: 'todas' }` (D-144). */
export const LIMITE_DE_PASTAS_POR_MUDANCA = 256;

/** Pasta em rede: intervalo da consulta e teto de pastas relidas por rodada (D-145). */
export const INTERVALO_DA_CONSULTA_MS = 5_000;
export const LIMITE_DE_PASTAS_POR_CONSULTA = 32;

export type FormaDoCaminho = 'absoluto' | 'relativo';
