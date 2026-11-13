// Com que a pessoa mexeu por último: teclado ou ponteiro (R-06.3, R-06.16, D-140). O Chromium só mostra o anel
// (`:focus-visible`) no foco posto por código quando a última tecla não tinha Ctrl, Alt ou Meta; depois de um clique, o
// foco que Ctrl+Shift+E leva à árvore ficaria sem anel. Quem move o foco de região (focar.ts) pede o anel quando a última
// entrada foi o teclado; depois de um clique, deixa a regra do navegador.

export type Modalidade = 'teclado' | 'ponteiro';

export interface AcompanhamentoDeModalidade {
  /** Conta um evento de entrada pelo tipo (`keydown`, `pointerdown`, `mousedown`); outros tipos não mudam nada. */
  registrar(tipo: string): void;
  atual(): Modalidade | null;
}

export function criarModalidade(): AcompanhamentoDeModalidade {
  let ultima: Modalidade | null = null;
  return {
    registrar(tipo) {
      if (tipo === 'keydown') ultima = 'teclado';
      else if (tipo === 'pointerdown' || tipo === 'mousedown') ultima = 'ponteiro';
    },
    atual: () => ultima,
  };
}

/** As opções de `focus()`: com o teclado, o anel aparece; senão, o navegador decide. */
export function opcoesDeFoco(modalidade: Modalidade | null): FocusOptions | undefined {
  return modalidade === 'teclado' ? { focusVisible: true } : undefined;
}

/** A modalidade da janela; `acompanharModalidade` liga a escuta (a casca, uma vez). */
export const modalidadeDaJanela = criarModalidade();

/** Escuta teclado e ponteiro na captura (antes de qualquer componente parar o evento); devolve o desfazer. */
export function acompanharModalidade(alvo: Window): () => void {
  const aoEntrar = (evento: Event) => modalidadeDaJanela.registrar(evento.type);
  const tipos = ['keydown', 'pointerdown', 'mousedown'] as const;
  for (const tipo of tipos) alvo.addEventListener(tipo, aoEntrar, true);
  return () => {
    for (const tipo of tipos) alvo.removeEventListener(tipo, aoEntrar, true);
  };
}
