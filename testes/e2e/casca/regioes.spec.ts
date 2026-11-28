import { expect, test, type Page } from '@playwright/test';
import { TOKENS } from '../../../src/compartilhado/estilo/tokens';
import { hexDe } from '../../apoio/barra-de-titulo';
import { colunaDeWorkspaces, seletorDeProjetos } from '../../apoio/projetos-na-interface';
import { argumentosParaPrograma, criarTerminal, esperarPonte, mostrar, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';
import { abrirComDados, arvore, doisQuadros, interfaceGravada, opcaoDaVisao, regiaoComFoco } from '../../apoio/visoes';

// Plano 03, tarefa 12, passo 3 (cláusula antecipada de CA-D.4; R-06.8, R-06.9, R-06.13, R-06.15), com a coluna de workspaces
// e o seletor de projetos da F-17 e o seletor de visão na barra de status (D-254). Regiões e foco só com o teclado: F6 e
// Shift+F6 percorrem as regiões na ordem da janela, a partir da barra de título; Ctrl+Shift+E, B e J e
// Ctrl+' movem o foco junto com a visão e a árvore; trocar de projeto devolve o foco ao lugar em que ele estava.

/** Anel duplo do elemento com foco (R-06.16): contorno claro `--foco` de 2 px e sombra escura `--foco-interno`. */
async function anelDoFoco(janela: Page): Promise<{ contorno: string; largura: string; estilo: string; sombra: string }> {
  return janela.evaluate(() => {
    const estilo = getComputedStyle(document.activeElement!);
    return { contorno: estilo.outlineColor, largura: estilo.outlineWidth, estilo: estilo.outlineStyle, sombra: estilo.boxShadow };
  });
}

/** As cores `rgb(...)` dentro de um valor de `box-shadow`, em hexadecimal. */
const coresDaSombra = (sombra: string): string[] => (sombra.match(/rgba?\([^)]*\)/g) ?? []).map(hexDe);

async function conferirAnel(janela: Page, onde: string): Promise<void> {
  expect(await janela.evaluate(() => document.activeElement !== document.body && document.activeElement !== null), `${onde}: foco no body`).toBe(true);
  const anel = await anelDoFoco(janela);
  expect(anel.estilo, onde).toBe('solid');
  expect(anel.largura, onde).toBe('2px');
  expect(hexDe(anel.contorno), onde).toBe(TOKENS['--foco']);
  expect(coresDaSombra(anel.sombra), onde).toContain(TOKENS['--foco-interno']);
}

test('CA-D.4: só com o teclado, F6 percorre barra de título, coluna de workspaces, explorador (com o seletor de projetos), área visível e barra de status, com o anel de foco', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await expect(arvore(janela).getByRole('treeitem').first()).toBeVisible();
    // F-17 (R-17.1, R-17.4): a região "barra-de-projetos" é a coluna de workspaces; D-254: o seletor de visão fica na barra de
    // status, a última região do F6.
    const ordem = ['barra-de-titulo', 'barra-de-projetos', 'arvore', 'editor', 'barra-de-status'];
    for (const esperada of [...ordem, ordem[0]!]) {
      await janela.keyboard.press('F6');
      await expect.poll(() => regiaoComFoco(janela)).toBe(esperada);
      await conferirAnel(janela, `F6 até ${esperada}`);
    }
    // Na coluna, o foco entra pelo botão do workspace ativo.
    await janela.keyboard.press('F6');
    await expect(colunaDeWorkspaces(janela).locator('[aria-current="true"]')).toBeFocused();
    // Shift+F6 dá a volta: da barra de título à barra de status (onde fica o seletor de visão, D-254).
    await janela.keyboard.press('Shift+F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('barra-de-titulo');
    await janela.keyboard.press('Shift+F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('barra-de-status');
    await expect(janela.getByRole('contentinfo', { name: 'Barra de status' }).getByRole('radiogroup', { name: 'Visão' })).toBeVisible();

    // Shift+F6 percorre ao contrário, dando a volta.
    for (const esperada of ['editor', 'arvore', 'barra-de-projetos', 'barra-de-titulo', 'barra-de-status']) {
      await janela.keyboard.press('Shift+F6');
      await expect.poll(() => regiaoComFoco(janela)).toBe(esperada);
      await conferirAnel(janela, `Shift+F6 até ${esperada}`);
    }

    // O seletor de projetos (R-17.4) é do explorador: com o foco nele, F6 vai à área visível e Shift+F6 à coluna.
    await seletorDeProjetos(janela).focus();
    expect(await regiaoComFoco(janela)).toBe('arvore');
    await janela.keyboard.press('F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');
    await seletorDeProjetos(janela).focus();
    await janela.keyboard.press('Shift+F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('barra-de-projetos');

    // Com a árvore escondida, F6 pula da coluna de workspaces para a área visível.
    await janela.keyboard.press('Control+Shift+KeyB');
    await expect(arvore(janela)).toHaveCount(0);
    await janela.keyboard.press('Shift+F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('barra-de-titulo');
    await janela.keyboard.press('F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('barra-de-projetos');
    await janela.keyboard.press('F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');
  } finally {
    await limpar();
  }
});

test('Ctrl+Shift+E foca a árvore, mostrando-a quando estava escondida na visão', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    // Em Terminal a árvore começa escondida (padrão do projeto).
    await opcaoDaVisao(janela, 'Terminal').click();
    await expect(arvore(janela)).toHaveCount(0);
    await janela.keyboard.press('Control+Shift+KeyE');
    await expect(arvore(janela)).toBeVisible();
    await expect.poll(() => regiaoComFoco(janela)).toBe('arvore');
    await conferirAnel(janela, 'Ctrl+Shift+E');
    await expect.poll(async () => (await interfaceGravada(janela, 'p1')).arvore.terminal).toBe(true);
    // Só a visão Terminal mudou: em Editor a árvore continua como estava.
    expect((await interfaceGravada(janela, 'p1')).arvore.editor).toBe(true);
  } finally {
    await limpar();
  }
});

test('Ctrl+Shift+B com o foco na árvore esconde a árvore e o foco vai para a área visível', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await janela.keyboard.press('Control+Shift+KeyE');
    await expect.poll(() => regiaoComFoco(janela)).toBe('arvore');
    await janela.keyboard.press('Control+Shift+KeyB');
    await expect(arvore(janela)).toHaveCount(0);
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');
    await janela.keyboard.press('Control+Shift+KeyB');
    await expect(arvore(janela)).toBeVisible();
  } finally {
    await limpar();
  }
});

