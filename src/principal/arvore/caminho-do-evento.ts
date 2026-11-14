// Do caminho absoluto de um evento de disco ao relativo da árvore (D-144). Puro: só texto, sem `fs`. O prefixo da raiz é
// comparado sem diferenciar maiúsculas e com separador exigido (como `estaDentro`): `C:\p` não contém `C:\p-outro`.

const comBarraInvertida = (caminho: string): string => caminho.replace(/\//g, '\\');
const semBarraFinal = (caminho: string): string => caminho.replace(/\\+$/, '');

/**
 * Verdadeiro se o caminho do evento é a própria raiz (com ou sem barra final, sem diferenciar maiúsculas): a raiz foi
 * apagada, renomeada ou trocada. Esse evento não tem pasta-mãe dentro do projeto; vira a pasta suja `''` (`pastaSujaDoEvento`).
 */
export function ehAPropriaRaiz(raiz: string, caminho: string): boolean {
  const r = semBarraFinal(comBarraInvertida(raiz));
  const c = semBarraFinal(comBarraInvertida(caminho));
  return r !== '' && c.length === r.length && c.toLowerCase() === r.toLowerCase();
}

/** Relativo do próprio caminho do evento, com `\`; `null` fora da raiz ou na própria raiz (ver `ehAPropriaRaiz`). */
export function relativoDoEvento(raiz: string, caminho: string): string | null {
  const r = semBarraFinal(comBarraInvertida(raiz));
  const c = comBarraInvertida(caminho);
  if (r === '' || c.length <= r.length + 1) return null;
  // Compara pedaço do mesmo tamanho: `toLowerCase` de alguns caracteres muda o comprimento, então não se corta depois dele.
  if (c.slice(0, r.length).toLowerCase() !== r.toLowerCase() || c[r.length] !== '\\') return null;
  const relativo = semBarraFinal(c.slice(r.length + 1));
  return relativo === '' ? null : relativo;
}

/** Pasta-mãe de um relativo não vazio, com `\` (`''` para a raiz). */
export function pastaMaeDoRelativo(relativo: string): string {
  const corte = relativo.lastIndexOf('\\');
  return corte < 0 ? '' : relativo.slice(0, corte);
}

/**
 * Relativo da pasta-mãe do caminho do evento; `''` (a raiz) quando o evento é a própria raiz, para a interface reler a raiz
 * e o projeto ser dado como indisponível pelo caminho normal; `null` só fora da raiz.
 */
export function pastaMaeRelativa(raiz: string, caminho: string): string | null {
  if (ehAPropriaRaiz(raiz, caminho)) return '';
  const relativo = relativoDoEvento(raiz, caminho);
  return relativo === null ? null : pastaMaeDoRelativo(relativo);
}
