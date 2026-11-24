// D-264: acha o `claude.exe` (Claude Code) como o shell do terminal acha o pwsh: só em entradas absolutas do PATH que não
// estão dentro de uma pasta de projeto, e nunca pelo `.cmd` (que exigiria shell). A instalação pelo npm põe o executável
// nativo em `<pasta do npm>\node_modules\@anthropic-ai\claude-code\bin\claude.exe`; o instalador nativo, em
// `%USERPROFILE%\.local\bin\claude.exe`.
import { join } from 'node:path';
import { existeArquivo } from '../arquivos/existe-executavel';
import { entradasConfiaveisDoPath } from '../terminais/resolver-shell';

export function candidatosDoClaude(path: string, pastasDeProjeto: readonly string[], perfil: string | undefined): string[] {
  const candidatos: string[] = [];
  for (const entrada of entradasConfiaveisDoPath(path, pastasDeProjeto)) {
    candidatos.push(join(entrada, 'claude.exe'));
    candidatos.push(join(entrada, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'));
  }
  if (perfil) candidatos.push(join(perfil, '.local', 'bin', 'claude.exe'));
  return [...new Set(candidatos)];
}

export async function localizarClaude(
  path: string,
  pastasDeProjeto: readonly string[],
  perfil: string | undefined,
  existe: (caminho: string) => Promise<boolean> = existeArquivo,
): Promise<string | null> {
  for (const caminho of candidatosDoClaude(path, pastasDeProjeto, perfil)) {
    if (await existe(caminho)) return caminho;
  }
  return null;
}
