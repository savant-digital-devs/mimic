import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { MENU_DO_ITEM } from '../../../src/compartilhado/textos';
import { linhaDoNome, linhaDoRelativo, listaDaArvore, mostrarLinha } from '../../apoio/arvore-na-interface';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, itensDaArvore } from '../../apoio/projetos-na-interface';

// Acessibilidade da árvore completa (R-02.14, RG-4; fatia 03, dívida da D-143): o axe-core (as mesmas regras WCAG do
// rastreador) sem violação na árvore com pastas abertas em vários níveis, com linhas de estado, marcas de link e marcadores de
// caractere invisível, e no menu de contexto aberto; o `tree` só tem `treeitem` como filhos, cada um com nível, tamanho e
// posição entre os irmãos coerentes.

const TAGS_DO_AXE = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const fonteDoAxe = readFileSync(resolve('node_modules', 'axe-core', 'axe.min.js'), 'utf8');

/** As violações do axe dentro dos seletores pedidos, como "regra: alvo". */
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

/** Conferência estrutural do `tree` desenhado: só `treeitem` como filhos e a posição entre irmãos coerente com o nível. */
async function estruturaDoTree(janela: Page): Promise<string[]> {
  return listaDaArvore(janela).evaluate((lista) => {
    const problemas: string[] = [];
    for (const filho of lista.children) if (filho.getAttribute('role') !== 'treeitem') problemas.push(`filho sem treeitem: ${filho.tagName}`);
    for (const li of lista.querySelectorAll<HTMLElement>('[role="treeitem"]')) {
      const nivel = Number(li.getAttribute('aria-level'));
      const tamanho = Number(li.getAttribute('aria-setsize'));
      const posicao = Number(li.getAttribute('aria-posinset'));
      if (!(nivel >= 1 && tamanho >= 1 && posicao >= 1 && posicao <= tamanho)) problemas.push(`posição incoerente: ${li.dataset['foco'] ?? li.textContent}`);
      const pasta = li.dataset['tipo'] === 'pasta';
      if (pasta && !['true', 'false'].includes(li.getAttribute('aria-expanded') ?? '')) problemas.push(`pasta sem aria-expanded: ${li.dataset['foco']}`);
      if (!pasta && li.hasAttribute('aria-expanded')) problemas.push(`não pasta com aria-expanded: ${li.dataset['foco'] ?? li.textContent}`);
    }
    if (lista.querySelectorAll('[role="treeitem"][tabindex="0"]').length !== 1) problemas.push('foco móvel: precisa haver exatamente uma linha na tabulação');
    return problemas;
  });
}

test('a árvore com pastas abertas em vários níveis, link, estado e marcador não tem violação do axe, e o menu aberto também não', async () => {
  const projeto = await criarProjeto('hostil');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    // Três níveis (caminho-longo\segmento-1\segmento-2), a junção para dentro aberta e a para fora com "Fora do projeto".
    await (await mostrarLinha(janela, 'caminho-longo')).click();
    const s1 = linhaDoRelativo(janela, `caminho-longo\\segmento-1-${'x'.repeat(40)}`);
    await s1.click();
    await expect(linhaDoRelativo(janela, `caminho-longo\\segmento-1-${'x'.repeat(40)}\\segmento-2-${'x'.repeat(40)}`)).toHaveAttribute('aria-level', '3');
    await (await mostrarLinha(janela, 'juncao-para-dentro')).click();
    await expect(linhaDoRelativo(janela, 'juncao-para-dentro\\dentro.txt')).toBeVisible();
    await (await mostrarLinha(janela, 'juncao-para-fora')).click();
    await expect(linhaDoRelativo(janela, 'juncao-para-fora')).toHaveAttribute('aria-expanded', 'true');

    expect(await estruturaDoTree(janela)).toEqual([]);
    expect(await violacoes(janela, ['aside[data-regiao="arvore"]'])).toEqual([]);
    // No topo também (as primeiras linhas: nomes com marcador e o que parece HTML).
    await listaDaArvore(janela).evaluate((l) => (l.scrollTop = 0));
    await expect(linhaDoRelativo(janela, 'caminho-longo')).toBeInViewport();
    expect(await estruturaDoTree(janela)).toEqual([]);
    expect(await violacoes(janela, ['aside[data-regiao="arvore"]'])).toEqual([]);

    // O menu de contexto aberto numa linha.
    await linhaDoRelativo(janela, 'caminho-longo').click({ button: 'right' });
    await expect(janela.getByRole('menu', { name: MENU_DO_ITEM })).toBeVisible();
    expect(await violacoes(janela, ['[role="menu"]', 'aside[data-regiao="arvore"]'])).toEqual([]);
    await janela.keyboard.press('Escape');
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('a pasta aberta é lida como expandida, no nível e na posição entre os irmãos, e a linha de estado como desabilitada', async () => {
  const projeto = await criarProjeto('basico');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    const src = linhaDoNome(janela, 'src');
    await src.click();
    // "src, expandido, nível 1, 4 de <n>" (Ábaco, Beta, linguagens, src, ...): o mesmo total dos irmãos do primeiro nível, e
    // o filho em "nível 2, 1 de 1".
    await expect(src).toHaveAttribute('aria-expanded', 'true');
    await expect(src).toHaveAttribute('aria-level', '1');
    await expect(src).toHaveAttribute('aria-posinset', '4');
    const irmaos = await linhaDoNome(janela, 'Ábaco').getAttribute('aria-setsize');
    expect(Number(irmaos)).toBeGreaterThan(6);
    await expect(src).toHaveAttribute('aria-setsize', irmaos!);
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toHaveAttribute('aria-level', '2');
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toHaveAttribute('aria-posinset', '1');
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toHaveAttribute('aria-setsize', '1');
    await expect(src).toHaveAccessibleName('src');
    const vazia = linhaDoNome(janela, 'vazia');
    await vazia.click();
    const estado = itensDaArvore(janela).filter({ hasText: 'Pasta vazia' });
    await expect(estado).toHaveAttribute('aria-disabled', 'true');
    await expect(estado).toHaveAttribute('aria-level', '2');
    await expect(estado).toHaveAttribute('aria-setsize', '1');
    expect(await estruturaDoTree(janela)).toEqual([]);
    expect(await violacoes(janela, ['aside[data-regiao="arvore"]'])).toEqual([]);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});
