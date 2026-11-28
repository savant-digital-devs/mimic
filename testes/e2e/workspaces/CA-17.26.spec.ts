import { expect, test } from '@playwright/test';
import { botaoDoWorkspace, seletoresAbertos } from '../../apoio/projetos-na-interface';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirComWorkspaces, menuDoWorkspace, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 14 (F-17, R-17.10, CA-17.26): as configurações do workspace (menu do botão dele → "Configurações do
// workspace"): trocar nome, ícone, cor e tema vale na hora, no principal e na coluna (nome falado, ícone, cor do bloco); a lista
// dos projetos; "Adicionar pasta…" adiciona um repositório ao workspace. A janela tingida pela cor e pelo tema do workspace ativo
// (data-tema, controles da janela) é da tarefa 15 do plano.

test('CA-17.26: nome, ícone, cor e tema valem na hora; Adicionar pasta…', async () => {
  const repositorio = await criarProjeto('basico');
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Casa', projetos: 1, nomes: ['api'], cor: 'c1' },
      { id: 'w2', nome: 'Trabalho', projetos: 1 },
    ],
    'w2-p1',
  );
  const { janela } = aberto;
  try {
    const botao = botaoDoWorkspace(janela, 'w1');
    const iconeAntes = await botao.locator('img').getAttribute('src');
    const menu = await menuDoWorkspace(janela, 'w1');
    await menu.getByRole('menuitem', { name: 'Configurações do workspace' }).click();
    const dialogo = janela.getByRole('dialog', { name: 'Configurações do workspace' });
    await expect(dialogo).toBeVisible();
    const nome = dialogo.getByRole('textbox', { name: /^Nome/ });
    await expect(nome).toBeFocused();
    await expect(nome).toHaveValue('Casa');
    await expect(dialogo.getByRole('list', { name: 'Projetos' }).getByRole('listitem')).toHaveCount(1);
    await expect(dialogo.getByRole('list', { name: 'Projetos' })).toContainText('api');

    // Nome: na hora, sem fechar o diálogo.
    await nome.fill('Lar');
    await expect.poll(async () => (await visaoNoPrincipal(janela)).workspaces.find((w) => w.id === 'w1')?.nome).toBe('Lar');
    await expect(botao).toHaveAccessibleName(/^Lar · 1 projeto/);

    // Ícone: outro da grade.
    await dialogo.getByRole('radiogroup', { name: 'Ícone' }).getByRole('radio').nth(3).click();
    await expect.poll(async () => (await visaoNoPrincipal(janela)).workspaces.find((w) => w.id === 'w1')?.icone).not.toBe('pasta');
    await expect.poll(() => botao.locator('img').getAttribute('src')).not.toBe(iconeAntes);

    // Cor: o bloco do botão na coluna.
    await dialogo.getByRole('radiogroup', { name: 'Cor' }).locator('[data-cor="c5"]').click();
    await expect(botao).toHaveAttribute('data-cor', 'c5');

    // Tema: Free, gravado no workspace.
    await dialogo.getByRole('radiogroup', { name: 'Tema' }).getByRole('radio', { name: /^Free/ }).click();
    await expect.poll(async () => (await visaoNoPrincipal(janela)).workspaces.find((w) => w.id === 'w1')?.tema).toBe('free');
    await expect(dialogo.getByRole('radiogroup', { name: 'Tema' }).getByRole('radio', { name: /^Free/ })).toHaveAttribute('aria-checked', 'true');

    // "Adicionar pasta…": o repositório entra neste workspace (não no ativo).
    const antes = await seletoresAbertos(janela);
    await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), repositorio.pasta);
    await dialogo.getByRole('button', { name: 'Adicionar pasta…' }).click();
    await expect.poll(() => seletoresAbertos(janela)).toBe(antes + 1);
    await expect(dialogo.getByRole('list', { name: 'Projetos' }).getByRole('listitem')).toHaveCount(2);
    const visao = await visaoNoPrincipal(janela);
    const novo = visao.projetos.find((p) => p.caminho.toLowerCase() === repositorio.pasta.toLowerCase());
    expect(novo?.workspaceId).toBe('w1');
    await expect(dialogo.getByRole('alert')).toHaveCount(0);

    // "Fechar": o foco volta ao botão do workspace.
    await dialogo.getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(dialogo).toHaveCount(0);
    await expect(botao).toBeFocused();
  } finally {
    await aberto.limpar();
    await repositorio.limpar();
  }
});
