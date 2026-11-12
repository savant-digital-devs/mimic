import { lstat } from 'node:fs/promises';

/**
 * Verdadeiro se `caminho` existe e não é pasta. Usa lstat porque os aliases de execução do Windows
 * (o pwsh da Microsoft Store fica em WindowsApps) respondem EACCES ao stat e funcionam ao lstat.
 */
export async function existeArquivo(caminho: string): Promise<boolean> {
  try {
    return !(await lstat(caminho)).isDirectory();
  } catch {
    return false;
  }
}
