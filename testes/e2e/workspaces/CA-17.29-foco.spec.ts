import { expect, test } from '@playwright/test';
import { botaoDoWorkspace, botoesDeWorkspace, colunaDeWorkspaces } from '../../apoio/projetos-na-interface';
import { abrirComWorkspaces } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 11 (F-17, R-17.15, CA-17.29, parte do foco): fechado o workspace com o foco no botão dele, o foco vai ao
// botão do workspace seguinte, ou ao "+" do pé quando não há seguinte. O fechamento aqui vai direto ao canal
// `workspaces.fechar` (o que a confirmação única faz depois do "Fechar", tarefa 14).

async function fechar(janela: import('@playwright/test').Page, workspaceId: string): Promise<void> {
  const resposta = await janela.evaluate((id) => window.mimic.workspaces.fechar({ workspaceId: id }), workspaceId);
  expect(resposta.ok).toBe(true);
}

test('CA-17.29: depois de fechar um workspace o foco vai ao seguinte', async () => {
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Hiperbanco', projetos: 1 },
      { id: 'w2', nome: 'Casa', projetos: 1 },
      { id: 'w3', nome: 'Labs', projetos: 1 },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    await expect(botoesDeWorkspace(janela)).toHaveCount(3);
    await botaoDoWorkspace(janela, 'w2').focus();
    await fechar(janela, 'w2');
    await expect(botoesDeWorkspace(janela)).toHaveCount(2);
    await expect(botaoDoWorkspace(janela, 'w3')).toBeFocused();

    // O último da coluna: sem seguinte, o foco vai ao "+".
    await fechar(janela, 'w3');
    await expect(botoesDeWorkspace(janela)).toHaveCount(1);
    await expect(colunaDeWorkspaces(janela).getByRole('button', { name: 'Adicionar' })).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});
