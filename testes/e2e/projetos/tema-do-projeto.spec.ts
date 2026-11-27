import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirComProjetos, abrirConfiguracoes, dialogoDeConfiguracoes } from '../../apoio/configuracoes-do-projeto';

// D-292: o tema é por projeto, vale na hora (o <html> ganha data-tema e as superfícies e a fonte mudam), fica gravado na
// interface do projeto e volta ao reabrir o Mimic.

test('o tema do projeto muda a interface na hora e fica gravado (D-292)', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    let janela = aberto.janela;
    const fundoAntes = await janela.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await abrirConfiguracoes(janela, 0);
    const dialogo = dialogoDeConfiguracoes(janela);
    await expect(dialogo.getByRole('radio', { name: /^Padrão/ })).toHaveAttribute('aria-checked', 'true');

    await dialogo.getByRole('radio', { name: /^Trabalho/ }).click();
    await expect(dialogo.getByRole('radio', { name: /^Trabalho/ })).toHaveAttribute('aria-checked', 'true');
    await expect(janela.locator('html')).toHaveAttribute('data-tema', 'trabalho');
    const depois = await janela.evaluate(() => ({ fundo: getComputedStyle(document.body).backgroundColor, fonte: getComputedStyle(document.body).fontFamily }));
    expect(depois.fundo).not.toBe(fundoAntes);
    expect(depois.fonte).toContain('Segoe UI');

    // Gravado na interface do projeto, e de volta ao reabrir.
    await expect
      .poll(async () => {
        const bruto = JSON.parse(await readFile(join(aberto.pastaDados, 'dados', 'projetos.json'), 'utf8')) as { projetos: Array<{ interface?: { tema?: string } }> };
        return bruto.projetos[0]?.interface?.tema;
      })
      .toBe('trabalho');
    janela = await aberto.reabrir();
    await expect(janela.locator('html')).toHaveAttribute('data-tema', 'trabalho');

    // Padrão tira o atributo.
    await abrirConfiguracoes(janela, 0);
    await dialogoDeConfiguracoes(janela).getByRole('radio', { name: /^Padrão/ }).click();
    await expect(janela.locator('html')).not.toHaveAttribute('data-tema', /.+/);
  } finally {
    await aberto.limpar();
  }
});
