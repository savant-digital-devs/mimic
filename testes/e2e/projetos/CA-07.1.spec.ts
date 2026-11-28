import { expect, test } from '@playwright/test';
import { barraDeTitulo } from '../../apoio/barra-de-titulo';
import { abrirComProjetos, abrirConfiguracoes, campoDoNome, iconesDaBarra, nomeNoPrincipal, projetosNoDisco } from '../../apoio/configuracoes-do-projeto';

// Plano 03, tarefa 13 (F-07, R-07.3): o nome de exibição trocado nas configurações do projeto.

test('CA-07.1: trocar o nome para "Loja" muda o ícone para "LO" e a barra de título, e o nome continua depois de reabrir o Mimic', async () => {
  const aberto = await abrirComProjetos([{ nome: 'ordena', cor: 'c2' }]);
  try {
    let janela = aberto.janela;
    await expect(iconesDaBarra(janela).nth(0)).toHaveText('OR');
    await abrirConfiguracoes(janela, 0);
    await campoDoNome(janela).fill('Loja');
    await campoDoNome(janela).press('Enter');

    await expect(iconesDaBarra(janela).nth(0)).toHaveText('LO');
    await expect(barraDeTitulo(janela).locator('[data-parte="projeto"]')).toHaveText('Loja');
    await expect(janela).toHaveTitle('Loja — Mimic Labs');
    await expect.poll(() => nomeNoPrincipal(janela)).toBe('Loja');
    await expect.poll(async () => (await projetosNoDisco(aberto.pastaDados))[0]?.nomeExibicao).toBe('Loja');

    janela = await aberto.reabrir();
    await expect(iconesDaBarra(janela).nth(0)).toHaveText('LO');
    await expect(barraDeTitulo(janela).locator('[data-parte="projeto"]')).toHaveText('Loja');
    await expect(iconesDaBarra(janela).nth(0)).toHaveAccessibleName(`Loja (${aberto.pastas[0]})`);
  } finally {
    await aberto.limpar();
  }
});
