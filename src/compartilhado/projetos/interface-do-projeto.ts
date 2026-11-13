// Estado de interface de cada projeto, gravado em `projetos.json` (formato 2). Puro: sem Node, sem DOM e sem zod, porque a
// interface importa daqui (D-139: o zod sonda `new Function` e a política de conteúdo proíbe eval). O esquema que lê o
// arquivo, com cada campo inválido voltando ao seu padrão, fica em `principal/dados/esquemas.ts`. Padrões do mockup aprovado.

export type Visao = 'editor' | 'terminal' | 'dividir';

export interface InterfaceDoProjeto {
  visao: Visao;
  /** Árvore visível por visão. */
  arvore: { editor: boolean; terminal: boolean; dividir: boolean };
  /**
   * Fração da área principal ocupada pelo editor em Dividir, de 0,05 a 0,95; `null` = ainda não arrastada (metade).
   * Os limites de 320 px de cada lado são aplicados na tela, não na gravação (M-5).
   */
  divisoria: number | null;
}

export const DIVISORIA_MINIMA = 0.05;
export const DIVISORIA_MAXIMA = 0.95;

export const INTERFACE_PADRAO: InterfaceDoProjeto = Object.freeze({
  visao: 'editor',
  arvore: Object.freeze({ editor: true, terminal: false, dividir: false }),
  divisoria: null,
}) as InterfaceDoProjeto;
