import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { botoesDeWorkspace, colunaDeWorkspaces, imagensEstranhas } from '../../apoio/projetos-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 11 (F-17, R-17.1, CA-17.8): a coluna da esquerda, de cima para baixo: o ícone do Mimic (decorativo, fora da
// tabulação), os workspaces (ícone sobre a cor, sem iniciais), a divisória, os módulos e o pé ("+" e "Configurações"). A dica e
// o nome falado de cada botão dizem nome, quantidade de projetos e atalho; com nome repetido, a pasta-raiz (Review Focus).

const TAGS_DO_AXE = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const fonteDoAxe = readFileSync(resolve('node_modules', 'axe-core', 'axe.min.js'), 'utf8');

async function violacoes(janela: Page, incluir: string[]): Promise<string[]> {
  if (!(await janela.evaluate(() => 'axe' in window))) await janela.evaluate(fonteDoAxe);
  return janela.evaluate(
    async ({ incluir, tags }) => {
      const axe = (window as unknown as { axe: { run(c: unknown, o: unknown): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
      const r = await axe.run({ include: incluir.map((s) => [s]) }, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
      return r.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
    },
    { incluir, tags: TAGS_DO_AXE },
  );
}

/** A dica (role tooltip) do botão, com o mouse sobre ele. */
async function dicaDe(janela: Page, indice: number): Promise<string> {
  const botao = botoesDeWorkspace(janela).nth(indice);
  await botao.hover();
  const id = await botao.getAttribute('aria-describedby');
  // A dica do botão de workspace não é descrição (o nome falado já diz tudo): achada pela âncora.
  const dica = botao.locator('xpath=..').getByRole('tooltip');
  await expect(dica).toBeVisible();
  expect(id).toBeNull();
  return ((await dica.textContent()) ?? '').trim();
}

test('CA-17.8: ícone do Mimic, workspaces sem iniciais, divisória, módulos', async () => {
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Hiperbanco', icone: 'react', cor: 'c5', projetos: 2 },
      { id: 'w2', nome: 'Casa', icone: 'python', cor: 'c2', projetos: 1 },
      { id: 'w3', nome: 'Labs', projetos: 1 },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    const coluna = colunaDeWorkspaces(janela);
    await expect(coluna).toHaveCount(1);
    await expect(botoesDeWorkspace(janela)).toHaveCount(3);

    // De cima para baixo: ícone, lista, divisória, módulos, pé.
    const ordem = await coluna.evaluate((nav) => {
      const y = (seletor: string) => nav.querySelector<HTMLElement>(seletor)!.getBoundingClientRect().top;
      return [y('.coluna-de-workspaces__icone'), y('button[data-workspace-id]'), y('hr.coluna-de-workspaces__divisoria'), y('[role="toolbar"]'), y('button[aria-label="Adicionar"]'), y('button[aria-label="Configurações"]')];
    });
    expect([...ordem].sort((a, b) => a - b)).toEqual(ordem);
    await expect(coluna.getByRole('toolbar', { name: 'Módulos' })).toHaveCount(1);
    await expect(coluna.getByRole('separator')).toHaveCount(1);

    // O ícone do Mimic: decorativo e fora da tabulação.
    const icone = coluna.locator('.coluna-de-workspaces__icone');
    await expect(icone).toHaveAttribute('alt', '');
    await expect(icone).toHaveAttribute('aria-hidden', 'true');
    expect(await icone.evaluate((img) => (img as HTMLElement).tabIndex)).toBe(-1);
    expect(await imagensEstranhas(janela)).toEqual([]);

    // Cada botão: o ícone escolhido sobre a cor (data-cor), sem texto (sem iniciais); o ativo com aria-current.
    const botoes = await botoesDeWorkspace(janela).evaluateAll((lista) =>
      lista.map((b) => ({ cor: b.getAttribute('data-cor'), texto: (b.textContent ?? '').trim(), imagens: b.querySelectorAll('img.botao-de-workspace__icone').length, ativo: b.getAttribute('aria-current') })),
    );
    expect(botoes).toEqual([
      { cor: 'c5', texto: '', imagens: 1, ativo: 'true' },
      { cor: 'c2', texto: '', imagens: 1, ativo: null },
      { cor: 'c3', texto: '', imagens: 1, ativo: null },
    ]);
    // Bloco cheio: o fundo do botão é opaco e é a cor do workspace (cores diferentes, fundos diferentes).
    const fundos = await botoesDeWorkspace(janela).evaluateAll((lista) => lista.map((b) => getComputedStyle(b).backgroundColor));
    expect(fundos.every((f) => f !== 'rgba(0, 0, 0, 0)' && f !== 'transparent')).toBe(true);
    expect(new Set(fundos).size).toBe(3);

    // Nome falado e dica: nome, quantidade de projetos e atalho.
    const nomes = ['Hiperbanco · 2 projetos · Ctrl+1', 'Casa · 1 projeto · Ctrl+2', 'Labs · 1 projeto · Ctrl+3'];
    for (const [i, nome] of nomes.entries()) await expect(botoesDeWorkspace(janela).nth(i)).toHaveAccessibleName(nome);
    expect(await dicaDe(janela, 0)).toBe('Hiperbanco · 2 projetos · Ctrl+1');
    expect(await dicaDe(janela, 1)).toBe('Casa · 1 projeto · Ctrl+2');

    // Um só botão na tabulação; as setas andam entre eles.
    expect(await botoesDeWorkspace(janela).evaluateAll((lista) => lista.map((b) => (b as HTMLElement).tabIndex))).toEqual([0, -1, -1]);
    await botoesDeWorkspace(janela).nth(0).focus();
    await janela.keyboard.press('ArrowDown');
    await expect(botoesDeWorkspace(janela).nth(1)).toBeFocused();

    // Clique ativa o workspace no último projeto dele.
    await botoesDeWorkspace(janela).nth(1).click();
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w2-p1' });
    await expect(botoesDeWorkspace(janela).nth(1)).toHaveAttribute('aria-current', 'true');

    expect(await violacoes(janela, ['nav[aria-label="Workspaces"]'])).toEqual([]);
  } finally {
    await aberto.limpar();
  }
});

test('nome repetido: dicas com a pasta-raiz', async () => {
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Trabalho', pastaRaiz: 'C:\\dev\\hiperbanco', projetos: 1 },
      { id: 'w2', nome: 'Trabalho', pastaRaiz: 'C:\\dev\\savant', projetos: 2 },
      { id: 'w3', nome: 'Casa', projetos: 1 },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    await expect(botoesDeWorkspace(janela)).toHaveCount(3);
    expect(await dicaDe(janela, 0)).toBe('Trabalho · C:\\dev\\hiperbanco · 1 projeto · Ctrl+1');
    expect(await dicaDe(janela, 1)).toBe('Trabalho · C:\\dev\\savant · 2 projetos · Ctrl+2');
    expect(await dicaDe(janela, 2)).toBe('Casa · 1 projeto · Ctrl+3');
    await expect(botoesDeWorkspace(janela).nth(1)).toHaveAccessibleName('Trabalho · C:\\dev\\savant · 2 projetos · Ctrl+2');
  } finally {
    await aberto.limpar();
  }
});
