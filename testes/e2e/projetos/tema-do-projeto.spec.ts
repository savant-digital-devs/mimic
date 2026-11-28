import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirComProjetos, abrirConfiguracoes, dialogoDeConfiguracoes } from '../../apoio/configuracoes-do-projeto';
import { menuDoWorkspace, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// D-292 alterada por F-17 (R-17.16, R-07.3): o tema sai das configurações do projeto e passa a ser do workspace. Escolhido nas
// configurações do workspace, vale na hora (o <html> ganha data-tema e as superfícies e a fonte mudam), fica gravado no
// workspace e volta ao reabrir o Mimic.

test('o tema é do workspace: sai das configurações do projeto, muda a interface na hora e fica gravado (R-17.16)', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    let janela = aberto.janela;
    const fundoAntes = await janela.evaluate(() => getComputedStyle(document.body).backgroundColor);

    // Nas configurações do projeto não há mais tema.
    await abrirConfiguracoes(janela, 0);
    const doProjeto = dialogoDeConfiguracoes(janela);
    await expect(doProjeto).toBeVisible();
    await expect(doProjeto.getByRole('radio', { name: /^Trabalho/ })).toHaveCount(0);
    await janela.keyboard.press('Escape');
    await expect(doProjeto).toHaveCount(0);

    // Nas configurações do workspace, o tema vale na hora para a janela.
    const workspaceId = (await visaoNoPrincipal(janela)).workspaceAtivoId!;
    const menu = await menuDoWorkspace(janela, workspaceId);
    await menu.getByRole('menuitem', { name: 'Configurações do workspace' }).click();
    const doWorkspace = janela.getByRole('dialog', { name: 'Configurações do workspace' });
    await doWorkspace.getByRole('radiogroup', { name: 'Tema' }).getByRole('radio', { name: /^Trabalho/ }).click();
    await expect(janela.locator('html')).toHaveAttribute('data-tema', 'trabalho');
    const depois = await janela.evaluate(() => ({ fundo: getComputedStyle(document.body).backgroundColor, fonte: getComputedStyle(document.body).fontFamily }));
    expect(depois.fundo).not.toBe(fundoAntes);
    expect(depois.fonte).toContain('Segoe UI');

    // Gravado no workspace, e de volta ao reabrir.
    await expect
      .poll(async () => {
        const bruto = JSON.parse(await readFile(join(aberto.pastaDados, 'dados', 'projetos.json'), 'utf8')) as { workspaces: Array<{ id: string; tema?: string }> };
        return bruto.workspaces.find((w) => w.id === workspaceId)?.tema;
      })
      .toBe('trabalho');
    janela = await aberto.reabrir();
    await expect(janela.locator('html')).toHaveAttribute('data-tema', 'trabalho');
  } finally {
    await aberto.limpar();
  }
});
