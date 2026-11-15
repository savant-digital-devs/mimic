// R-02.6 e CA-02.11: ativar uma aba destaca o arquivo na árvore, abrindo as pastas-mãe e rolando até ele. O editor faz o
// pedido; a árvore que está na tela o atende (`ArvoreDeArquivos`). Com a árvore escondida, o pedido não tem a quem chegar e
// se perde: a árvore volta como estava (R-02.5).

type Ouvinte = (projetoId: string, relativo: string) => void;

const ouvintes = new Set<Ouvinte>();

/** A árvore assina; devolve a função que cancela. */
export function aoRevelarNaArvore(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

export function revelarNaArvore(projetoId: string, relativo: string): void {
  for (const ouvinte of [...ouvintes]) ouvinte(projetoId, relativo);
}

/** As pastas-mãe do relativo (`a\b\c.ts` → `a`, `a\b`), da de fora para a de dentro. */
export function pastasMae(relativo: string): string[] {
  const trechos = relativo.split('\\');
  return trechos.slice(0, -1).map((_, indice) => trechos.slice(0, indice + 1).join('\\'));
}
