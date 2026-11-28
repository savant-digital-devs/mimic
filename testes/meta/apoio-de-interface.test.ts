import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

// Plano 18a, tarefa 10: o apoio de interface dos testes fala a interface de workspaces (coluna "Workspaces", seletor
// "Projeto", título "Mimic Labs"). Nenhum arquivo de testes/ usa mais o vocabulário da barra de ícones de projeto.

const RAIZ = resolve('testes');
const ESTE = resolve('testes', 'meta', 'apoio-de-interface.test.ts');

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    if (nome === 'node_modules') return [];
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.(ts|tsx|mjs)$/.test(nome) && caminho !== ESTE ? [caminho] : [];
  });
}

const VOCABULARIO_ANTIGO: Array<[string, RegExp]> = [
  ['button.icone-projeto', /icone-projeto/],
  ["navigation 'Projetos'", /getByRole\(\s*'navigation'\s*,\s*\{\s*name:\s*'Projetos'/],
  ["título '— Mimic'", /— Mimic(['"`])/],
];

describe('apoio de interface dos testes (F-17)', () => {
  const todos = arquivos(RAIZ);

  for (const [nome, padrao] of VOCABULARIO_ANTIGO) {
    it(`nenhum arquivo de testes/ usa ${nome}`, () => {
      const usam = todos.filter((a) => padrao.test(readFileSync(a, 'utf8'))).map((a) => relative(process.cwd(), a).split(sep).join('/'));
      expect(usam).toEqual([]);
    });
  }

  it('os ajudantes novos existem, com os seletores da coluna e do seletor de projetos', () => {
    const apoio = readFileSync(resolve('testes', 'apoio', 'projetos-na-interface.ts'), 'utf8');
    for (const nome of ['abrirWorkspaceCom', 'ativarProjetoPeloSeletor', 'menuDoProjeto', 'janelaDoMimic']) expect(apoio, nome).toMatch(new RegExp(`export (async )?function ${nome}\\(|export const ${nome} =`));
    expect(apoio).toContain('nav[aria-label="Workspaces"]');
    expect(apoio).toContain('[role=combobox][data-foco="seletor-de-projetos"]');
    expect(apoio).toContain('Mimic Labs');
  });
});