test('Ctrl+Shift+J duas vezes volta a Editor com o foco nele', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    // Até o editor pelo teclado: F6 da barra de título passa pela coluna de workspaces e pelo explorador.
    for (let i = 0; i < 4; i++) await janela.keyboard.press('F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');

    await janela.keyboard.press('Control+Shift+KeyJ');
    await expect(opcaoDaVisao(janela, 'Dividir')).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');

    await janela.keyboard.press('Control+Shift+KeyJ');
    await expect(opcaoDaVisao(janela, 'Editor')).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');
    await conferirAnel(janela, 'depois de Ctrl+Shift+J duas vezes');
  } finally {
    await limpar();
  }
});

test('trocar de X (foco na árvore) para Y e voltar devolve o foco à árvore de X, no mesmo item (R-06.9)', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await janela.keyboard.press('Control+Shift+KeyE');
    await expect.poll(() => regiaoComFoco(janela)).toBe('arvore');
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('ArrowDown');
    const item = await janela.evaluate(() => (document.activeElement as HTMLElement).dataset['foco']);
    expect(item).toMatch(/^item:/);

    // Y (p2): o foco vai para o editor de Y.
    await janela.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p2' }));
    await expect(janela).toHaveTitle('Blog — Mimic Labs');
    await janela.locator('main [data-regiao="editor"] [data-foco="editor"]').focus();
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');

    // De volta a X: árvore, no item em que estava.
    await janela.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p1' }));
    await expect(janela).toHaveTitle('Loja — Mimic Labs');
    await expect.poll(() => janela.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset['foco'] ?? null)).toBe(item);
    // E de novo a Y: o editor de Y.
    await janela.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p2' }));
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');
  } finally {
    await limpar();
  }
});

test('com o foco no terminal, F6 e Ctrl+\' são do Mimic e não vão ao programa (R-05.14)', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await esperarPonte(janela);
    const id = await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'eco.mjs'));
    await mostrar(janela, id);
    await janela.locator('main [data-regiao="terminal"] .xterm-helper-textarea').waitFor({ state: 'attached' });
    await janela.locator('main [data-regiao="terminal"] .xterm-helper-textarea').focus();
    expect(await regiaoComFoco(janela)).toBe('terminal');

    // Do terminal (a última da área), F6 vai à barra de status (D-254) e Shift+F6 volta a ele.
    await janela.keyboard.press('F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('barra-de-status');
    await janela.keyboard.press('Shift+F6');
    await expect.poll(() => regiaoComFoco(janela)).toBe('terminal');
    await janela.keyboard.press("Control+'");
    await expect(opcaoDaVisao(janela, 'Editor')).toHaveAttribute('aria-checked', 'true');
    await doisQuadros(janela);
    expect(await regiaoComFoco(janela)).toBe('editor');
  } finally {
    await limpar();
  }
});
