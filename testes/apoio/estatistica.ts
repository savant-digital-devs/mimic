/** Percentil pelo método do posto mais próximo (nearest-rank): `p` entre 0 e 100. Lista vazia dá NaN. */
export function percentil(valores: number[], p: number): number {
  if (valores.length === 0) return Number.NaN;
  const ordenados = [...valores].sort((a, b) => a - b);
  const posto = Math.max(1, Math.ceil((p / 100) * ordenados.length));
  return ordenados[Math.min(posto, ordenados.length) - 1]!;
}
