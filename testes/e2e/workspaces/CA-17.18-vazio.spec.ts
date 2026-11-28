import { expect, test } from '@playwright/test';
import { menuDoProjeto } from '../../apoio/projetos-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal, dialogoAdicionarA, escolherSemConfirmar } from '../../apoio/workspaces-na-interface';
import { criarProjeto } from '../../apoio/projeto-de-teste';

// Plano 18a, tarefa 14 (F-17, R-17.5, R-17.6, CA-17.18): fechar o último projeto de um workspace o deixa vazio e ativo: a área
// principal mostra "<nome> sem projetos" com "Abrir pasta…" (com o foco), sem barra de status; "Abrir pasta…" pergunta "Adicionar
// a" com ele pré-selecionado.

test('CA-17.18: último projeto fechado → vazio', async () => {
  const outra = await criarProjeto('basico');
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Casa', projetos: 1, nomes: ['api'] },
      { id: 'w2', nome: 'Trabalho', projetos: 1 },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    const menu = await menuDoProjeto(janela, 'api');
    await menu.getByRole('menuitem', { name: 'Fechar projeto' }).click();

    const vazio = janela.getByRole('main', { name: 'Casa sem projetos' });
    await expect(vazio).toBeVisible();
    await expect(vazio.getByRole('heading', { name: 'Casa sem projetos' })).toBeVisible();
    await expect(vazio.getByRole('button', { name: 'Abrir pasta…' })).toBeFocused();
    await expect(janela.getByRole('contentinfo', { name: 'Barra de status' })).toHaveCount(0);
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: null });
    await expect(janela.getByRole('main', { name: 'Tela inicial' })).toHaveCount(0);

    // "Abrir pasta…" do workspace vazio: "Adicionar a" com ele marcado.
    await escolherSemConfirmar(janela, outra.pasta);
    const dialogo = dialogoAdicionarA(janela);
    await dialogo.waitFor();
    await expect(dialogo.getByRole('radio', { name: 'Casa' })).toBeChecked();
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialogo).toHaveCount(0);
    await expect(vazio).toBeVisible();
  } finally {
    await aberto.limpar();
    await outra.limpar();
  }
});
