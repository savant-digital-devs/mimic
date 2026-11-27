import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { montarProjetosJson } from '../../apoio/dados-do-mimic';
import { pastaTemporaria } from '../../apoio/temporaria';

// D-274 e D-276: a pesquisa global abre sobre a janela inteira, como o Spotlight, por Ctrl+Shift+F de qualquer lugar e pela
// lupa da barra de arquivos, com o resto da janela desfocado.

let mimic: MimicAberto;
let base: string;

test.beforeAll(async () => {
  base = pastaTemporaria('mimic-pesquisa-');
  const pasta = join(base, 'loja');
  mkdirSync(join(pasta, 'src'), { recursive: true });
  writeFileSync(join(pasta, 'src', 'carrinho.ts'), 'export const totalDoCarrinho = 1;\n');
  writeFileSync(join(pasta, 'leia.md'), '# Loja\n');
  const pastaDados = join(base, 'dados');
  mkdirSync(join(pastaDados, 'dados'), { recursive: true });
  writeFileSync(join(pastaDados, 'dados', 'projetos.json'), JSON.stringify(montarProjetosJson([{ id: 'p-loja', nomeExibicao: 'Loja', cor: 'c1', pasta }], 'p-loja'), null, 2));
  mimic = await abrirMimic({ pastaDados });
});

test.afterAll(async () => {
  await mimic?.fechar();
  rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const pesquisa = (janela: Page) => janela.locator('dialog.pesquisa');

async function fechar(janela: Page) {
  await janela.keyboard.press('Escape');
  await expect(pesquisa(janela)).toBeHidden();
}

test('Ctrl+Shift+F abre a pesquisa com a árvore em foco', async () => {
  const { janela } = mimic;
  await janela.getByRole('treeitem', { name: /leia\.md/ }).click();
  await janela.keyboard.press('Control+Shift+F');
  await expect(pesquisa(janela), 'árvore').toBeVisible();
  await fechar(janela);
});

test('a lupa da barra de arquivos abre a pesquisa', async () => {
  const { janela } = mimic;
  await janela.getByRole('button', { name: /pesquisar/i }).first().click();
  await expect(pesquisa(janela), 'lupa').toBeVisible();
  await fechar(janela);
});

test('Ctrl+Shift+F abre a pesquisa com o foco no editor, sem digitar no arquivo', async () => {
  const { janela } = mimic;
  await janela.getByRole('treeitem', { name: /leia\.md/ }).dblclick();
  await janela.locator('.cm-content').first().click();
  await janela.keyboard.press('Control+Shift+F');
  await expect(pesquisa(janela)).toBeVisible();
  await janela.screenshot({ path: join('saida', 'relatorios', 'pesquisa-global.png') });
  await janela.keyboard.press('Escape');
  await expect(janela.locator('.cm-content').first()).toHaveText('# Loja');
});

test('Ctrl+Shift+F abre a pesquisa com outro módulo na tela', async () => {
  const { janela } = mimic;
  await janela.getByRole('button', { name: /^Skills/ }).click();
  await janela.keyboard.press('Control+Shift+F');
  await expect(pesquisa(janela), 'módulo Skills').toBeVisible();
  await fechar(janela);
});

test('Ctrl+P abre a mesma pesquisa sobre a janela (D-286)', async () => {
  const { janela } = mimic;
  await janela.getByRole('button', { name: /^Arquivos/ }).click();
  await janela.getByRole('treeitem', { name: /leia\.md/ }).click();
  await janela.keyboard.press('Control+P');
  await expect(pesquisa(janela), 'Ctrl+P').toBeVisible();
  await fechar(janela);
});

test('o clique na barra do centro do título abre a pesquisa (D-286)', async () => {
  const { janela } = mimic;
  await janela.locator('[data-parte="centro"]').click();
  await expect(pesquisa(janela)).toBeVisible();
  await janela.getByRole('textbox').last().fill('carrinho');
  await expect(pesquisa(janela).getByText('carrinho.ts').first()).toBeVisible();
  await janela.waitForTimeout(500);
  await janela.screenshot({ path: join('saida', 'relatorios', 'pesquisa-pela-barra.png') });
  await janela.keyboard.press('Escape');
  await expect(janela.getByRole('textbox').last()).toHaveValue('');
  await janela.keyboard.press('Escape');
  await expect(pesquisa(janela)).toBeHidden();
});
