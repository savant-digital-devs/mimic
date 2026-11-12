// Confere que os relatórios JSON do Playwright que a verificação espera existem e executaram pelo menos um teste.
// Sem isto, uma etapa cujo spec foi movido ou renomeado passaria em silêncio (nenhum teste rodou, nada falhou).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Devolve uma frase por problema; lista vazia quer dizer que todos os relatórios esperados estão presentes e com testes. */
export function problemasDeRelatorios(pasta, esperados) {
  const problemas = [];
  for (const nome of esperados) {
    const caminho = join(pasta, nome);
    if (!existsSync(caminho)) {
      problemas.push(`relatório ausente: ${nome} (a etapa não rodou nenhum teste)`);
      continue;
    }
    let aprovados;
    try {
      aprovados = JSON.parse(readFileSync(caminho, 'utf8')).stats?.expected;
    } catch {
      problemas.push(`relatório ilegível: ${nome}`);
      continue;
    }
    if (!(aprovados >= 1)) problemas.push(`${nome}: nenhum teste executado e aprovado`);
  }
  return problemas;
}
