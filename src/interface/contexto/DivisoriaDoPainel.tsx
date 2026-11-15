import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { LARGURA_MINIMA_DO_PAINEL } from '../../compartilhado/contexto/contrato';
import { DIVISORIA_DO_PAINEL } from '../../compartilhado/textos';
import { larguraDoPainelNaFaixa, posicaoDaDivisoriaDoPainel, type TeclaDaDivisoria } from '../visoes/layout';

interface Propriedades {
  /** Largura do painel na tela agora, em px. */
  largura: number;
  /** Até onde o painel pode ir agora: 520 px ou o que a área principal deixa (`maximoDoPainel`). */
  maximo: number;
  /** O painel está por cima da área principal: a divisória acompanha a borda esquerda dele. */
  sobreposto: boolean;
  aoArrastar(px: number): void;
  /** Ao soltar o arrasto, a cada tecla e no duplo clique (`null`, os 318 px do padrão): grava (D-108). */
  aoGravar(px: number | null): void;
}

const TECLAS: ReadonlySet<string> = new Set<TeclaDaDivisoria>(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

/**
 * Divisória entre a área principal e o painel de contexto (R-16.2, CA-D.20): a largura do painel vai de 280 a 520 px por
 * arrasto e por teclado, com os mesmos gestos e o mesmo desenho da divisória da árvore (tokens.md, "divisória"). O painel
 * fica à direita dela: arrastar para a esquerda o alarga.
 */
export function DivisoriaDoPainel({ largura, maximo, sobreposto, aoArrastar, aoGravar }: Propriedades) {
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
    arrasto.ultima = larguraDoPainelNaFaixa(arrasto.px - (evento.clientX - arrasto.x), maximo);
    aoArrastar(arrasto.ultima);
  };
  const aoSoltar = (evento: PointerEvent<HTMLDivElement>) => {
    const arrasto = inicio.current;
    if (!arrasto) return;
    inicio.current = null;
    setArrastando(false);
    if (evento.currentTarget.hasPointerCapture(evento.pointerId)) evento.currentTarget.releasePointerCapture(evento.pointerId);
    if (arrasto.ultima !== null) aoGravar(arrasto.ultima);
  };
  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey || !TECLAS.has(evento.key)) return;
    evento.preventDefault();
    aoGravar(posicaoDaDivisoriaDoPainel(largura, evento.key as TeclaDaDivisoria, maximo));
  };

  const classes = ['divisoria', 'divisoria--do-painel', arrastando ? 'divisoria--arrastando' : '', sobreposto ? 'divisoria--sobreposta' : ''].filter(Boolean).join(' ');
  return (
    <div
      className={classes}
      role="separator"
      aria-orientation="vertical"
      aria-label={DIVISORIA_DO_PAINEL}
      aria-valuenow={largura}
      aria-valuemin={LARGURA_MINIMA_DO_PAINEL}
      aria-valuemax={Math.max(LARGURA_MINIMA_DO_PAINEL, maximo)}
      tabIndex={0}
      data-foco="divisoria-do-painel"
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
