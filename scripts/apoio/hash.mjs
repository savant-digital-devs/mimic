import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/** Hash de uma pasta: caminho relativo e conteúdo de cada arquivo, em ordem. Mesmo cálculo da verificação e da instalação. */
export function hashDaPasta(pasta) {
  const hash = createHash('sha256');
  const arquivos = [];
  const andar = (raiz) => {
    for (const nome of readdirSync(raiz).sort()) {
      const caminho = join(raiz, nome);
      if (statSync(caminho).isDirectory()) andar(caminho);
      else arquivos.push(caminho);
    }
  };
  andar(pasta);
  for (const arquivo of arquivos) {
    hash.update(relative(pasta, arquivo).replace(/\\/g, '/'));
    hash.update(readFileSync(arquivo));
  }
  return hash.digest('hex');
}

/** SHA-256 de um arquivo. */
export function hashDoArquivo(arquivo) {
  return createHash('sha256').update(readFileSync(arquivo)).digest('hex');
}
