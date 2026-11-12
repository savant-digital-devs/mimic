import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export interface ArtefatoEmpacotado {
  artefato: 'teste' | 'diario';
  variante: string;
  pasta: string;
  executavel: string;
  argumentos: string[];
  /** Pasta com o código do aplicativo: `resources` (asar) ou `app` (variante D). */
  conteudo: { tipo: 'asar'; arquivo: string } | { tipo: 'pasta'; pasta: string };
}

/** Localiza o artefato empacotado em saida/<artefato> (ou em outra pasta de saída) pelo manifesto que `npm run empacotar` grava. */
export function artefatoEmpacotado(artefato: 'teste' | 'diario', saida = resolve('saida')): ArtefatoEmpacotado {
  const manifesto = join(saida, `${artefato}.json`);
  if (!existsSync(manifesto)) throw new Error(`Não há ${manifesto}: rode "npm run build" e "npm run empacotar" antes.`);
  const { variante } = JSON.parse(readFileSync(manifesto, 'utf8')) as { variante: string };
  const pasta = join(saida, artefato);
  const semAsar = variante === 'D';
  return {
    artefato,
    variante,
    pasta,
    executavel: join(pasta, semAsar ? 'electron.exe' : 'Mimic.exe'),
    argumentos: semAsar ? [join(pasta, 'app')] : [],
    conteudo: semAsar ? { tipo: 'pasta', pasta: join(pasta, 'app') } : { tipo: 'asar', arquivo: join(pasta, 'resources', 'app.asar') },
  };
}
