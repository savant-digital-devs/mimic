import { rm } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirDoPe, gravarWorkspaces, telaInicial } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { ativosNoPrincipal, menuDoWorkspace, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 14 (F-17, R-17.6, R-17.15, CA-17.18): reabrir o Mimic com o workspace vazio ativo volta a ele ("<nome> sem
// projetos"); fechar o último workspace (pelo menu do botão dele, com a confirmação única) leva à tela inicial, com o foco em
// "Abrir pasta…" ou no "+".

test('CA-17.18: último workspace fechado → tela inicial; reabrir volta ao vazio', async () => {
  const pastaDados = pastaTemporaria('mimic-workspace-vazio-');
  await gravarWorkspaces(pastaDados, [], null, [{ id: 'w1', nome: 'Casa', icone: 'pasta', cor: 'c3', tema: 'padrao' }]);
  let mimic = await abrirMimic({ pastaDados });
  try {
    const vazio = mimic.janela.getByRole('main', { name: 'Casa sem projetos' });
    await expect(vazio).toBeVisible();
    await expect(telaInicial(mimic.janela)).toHaveCount(0);

    // Reabrir: o workspace vazio continua o ativo, e a tela é a dele.
    await mimic.fechar();
    mimic = await abrirMimic({ pastaDados });
    const { janela } = mimic;
    await expect(janela.getByRole('main', { name: 'Casa sem projetos' })).toBeVisible();
    await expect(janela.getByRole('main', { name: 'Casa sem projetos' }).getByRole('button', { name: 'Abrir pasta…' })).toBeFocused();
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: null });

    // Fechar o último workspace: a confirmação (sem projetos, só o nome), e então a tela inicial.
    const menu = await menuDoWorkspace(janela, 'w1');
    await menu.getByRole('menuitem', { name: 'Fechar workspace' }).click();
    const pergunta = janela.getByRole('dialog', { name: 'Fechar o workspace Casa?' });
    await expect(pergunta).toBeVisible();
    await pergunta.getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(pergunta).toHaveCount(0);
    await expect(telaInicial(janela)).toBeVisible();
    await expect(telaInicial(janela).getByRole('heading', { name: 'Abra uma pasta para começar' })).toBeVisible();
    expect((await visaoNoPrincipal(janela)).workspaces).toEqual([]);
    // O foco vai ao "+" (não há workspace seguinte) ou fica com o "Abrir pasta…" da tela inicial; nunca no corpo da página.
    await expect.poll(() => janela.evaluate(() => document.activeElement !== document.body && document.activeElement !== null)).toBe(true);
    await expect(abrirDoPe(janela)).toBeVisible();
  } finally {
    await mimic.fechar();
    await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
