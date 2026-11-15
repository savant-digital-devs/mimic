import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import './tooltip.css';

/** Folga entre a dica e a aba, e entre ela e as bordas da janela (px). */
const MARGEM_DA_DICA = 8;

interface Propriedades {
  /** A aba sob o mouse ou com o foco: a dica abre logo abaixo dela. */
  alvo: HTMLElement;
  /** O atalho de fechar a aba (R-06.6: a dica mostra o atalho da ação). */
  atalho: string;
  /** Esc fecha a dica. */
  aoFechar(): void;
  /** O texto está em fonte de código (o caminho do arquivo); senão, na da interface (o nome do terminal). */
  codigo?: boolean;
  /** O texto completo da aba, sempre como texto. */
  children: ReactNode;
}

/**
 * A dica de uma aba (do editor: o caminho, R-03.11; do terminal: o nome completo, que a aba corta, R-05.9), com o mouse e
 * com o foco (R-06.12), e o atalho de fechar (R-06.6). Uma só por barra de abas e de posição fixa na janela, porque a
 * lista de abas rola na horizontal e cortaria uma dica presa à aba; a posição vai pelo CSSOM (a política de conteúdo não
 * aceita estilo em linha). Só visual: o leitor de tela já tem o nome completo no nome da aba.
 */
export function DicaDeAba({ alvo, atalho, aoFechar, codigo = false, children }: Propriedades) {
  const elemento = useRef<HTMLSpanElement>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') fechar.current();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, []);

  useLayoutEffect(() => {
    const caixa = elemento.current;
    if (!caixa) return;
    const ret = alvo.getBoundingClientRect();
    const x = Math.max(MARGEM_DA_DICA, Math.min(ret.left, window.innerWidth - caixa.offsetWidth - MARGEM_DA_DICA));
    caixa.style.setProperty('--dica-x', `${x}px`);
    caixa.style.setProperty('--dica-y', `${ret.bottom + MARGEM_DA_DICA / 2}px`);
  }, [alvo]);

  return (
    <span ref={elemento} className={codigo ? 'tooltip dica-de-aba dica-de-aba--codigo' : 'tooltip dica-de-aba'} aria-hidden="true">
      {children}
      <kbd className="atalho">{atalho}</kbd>
    </span>
  );
}
