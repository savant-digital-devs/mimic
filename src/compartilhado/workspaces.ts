import { TIPOS_DE_ICONE } from './icones/tipos-de-arquivo';
import type { CorDeProjeto } from './projetos/cores';
import type { TemaDoProjeto } from './projetos/interface-do-projeto';
import { NOME_DO_WORKSPACE_GERAL } from './textos';

// Workspaces (F-17, R-17.20): grupos de projetos com ícone, cor, tema e perfil do git, gravados em `projetos.json` no formato 5.
// Puro: sem Node, sem DOM e sem zod (a interface importa daqui, D-139). O esquema que lê o arquivo fica em
// `principal/dados/esquemas.ts`.

/**
 * Ícones de workspace: os da biblioteca já embutida (os SVGs de `interface/icones/svg`, D-122), pelo nome do tipo. Lista
 * fechada: o nome gravado só escolhe um item dela e nunca entra num endereço; desconhecido vira `pasta` na leitura (R-17.20).
 */
export const ICONES_DE_WORKSPACE = TIPOS_DE_ICONE;
export type IconeDeWorkspace = (typeof ICONES_DE_WORKSPACE)[number];
export const ICONE_PADRAO_DO_WORKSPACE: IconeDeWorkspace = 'pasta';

/** R-17.19: o workspace que a migração cria (e que a carga cria quando um projeto aberto fica sem workspace, R-17.20). */
export const ID_DO_WORKSPACE_GERAL = 'geral';
/** O "Geral" da migração ou da carga (`geral`, ou `geral-<n>` quando o id já estava em uso): os projetos dele são "Mover de Geral" (R-17.9). */
export const ehWorkspaceGeral = (id: string): boolean => id === ID_DO_WORKSPACE_GERAL || /^geral-\d+$/u.test(id);
export { NOME_DO_WORKSPACE_GERAL };

/** R-17.15: quantos workspaces fechados ficam guardados pela pasta-raiz (sai o mais antigo). */
export const MAXIMO_DE_WORKSPACES_GUARDADOS = 50;

/** Um workspace de `projetos.json` (formato 5). `id` é imutável; `perfil` é só o nome do perfil do `perfis.conf` (R-17.14). */
export interface Workspace {
  id: string;
  nome: string;
  icone: IconeDeWorkspace;
  cor: CorDeProjeto;
  tema: TemaDoProjeto;
  perfil: string | null;
  aberto: boolean;
  /** A pasta escolhida em "Abrir pasta…" (R-17.15); `null` no workspace criado vazio e no "Geral" da migração. */
  pastaRaiz: string | null;
  /** O último projeto ativo neste workspace (R-17.5); `null` quando nenhum, ou quando o gravado não é dele (R-17.20). */
  ultimoProjetoAtivoId: string | null;
}
