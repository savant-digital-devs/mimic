// Regiões da janela (R-06.15, R-06.9): a ordem do F6 e o contexto dos atalhos. Cada região marca a raiz com
// `data-regiao`; a região atual é a do elemento com foco.

export const REGIOES = ['barra-de-titulo', 'barra-de-projetos', 'arvore', 'editor', 'terminal', 'barra-de-status'] as const;

export type Regiao = (typeof REGIOES)[number];

export function ehRegiao(valor: unknown): valor is Regiao {
  return typeof valor === 'string' && (REGIOES as readonly string[]).includes(valor);
}

/** A região do elemento (o ancestral mais próximo com `data-regiao`), ou `null` fora de qualquer região. */
export function regiaoDoElemento(elemento: Element | null): Regiao | null {
  const valor = elemento?.closest('[data-regiao]')?.getAttribute('data-regiao');
  return ehRegiao(valor) ? valor : null;
}
