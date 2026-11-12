export interface Retangulo {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

/** Quanto da janela precisa estar sobre um monitor para ela contar como visível e alcançável pelo mouse. */
const VISIVEL_MINIMO = { largura: 120, altura: 60 };

function sobreposicao(a: Retangulo, b: Retangulo): { largura: number; altura: number } {
  return {
    largura: Math.min(a.x + a.largura, b.x + b.largura) - Math.max(a.x, b.x),
    altura: Math.min(a.y + a.altura, b.y + b.altura) - Math.max(a.y, b.y),
  };
}

/**
 * Posição em que a janela guardada abre. `undefined` deixa o sistema escolher (sem posição guardada, ou sem monitores
 * informados). Se a janela guardada não aparece em nenhum monitor (monitor desligado, dado absurdo), volta centralizada no
 * primeiro monitor da lista, que é o principal.
 */
export function posicaoVisivel(janela: { x: number | null; y: number | null; largura: number; altura: number }, monitores: readonly Retangulo[]): { x: number; y: number } | undefined {
  if (janela.x === null || janela.y === null) return undefined;
  const principal = monitores[0];
  if (principal === undefined) return undefined;
  const retangulo: Retangulo = { x: janela.x, y: janela.y, largura: janela.largura, altura: janela.altura };
  const visivel = monitores.some((monitor) => {
    const comum = sobreposicao(retangulo, monitor);
    return comum.largura >= VISIVEL_MINIMO.largura && comum.altura >= VISIVEL_MINIMO.altura;
  });
  if (visivel) return { x: janela.x, y: janela.y };
  return {
    x: principal.x + Math.max(0, Math.round((principal.largura - janela.largura) / 2)),
    y: principal.y + Math.max(0, Math.round((principal.altura - janela.altura) / 2)),
  };
}
