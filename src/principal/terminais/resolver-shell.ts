import { delimiter, isAbsolute, join, relative, resolve } from 'node:path';
import { existeArquivo } from '../arquivos/existe-executavel';

export interface ShellResolvido {
  caminho: string;
  nome: 'pwsh' | 'powershell';
}

export interface OpcoesResolverShell {
  /** Raiz do Windows (padrão: SystemRoot); o powershell do sistema fica em <raiz>\System32\WindowsPowerShell\v1.0. */
  raizDoSistema?: string;
}

function dentroDe(pasta: string, raiz: string): boolean {
  const relativo = relative(resolve(raiz).toLowerCase(), resolve(pasta).toLowerCase());
  return relativo === '' || (!relativo.startsWith('..') && !isAbsolute(relativo));
}

/**
 * As entradas do PATH em que o Mimic aceita procurar um executável (D-051): só as absolutas e que não estejam dentro de
 * uma pasta de projeto, na ordem do PATH. Usada pelo shell do terminal e pelo `git.exe` da leitura de branch.
 */
export function entradasConfiaveisDoPath(path: string, pastasDeProjeto: readonly string[]): string[] {
  return path
    .split(delimiter)
    .map((entrada) => entrada.trim().replace(/^"(.*)"$/, '$1'))
    .filter((entrada) => entrada !== '' && isAbsolute(entrada))
    .filter((entrada) => !pastasDeProjeto.some((projeto) => dentroDe(entrada, projeto)));
}

/**
 * Acha o shell do terminal: pwsh (PowerShell 7) se houver, senão o powershell do Windows.
 * Só entram entradas absolutas do PATH e que não estejam dentro de uma pasta de projeto: um pwsh.exe
 * plantado num projeto ou numa pasta relativa nunca é executado (a busca do Windows incluiria a pasta atual).
 */
export async function resolverShell(path: string, pastasDeProjeto: string[], opcoes: OpcoesResolverShell = {}): Promise<ShellResolvido> {
  const entradas = entradasConfiaveisDoPath(path, pastasDeProjeto);

  for (const nome of ['pwsh', 'powershell'] as const) {
    for (const entrada of entradas) {
      const caminho = join(entrada, `${nome}.exe`);
      if (await existeArquivo(caminho)) return { caminho, nome };
    }
  }

  const raiz = opcoes.raizDoSistema ?? process.env.SystemRoot ?? 'C:\\Windows';
  const doSistema = join(raiz, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  if (await existeArquivo(doSistema)) return { caminho: doSistema, nome: 'powershell' };
  throw new Error('nenhum shell encontrado: nem pwsh nem powershell');
}
