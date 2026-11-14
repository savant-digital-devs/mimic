// A janela de linhas desenhadas da árvore virtualizada (D-146, CA-02.4). Pura: sem DOM nem React, O(1) por chamada, para
// a rolagem nunca percorrer as linhas todas.

/**
 * Altura fixa de cada linha, em px: `--tamanho-interface` 12,5 × 1,5 mais 3 px em cima e embaixo, arredondado. O CSS da
 * linha (`.nd` em `arvore.css`) fixa a mesma altura.
 */
export const ALTURA_DA_LINHA = 24;

export interface Janela {
  /** Primeira linha desenhada. */
  inicio: number;
  /** Uma depois da última desenhada (`linhas.slice(inicio, fim)`). */
  fim: number;
  /** Espaço reservado acima das linhas desenhadas, em px. */
  antes: number;
  /** Espaço reservado abaixo, em px. */
  depois: number;
}

/** As linhas visíveis com `rolagem` (px) numa área de `altura` (px), mais `folga` linhas de cada lado. */
export function janela(rolagem: number, altura: number, total: number, folga = 10): Janela {
  if (total <= 0) return { inicio: 0, fim: 0, antes: 0, depois: 0 };
  const topo = Math.max(0, rolagem);
  const primeira = Math.min(total - 1, Math.floor(topo / ALTURA_DA_LINHA));
  const depoisDaUltima = Math.ceil((topo + Math.max(0, altura)) / ALTURA_DA_LINHA);
  const inicio = Math.max(0, primeira - folga);
  const fim = Math.max(inicio, Math.min(total, depoisDaUltima + folga));
  return { inicio, fim, antes: inicio * ALTURA_DA_LINHA, depois: (total - fim) * ALTURA_DA_LINHA };
}

/**
 * Os índices desenhados, em ordem: os da janela, mais a linha com foco (`atual`) no lugar dela quando está fora da janela
 * (`fora`, desenhada na posição absoluta), para o elemento com foco nunca ser desmontado. `atual` negativo: nenhuma.
 */
export function indicesDesenhados(j: Pick<Janela, 'inicio' | 'fim'>, atual: number): Array<{ indice: number; fora: boolean }> {
  const saida: Array<{ indice: number; fora: boolean }> = [];
  if (atual >= 0 && atual < j.inicio) saida.push({ indice: atual, fora: true });
  for (let i = j.inicio; i < j.fim; i++) saida.push({ indice: i, fora: false });
  if (atual >= j.fim) saida.push({ indice: atual, fora: true });
  return saida;
}
