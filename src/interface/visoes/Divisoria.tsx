import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { DIVISORIA_DE_DIVIDIR } from '../../compartilhado/textos';
import { fracaoDe, larguraDoEditor, LADO_MINIMO, LINHA_DA_DIVISORIA, posicaoDaDivisoria, type TeclaDaDivisoria } from './layout';

interface Propriedades {
  /** Fração gravada (ou a do arrasto em andamento); `null` = o meio. */
  fracao: number | null;
  /** Largura da área principal, em px. */
  largura: number;
  /** Durante o arrasto: a posição muda na tela, sem gravar. */
  aoArrastar(fracao: number): void;
  /** Ao soltar o arrasto, a cada tecla e no duplo clique (`null`, o meio): grava (D-108). */
  aoGravar(fracao: number | null): void;
}

const TECLAS: ReadonlySet<string> = new Set<TeclaDaDivisoria>(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

/**
 * Divisória de Dividir (R-06.5, CA-D.2): arrasto com o ponteiro, setas em passos de 16 px, Home e End nos limites de 320 px,
 * duplo clique divide ao meio. É um `separator` focável com o valor em px (a largura do editor). Linha `--linha` de 1 px e
 * alça `--alca` de 3 px no meio da área de arrasto (tokens.md, "divisória").
 */
export function Divisoria({ fracao, largura, aoArrastar, aoGravar }: Propriedades) {
  const [arrastando, setArrastando] = useState(false);
  const inicio = useRef<{ x: number; px: number; moveu: boolean } | null>(null);
  const ultima = useRef<number | null>(fracao);
  ultima.current = fracao;

  const px = larguraDoEditor(fracao, largura);

  const aoApertar = (evento: PointerEvent<HTMLDivElement>) => {
    if (evento.button !== 0) return;
    evento.currentTarget.setPointerCapture(evento.pointerId);
    inicio.current = { x: evento.clientX, px, moveu: false };
    setArrastando(true);
  };
  const aoMover = (evento: PointerEvent<HTMLDivElement>) => {
    if (!inicio.current || evento.clientX === inicio.current.x) return;
    inicio.current.moveu = true;
    aoArrastar(fracaoDe(inicio.current.px + evento.clientX - inicio.current.x, largura));
  };
  const aoSoltar = (evento: PointerEvent<HTMLDivElement>) => {
    if (!inicio.current) return;
    const { moveu } = inicio.current;
    inicio.current = null;
    setArrastando(false);
    if (evento.currentTarget.hasPointerCapture(evento.pointerId)) evento.currentTarget.releasePointerCapture(evento.pointerId);
    // Clique sem arrasto (inclusive os dois do duplo clique) não grava nada.
    if (moveu) aoGravar(ultima.current);
  };
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey || !TECLAS.has(evento.key)) return;
    evento.preventDefault();
    aoGravar(posicaoDaDivisoria(fracao, evento.key as TeclaDaDivisoria, largura));
  };

  return (
    <div
      className={arrastando ? 'divisoria divisoria--arrastando' : 'divisoria'}
      role="separator"
      aria-orientation="vertical"
      aria-label={DIVISORIA_DE_DIVIDIR}
      aria-valuenow={px}
      aria-valuemin={LADO_MINIMO}
      aria-valuemax={Math.max(LADO_MINIMO, largura - LINHA_DA_DIVISORIA - LADO_MINIMO)}
      tabIndex={0}
      data-foco="divisoria"
      onPointerDown={aoApertar}
      onPointerMove={aoMover}
      onPointerUp={aoSoltar}
      onPointerCancel={aoSoltar}
      onKeyDown={aoTeclar}
      onDoubleClick={() => aoGravar(null)}
    >
      <span className="divisoria__alca" aria-hidden="true" />
    </div>
  );
}
