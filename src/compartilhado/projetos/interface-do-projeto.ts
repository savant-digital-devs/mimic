import { z } from 'zod';

// Estado de interface de cada projeto, gravado em `projetos.json` (formato 2). Puro: sem Node, sem DOM; a interface e o principal
// usam o mesmo esquema. Cada campo inválido volta ao seu padrão e os demais ficam. Padrões do mockup aprovado.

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

const ARVORE_PADRAO = INTERFACE_PADRAO.arvore;

const EsquemaArvore = z
  .looseObject({
    editor: z.boolean().catch(ARVORE_PADRAO.editor),
    terminal: z.boolean().catch(ARVORE_PADRAO.terminal),
    dividir: z.boolean().catch(ARVORE_PADRAO.dividir),
  })
  .catch(() => ({ ...ARVORE_PADRAO }));

/** Campo desconhecido é preservado em tempo de execução (como no resto de `projetos.json`); o tipo é só o conhecido. */
export const EsquemaInterfaceDoProjeto: z.ZodType<InterfaceDoProjeto> = z
  .looseObject({
    visao: z.enum(['editor', 'terminal', 'dividir']).catch(INTERFACE_PADRAO.visao),
    arvore: EsquemaArvore,
    divisoria: z.number().min(DIVISORIA_MINIMA).max(DIVISORIA_MAXIMA).nullable().catch(null),
  })
  .catch(() => ({ ...INTERFACE_PADRAO, arvore: { ...ARVORE_PADRAO } }));
