// O que a árvore e o observador não mostram (R-02.1, D-154). Puro: sem Node, sem DOM.

/** Nome reservado do temporário de gravação do Mimic (D-048, D-154): `.~mimic-<16 dígitos hexadecimais>.tmp`. */
export const PADRAO_DO_TEMPORARIO = /^\.~mimic-[0-9a-f]{16}\.tmp$/i;

/**
 * Nome do temporário de gravação a partir de 16 dígitos hexadecimais aleatórios (a fatia 06 grava com ele). Recusa outro
 * formato, para nunca nascer um temporário que a árvore mostraria.
 */
export function nomeDoTemporario(aleatorio: string): string {
  const nome = `.~mimic-${aleatorio}.tmp`;
  if (!PADRAO_DO_TEMPORARIO.test(nome)) throw new RangeError('O temporário precisa de 16 dígitos hexadecimais.');
  return nome;
}

/** `.git` (pasta ou arquivo; o Windows não diferencia maiúsculas) ou o temporário do Mimic. */
export function escondidoNaArvore(nome: string): boolean {
  return nome.toLowerCase() === '.git' || PADRAO_DO_TEMPORARIO.test(nome);
}

/** Verdadeiro se algum componente do relativo é escondido (o observador usa sobre o caminho do evento). */
export function caminhoEscondido(relativo: string): boolean {
  return relativo.split(/[\\/]/).some(escondidoNaArvore);
}
