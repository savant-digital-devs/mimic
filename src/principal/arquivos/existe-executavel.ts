import { lstatSync } from 'node:fs';
import { lstat } from 'node:fs/promises';
import { join } from 'node:path';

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

/** Verdadeiro se a pasta tem um Claude que o shell acharia: `claude.exe`, `claude.cmd` ou `claude` (arquivo, não pasta). */
export function pastaTemClaude(pasta: string): boolean {
  return ['claude.exe', 'claude.cmd', 'claude'].some((nome) => {
    try {
      return !lstatSync(join(pasta, nome)).isDirectory();
    } catch {
      return false;
    }
  });
}
