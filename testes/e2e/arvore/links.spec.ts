import { expect, test } from '@playwright/test';
import { FORA_DO_PROJETO_NA_ARVORE, MARCA_DE_LINK } from '../../../src/compartilhado/textos';
import { linhaDoRelativo, mostrarLinha, tipoDoIcone } from '../../apoio/arvore-na-interface';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, arvore, itensDaArvore } from '../../apoio/projetos-na-interface';

// R-02.10 e D-147 (fatia 03, dívida da D-143), sobre o projeto "hostil": a junção para dentro do projeto é pasta com a marca
// de link (`↗`, lida como "link") e abre o alvo; a junção para fora também tem a marca e, aberta, mostra "Fora do projeto" sem
// listar nada de fora (D-050); a junção que volta à raiz (ciclo) abre só um nível por vez.

test('junção para dentro mostra a marca de link e abre o conteúdo do alvo; junção para fora mostra "Fora do projeto" ao abrir', async () => {
  const projeto = await criarProjeto('hostil');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    await expect(itensDaArvore(janela).first()).toBeVisible();

    const dentro = await mostrarLinha(janela, 'juncao-para-dentro');
    await expect(dentro).toHaveAttribute('data-tipo', 'pasta');
    await expect(dentro).toHaveAttribute('aria-expanded', 'false');
    await expect(dentro.locator('.nd__link')).toHaveText('↗');
    await expect(dentro.locator('.nd__link')).toHaveAttribute('aria-hidden', 'true');
    await expect(dentro).toHaveAccessibleName(`juncao-para-dentro ${MARCA_DE_LINK}`);
    expect(await tipoDoIcone(dentro)).toBe('pasta');
    await dentro.click();
    await expect(dentro).toHaveAttribute('aria-expanded', 'true');
    await expect(linhaDoRelativo(janela, 'juncao-para-dentro\\dentro.txt')).toBeVisible();
    // A pasta comum ao lado não tem a marca.
    await expect((await mostrarLinha(janela, 'alvo-interno')).locator('.nd__link')).toHaveCount(0);

    const fora = await mostrarLinha(janela, 'juncao-para-fora');
    await expect(fora.locator('.nd__link')).toHaveText('↗');
    await expect(fora).toHaveAttribute('aria-expanded', 'false');
    await fora.click();
    await expect(fora).toHaveAttribute('aria-expanded', 'true');
    const estado = arvore(janela).getByRole('treeitem', { name: FORA_DO_PROJETO_NA_ARVORE, exact: true });
    await expect(estado).toBeVisible();
    await expect(estado).toHaveAttribute('aria-disabled', 'true');
    await expect(estado).toHaveAttribute('aria-level', '2');
    // Nada de fora foi listado.
    await expect(linhaDoRelativo(janela, 'juncao-para-fora\\de-fora.txt')).toHaveCount(0);
    await expect(arvore(janela).getByText('de-fora.txt')).toHaveCount(0);

    // Fechar e abrir de novo lê de novo e mostra o mesmo estado.
    await fora.click();
    await expect(estado).toHaveCount(0);
    await fora.click();
    await expect(estado).toBeVisible();
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('a junção que volta à raiz do projeto (ciclo) abre um nível por vez, com a marca de link', async () => {
  const projeto = await criarProjeto('hostil');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    const ciclo = await mostrarLinha(janela, 'ciclo');
    await ciclo.click();
    const volta = linhaDoRelativo(janela, 'ciclo\\volta');
    await expect(volta).toBeVisible();
    await expect(volta.locator('.nd__link')).toHaveText('↗');
    await expect(volta).toHaveAttribute('aria-expanded', 'false');
    await volta.click();
    // Dentro da volta, o conteúdo da raiz, um nível só: a própria `ciclo` aparece fechada lá dentro.
    await expect(linhaDoRelativo(janela, 'ciclo\\volta\\ciclo')).toHaveAttribute('aria-expanded', 'false');
    await expect(linhaDoRelativo(janela, 'ciclo\\volta\\ciclo')).toHaveAttribute('aria-level', '3');
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});
