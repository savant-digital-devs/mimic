// O disco do leitor de perfis: lê o `perfis.conf` (nunca o escreve, RG-2), olha a pasta do `gh` e observa o arquivo. Aqui mora o
// `fs` do módulo de identidade (D-050); o serviço em `perfis.ts` só recebe estas funções.
import { existsSync, lstatSync, mkdirSync, readFileSync, statSync, unwatchFile, watchFile } from 'node:fs';
import { dirname } from 'node:path';
import type { DependenciasDePerfis } from './perfis';

export const MAXIMO_LIDO = 64 * 1024 + 1;

export function lerArquivoDePerfis(caminho: string): ReturnType<DependenciasDePerfis['lerArquivo']> {
  try {
    if (!existsSync(caminho)) return { tipo: 'ausente' };
    if (!statSync(caminho).isFile()) return { tipo: 'ilegivel' };
    // O que passa do limite não precisa ser lido por inteiro: um byte a mais já recusa o arquivo.
    return { tipo: 'ok', bytes: readFileSync(caminho).subarray(0, MAXIMO_LIDO) };
  } catch {
    return { tipo: 'ilegivel' };
  }
}

export function inspecionarPastaDoGh(caminho: string): { existe: boolean; eReanalise: boolean } {
  try {
    const info = lstatSync(caminho);
    // Junção ou link simbólico: o `lstat` do Windows mostra `isSymbolicLink` para os dois.
    return { existe: info.isDirectory() || info.isSymbolicLink(), eReanalise: info.isSymbolicLink() };
  } catch {
    return { existe: false, eReanalise: false };
  }
}

export function criarPastaDoMimic(caminho: string): void {
  mkdirSync(caminho, { recursive: true });
}

/** Observa o arquivo por consulta (2 s): serve também quando o arquivo ainda não existe ou o editor o troca por outro. */
export function observarPerfis(caminho: string, aoMudar: () => void): () => void {
  if (!existsSync(dirname(caminho))) return () => undefined;
  watchFile(caminho, { interval: 2000, persistent: false }, aoMudar);
  return () => unwatchFile(caminho, aoMudar);
}
