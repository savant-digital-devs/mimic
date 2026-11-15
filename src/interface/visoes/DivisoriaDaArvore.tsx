import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { DIVISORIA_DA_ARVORE } from '../../compartilhado/textos';
import { larguraDaArvoreNaFaixa, LARGURA_MINIMA_DA_ARVORE, posicaoDaDivisoriaDaArvore, type TeclaDaDivisoria } from './layout';

interface Propriedades {
  /** Largura da árvore na tela agora, em px (a gravada, a do arrasto em andamento ou a encolhida pela janela). */
  largura: number;
  /** Até onde a árvore pode ir agora: 480 px ou o que a área principal deixa (`maximoDaArvore`). */
  maximo: number;
  /** Durante o arrasto: a largura muda na tela, sem gravar. */
  aoArrastar(px: number): void;
  /** Ao soltar o arrasto, a cada tecla e no duplo clique (`null`, os 214 px do padrão): grava (D-108). */
  aoGravar(px: number | null): void;
}

const TECLAS: ReadonlySet<string> = new Set<TeclaDaDivisoria>(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

/**
 * Divisória entre a árvore e a área principal (R-02.13, R-06.5): arrasto com o ponteiro, setas em passos de 16 px, Home nos
 * 160 px, End no máximo que cabe (até 480 px) e duplo clique de volta ao padrão. Um `separator` focável com o valor em px,
 * no mesmo desenho e com os mesmos estados da divisória de Dividir (tokens.md, "divisória"). Fica entre as duas regiões,
 * fora de ambas, como a de Dividir.
 */
export function DivisoriaDaArvore({ largura, maximo, aoArrastar, aoGravar }: Propriedades) {
  const [arrastando, setArrastando] = useState(false);
  const inicio = useRef<{ x: number; px: number; ultima: number | null } | null>(null);

  const aoApertar = (evento: PointerEvent<HTMLDivElement>) => {
    if (evento.button !== 0) return;
    evento.currentTarget.setPointerCapture(evento.pointerId);
    inicio.current = { x: evento.clientX, px: largura, ultima: null };
    setArrastando(true);
  };
  const aoMover = (evento: PointerEvent<HTMLDivElement>) => {
    const arrasto = inicio.current;
    if (!arrasto || evento.clientX === arrasto.x) return;
    arrasto.ultima = larguraDaArvoreNaFaixa(arrasto.px + evento.clientX - arrasto.x, maximo);
    aoArrastar(arrasto.ultima);
  };
  const aoSoltar = (evento: PointerEvent<HTMLDivElement>) => {
    const arrasto = inicio.current;
    if (!arrasto) return;
    inicio.current = null;
    setArrastando(false);
    if (evento.currentTarget.hasPointerCapture(evento.pointerId)) evento.currentTarget.releasePointerCapture(evento.pointerId);
    // Clique sem arrasto (inclusive os dois do duplo clique) não grava nada.
    if (arrasto.ultima !== null) aoGravar(arrasto.ultima);
  };
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey || !TECLAS.has(evento.key)) return;
    evento.preventDefault();
    aoGravar(posicaoDaDivisoriaDaArvore(largura, evento.key as TeclaDaDivisoria, maximo));
  };

  return (
    <div
      className={arrastando ? 'divisoria divisoria--da-arvore divisoria--arrastando' : 'divisoria divisoria--da-arvore'}
      role="separator"
      aria-orientation="vertical"
      aria-label={DIVISORIA_DA_ARVORE}
      aria-valuenow={largura}
      aria-valuemin={LARGURA_MINIMA_DA_ARVORE}
      aria-valuemax={Math.max(LARGURA_MINIMA_DA_ARVORE, maximo)}
      tabIndex={0}
      data-foco="divisoria-da-arvore"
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
