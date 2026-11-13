// O lado do DOM do modelo de foco: achar o alvo de uma região, saber quais regiões podem receber o foco e mover o foco
// (as regras de para onde ficam em regioes.ts). Cada região marca a raiz com `data-regiao`; um elemento que vale lembrar
// marca a si com `data-foco` (a loja guarda esse nome, R-06.9); o alvo padrão de uma região marca `data-foco-inicial`.
import { REGIOES, type Regiao } from '../estado/regiao';
import { modalidadeDaJanela, opcoesDeFoco } from './modalidade';

const FOCAVEL = 'button, [href], input, select, textarea, [tabindex]';

function utilizavel(elemento: HTMLElement): boolean {
  if (elemento.closest('[inert], [hidden]')) return false;
  if (elemento.matches(':disabled')) return false;
  // Escondido por estilo (display: none) não tem caixa.
  return elemento.getClientRects().length > 0;
}

function focavel(elemento: HTMLElement): boolean {
  return elemento.matches(FOCAVEL) && elemento.tabIndex >= 0 && utilizavel(elemento);
}

/**
 * O primeiro elemento focável dentro de `raiz`, na ordem do documento. A própria raiz vale também com `tabindex="-1"` (o
 * item de foco móvel lembrado, que só sai da tabulação); os de dentro, só os que estão na tabulação.
 */
function primeiroFocavel(raiz: HTMLElement): HTMLElement | null {
  if (raiz.matches(FOCAVEL) && utilizavel(raiz)) return raiz;
  for (const candidato of raiz.querySelectorAll<HTMLElement>(FOCAVEL)) if (focavel(candidato)) return candidato;
  return null;
}

/** A raiz visível da região (a escondida ou `inert` não conta: R-06.13, a visão escondida nunca tem foco). */
export function raizDaRegiao(regiao: Regiao): HTMLElement | null {
  for (const raiz of document.querySelectorAll<HTMLElement>(`[data-regiao="${regiao}"]`)) if (utilizavel(raiz)) return raiz;
  return null;
}

/** Onde o foco entra na região: o elemento lembrado, senão o alvo padrão, senão o primeiro focável. */
export function alvoDaRegiao(regiao: Regiao, lembrado: string | null | undefined): HTMLElement | null {
  const raiz = raizDaRegiao(regiao);
  if (!raiz) return null;
  const marcados = [...raiz.querySelectorAll<HTMLElement>('[data-foco]')];
  const doLembrado = lembrado ? marcados.find((e) => e.dataset['foco'] === lembrado) : undefined;
  const inicial = raiz.querySelector<HTMLElement>('[data-foco-inicial]');
  for (const candidato of [doLembrado, inicial ?? undefined]) {
    if (!candidato || !utilizavel(candidato)) continue;
    const alvo = primeiroFocavel(candidato);
    if (alvo) return alvo;
  }
  return primeiroFocavel(raiz);
}

/** As regiões que hoje podem receber o foco, na ordem da janela. */
export function regioesFocaveis(): Regiao[] {
  return REGIOES.filter((regiao) => alvoDaRegiao(regiao, null) !== null);
}

/** Move o foco para a região; devolve se conseguiu. */
export function focarRegiao(regiao: Regiao, lembrado: string | null | undefined): boolean {
  const alvo = alvoDaRegiao(regiao, lembrado);
  if (!alvo) return false;
  focarElemento(alvo);
  return document.activeElement === alvo;
}

/** Foca o elemento; movido pelo teclado (F6, Ctrl+Shift+E…), com o anel mesmo depois de um clique (D-140). */
export function focarElemento(alvo: HTMLElement): void {
  alvo.focus(opcoesDeFoco(modalidadeDaJanela.atual()));
}
