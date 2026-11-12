import { execFileSync, execSync } from 'node:child_process';
import { existsSync, symlinkSync } from 'node:fs';

/** Cria uma junção de diretório (não exige elevação, ao contrário do link simbólico). */
export function criarJuncao(juncao: string, destino: string): void {
  symlinkSync(destino, juncao, 'junction');
}

/** Nome curto 8.3 real que o sistema deu a `caminho`; falha com mensagem clara se o volume não gerou nome curto. */
export function caminhoCurto(caminho: string): string {
  const curto = execSync(`for %I in ("${caminho}") do @echo %~sI`, { encoding: 'utf8' }).trim();
  if (curto.toLowerCase() === caminho.toLowerCase()) {
    throw new Error(`A pasta temporária não gerou nome curto 8.3 para "${caminho}": o teste de nome curto não pode ser feito aqui.`);
  }
  return curto;
}

/** Monta `pasta` como uma unidade `subst` livre (de Z para trás) e devolve a letra; quem chama remove com `removerSubst`. */
export function montarSubst(pasta: string): string {
  for (const letra of 'ZYXWVUTSRQPONMLKJIHGFED') {
    if (existsSync(`${letra}:\\`)) continue;
    execFileSync('subst.exe', [`${letra}:`, pasta]);
    return `${letra}:`;
  }
  throw new Error('Nenhuma letra de unidade livre para o subst.');
}

export function removerSubst(unidade: string): void {
  try {
    execFileSync('subst.exe', [unidade, '/d']);
  } catch {
    // já removida
  }
}
