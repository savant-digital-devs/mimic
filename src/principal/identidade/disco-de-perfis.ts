// O disco do leitor de perfis: lê o `perfis.conf` (nunca o escreve, RG-2), olha a pasta do `gh` e observa o arquivo. Aqui mora o
// `fs` do módulo de identidade (D-050); o serviço em `perfis.ts` só recebe estas funções.
import { closeSync, existsSync, mkdirSync, openSync, readSync, realpathSync, statSync, unwatchFile, watchFile } from 'node:fs';
import type { DependenciasDePerfis } from './perfis';

/** Um byte além dos 64 KiB já basta para recusar o arquivo. */
export const MAXIMO_LIDO = 64 * 1024 + 1;

export function lerArquivoDePerfis(caminho: string): ReturnType<DependenciasDePerfis['lerArquivo']> {
  try {
    if (!existsSync(caminho)) return { tipo: 'ausente' };
    if (!statSync(caminho).isFile()) return { tipo: 'ilegivel' };
    // Lê no máximo MAXIMO_LIDO bytes: um arquivo enorme não trava o processo principal.
    const fd = openSync(caminho, 'r');
    try {
      const buffer = Buffer.alloc(MAXIMO_LIDO);
      const lidos = readSync(fd, buffer, 0, MAXIMO_LIDO, 0);
      return { tipo: 'ok', bytes: buffer.subarray(0, lidos) };
    } finally {
      closeSync(fd);
    }
  } catch {
    return { tipo: 'ilegivel' };
  }
}

/** Existe como pasta e o caminho real dela, com links, junções e nomes curtos 8.3 de qualquer parte do caminho resolvidos. */
export function inspecionarPastaDoGh(caminho: string): { existe: boolean; real: string } {
  try {
    const real = realpathSync.native(caminho).replace(/^\\\\\?\\(?=[A-Za-z]:\\)/u, '');
    return { existe: statSync(real).isDirectory(), real };
  } catch {
    return { existe: false, real: caminho };
  }
}

export function criarPastaDoMimic(caminho: string): void {
  mkdirSync(caminho, { recursive: true });
}

/** Observa o arquivo por consulta (2 s): serve também quando a pasta ou o arquivo ainda não existem. */
export function observarPerfis(caminho: string, aoMudar: () => void): () => void {
  watchFile(caminho, { interval: 2000, persistent: false }, aoMudar);
  return () => unwatchFile(caminho, aoMudar);
}
