// Indentação detectada pelo arquivo (R-03.3, D-071): tabulação ou N espaços; sem pista, 2 espaços. Puro.

export type Indentacao = { tipo: 'tabulacao' } | { tipo: 'espacos'; n: number };

export const INDENTACAO_PADRAO: Indentacao = { tipo: 'espacos', n: 2 };
/** Quantas linhas do começo do arquivo são lidas: o bastante para decidir, sem percorrer um arquivo de 50 MiB. */
const LINHAS_LIDAS = 2_000;
const MAIOR_PASSO = 8;

/**
 * Lê o começo do arquivo. Tabulação ganha quando há mais linhas começando por tabulação do que por espaço. Com espaços, o
 * passo é a diferença de recuo mais frequente entre uma linha e a anterior (de 1 a 8), porque o recuo de cada linha é
 * múltiplo do passo, mas o salto entre vizinhas costuma ser de um passo só.
 */
export function detectarIndentacao(linhas: Iterable<string>): Indentacao {
  let comTabulacao = 0;
  let comEspaco = 0;
  const passos = new Map<number, number>();
  let anterior = 0;
  let lidas = 0;
  for (const linha of linhas) {
    if (++lidas > LINHAS_LIDAS) break;
    if (linha.trim() === '') continue;
    if (linha.startsWith('\t')) {
      comTabulacao++;
      anterior = 0;
      continue;
    }
    const recuo = linha.length - linha.trimStart().length;
    if (recuo > 0) comEspaco++;
    const passo = Math.abs(recuo - anterior);
    if (passo >= 1 && passo <= MAIOR_PASSO) passos.set(passo, (passos.get(passo) ?? 0) + 1);
    anterior = recuo;
  }
  if (comTabulacao > comEspaco) return { tipo: 'tabulacao' };
  let melhor = 0;
  let vezes = 0;
  for (const [passo, n] of passos) {
    // No empate, o passo maior: um recuo de 1 de alinhamento ocasional não vence o de 2 ou 4.
    if (n > vezes || (n === vezes && passo > melhor)) {
      melhor = passo;
      vezes = n;
    }
  }
  return melhor > 1 ? { tipo: 'espacos', n: melhor } : INDENTACAO_PADRAO;
}
