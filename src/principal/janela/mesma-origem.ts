/** Verdadeiro se `url` tem a mesma origem (esquema, host e porta) de `base`; URL inválida é falso. */
export function mesmaOrigem(url: string, base: string): boolean {
  try {
    const origem = new URL(url).origin;
    return origem !== 'null' && origem === new URL(base).origin;
  } catch {
    return false;
  }
}
