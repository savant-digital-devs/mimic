// R-03.11: abas de nomes iguais ganham a pasta como sufixo (CA-03.19: dois `index.ts` de pastas diferentes). Puro.
import { PASTA_DO_PROJETO_NA_ABA } from '../../compartilhado/textos';

/** A pasta do arquivo, relativa ao projeto (`''` na pasta do projeto). */
function pastaDe(relativo: string): string {
  const corte = Math.max(relativo.lastIndexOf('\\'), relativo.lastIndexOf('/'));
  return corte < 0 ? '' : relativo.slice(0, corte);
}

const ultimoTrecho = (pasta: string): string => pasta.slice(Math.max(pasta.lastIndexOf('\\'), pasta.lastIndexOf('/')) + 1);

/**
 * O sufixo de cada aba cujo nome se repete (sem diferenciar maiúsculas, como o disco): o nome da pasta do arquivo; se duas
 * pastas de mesmo nome ainda empatam, o caminho inteiro da pasta. Aba de nome único não entra no mapa.
 */
export function sufixosDasAbas(abas: ReadonlyArray<{ id: string; nome: string; relativo: string }>): Map<string, string> {
  const grupos = new Map<string, Array<{ id: string; pasta: string }>>();
  for (const aba of abas) {
    const chave = aba.nome.toLowerCase();
    grupos.set(chave, [...(grupos.get(chave) ?? []), { id: aba.id, pasta: pastaDe(aba.relativo) }]);
  }
  const sufixos = new Map<string, string>();
  for (const grupo of grupos.values()) {
    if (grupo.length < 2) continue;
    const curtos = grupo.map((a) => ultimoTrecho(a.pasta).toLowerCase());
    const empata = new Set(curtos).size < curtos.length;
    for (const { id, pasta } of grupo) sufixos.set(id, pasta === '' ? PASTA_DO_PROJETO_NA_ABA : empata ? pasta : ultimoTrecho(pasta));
  }
  return sufixos;
}
