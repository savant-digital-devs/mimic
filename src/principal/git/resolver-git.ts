// Acha o `git.exe` da leitura de branch (D-051): por caminho absoluto, nas entradas do PATH do sistema que são absolutas
// com unidade e não ficam dentro de pasta de projeto aberto. Um `git.exe` plantado num projeto, numa entrada relativa ou
// na pasta atual nunca é executado. Sem nenhum: `null` ("git não encontrado").
import { join } from 'node:path';
import { existeArquivo } from '../arquivos/existe-executavel';
import { entradasConfiaveisDoPath } from '../terminais/resolver-shell';

/** Entrada com letra de unidade (`C:\...`): fora ficam a de rede e a "absoluta" sem unidade (`\bin`), relativa à unidade atual. */
const COM_UNIDADE = /^[a-z]:[\\/]/i;

export async function resolverGit(path: string, pastasDeProjeto: readonly string[], existe: (caminho: string) => Promise<boolean> = existeArquivo): Promise<string | null> {
  for (const entrada of entradasConfiaveisDoPath(path, pastasDeProjeto)) {
    if (!COM_UNIDADE.test(entrada)) continue;
    const caminho = join(entrada, 'git.exe');
    if (await existe(caminho)) return caminho;
  }
  return null;
}
