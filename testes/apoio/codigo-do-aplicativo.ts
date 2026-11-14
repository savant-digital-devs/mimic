import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { ArtefatoEmpacotado } from './artefato-empacotado';

/** Texto de todo o conteúdo do aplicativo empacotado (o asar é uma concatenação sem compressão; a variante D é uma pasta). */
export function codigoDoAplicativo(artefato: ArtefatoEmpacotado): string {
  if (artefato.conteudo.tipo === 'asar') return readFileSync(artefato.conteudo.arquivo, 'latin1');
  const partes: string[] = [];
  const andar = (pasta: string): void => {
    for (const nome of readdirSync(pasta)) {
      const caminho = join(pasta, nome);
      if (statSync(caminho).isDirectory()) andar(caminho);
      else partes.push(readFileSync(caminho, 'latin1'));
    }
  };
  andar(artefato.conteudo.pasta);
  return partes.join('\n');
}
