import { expect, test } from '@playwright/test';
import { barraDeTitulo } from '../../apoio/barra-de-titulo';
import { abrirComProjetos, abrirConfiguracoes, campoDoNome, nomeNoPrincipal, projetosNoDisco } from '../../apoio/configuracoes-do-projeto';
import { projetosDaBarra, seletorDeProjetos } from '../../apoio/projetos-na-interface';

// Plano 03, tarefa 13 (F-07, R-07.3): o nome de exibição trocado nas configurações do projeto. Reescrito no plano 18a, tarefa 17
// (R-01.5 alterada por F-17): os ícones com as iniciais saíram da coluna; o nome aparece no seletor de projetos (R-17.4) e na
// barra de título (R-17.3).

test('CA-07.1: trocar o nome para "Loja" muda o seletor de projetos e a barra de título, e o nome continua depois de reabrir o Mimic', async () => {
  const aberto = await abrirComProjetos([{ nome: 'ordena', cor: 'c2' }]);
  try {
    let janela = aberto.janela;
    await expect(seletorDeProjetos(janela)).toContainText('ordena');
    await abrirConfiguracoes(janela, 0);
    await campoDoNome(janela).fill('Loja');
    await campoDoNome(janela).press('Enter');

    await expect(seletorDeProjetos(janela)).toContainText('Loja');
    await expect(barraDeTitulo(janela).locator('[data-parte="projeto"]')).toHaveText('Loja');
    await expect(janela).toHaveTitle('Loja — Mimic Labs');
    await expect.poll(() => nomeNoPrincipal(janela)).toBe('Loja');
    await expect.poll(async () => (await projetosNoDisco(aberto.pastaDados))[0]?.nomeExibicao).toBe('Loja');

    janela = await aberto.reabrir();
    await expect(seletorDeProjetos(janela)).toContainText('Loja');
    await expect(barraDeTitulo(janela).locator('[data-parte="projeto"]')).toHaveText('Loja');
    expect(await projetosDaBarra(janela)).toEqual([{ iniciais: '', nome: 'Loja', cor: 'c2', ativo: true, estado: 'disponivel' }]);
  } finally {
    await aberto.limpar();
  }
});
