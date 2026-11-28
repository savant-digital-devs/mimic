import { expect, test } from '@playwright/test';
import { botaoDoWorkspace } from '../../apoio/projetos-na-interface';
import { argumentosParaPrograma, criarTerminal, esperarPonte, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 11 (F-17, R-17.17, CA-17.12, parte da coluna): o botão do workspace mostra o indicador de terminal em
// execução (D-047) quando algum projeto dele que não é o ativo tem um terminal em execução, com a contagem na dica e no nome
// falado. O seletor, a aba e a barra de status da mesma cláusula são das tarefas 12 e 16.

const INDICADOR = '1 projeto com terminal em execução';

test('CA-17.12 @terminal: indicador de execução no botão', async () => {
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Hiperbanco', projetos: 1 },
      { id: 'w2', nome: 'Casa', projetos: 1 },
    ],
    'w2-p1',
  );
  const { janela } = aberto;
  try {
    // Um programa que fica rodando num terminal do projeto de Casa (o ativo agora).
    await esperarPonte(janela);
    await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'dorme.mjs', 600_000));
    // Enquanto o projeto é o ativo, o botão do workspace dele não mostra o indicador (R-17.17).
    await expect(botaoDoWorkspace(janela, 'w2')).not.toHaveAttribute('data-execucao', /.*/);

    // Outro workspace ativo: o botão de Casa ganha o triângulo e o texto, com a contagem; o de Hiperbanco, nada.
    await janela.keyboard.press('Control+1');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p1' });
    const casa = botaoDoWorkspace(janela, 'w2');
    await expect(casa).toHaveAttribute('data-execucao', '1', { timeout: 30_000 });
    await expect(casa.locator('[data-marca="em-execucao"]')).toHaveCount(1);
    await expect(casa).toHaveAccessibleName(`Casa · 1 projeto · Ctrl+2, ${INDICADOR}`);
    // Enter troca de workspace (não abre menu): o botão não se anuncia como botão de menu.
    await expect(casa).not.toHaveAttribute('aria-haspopup', /.*/);
    await casa.hover();
    await expect(casa.locator('xpath=..').getByRole('tooltip')).toContainText(INDICADOR);
    await expect(botaoDoWorkspace(janela, 'w1')).not.toHaveAttribute('data-execucao', /.*/);
    await expect(botaoDoWorkspace(janela, 'w1').locator('[data-marca="em-execucao"]')).toHaveCount(0);

    // De volta a Casa: o projeto com o terminal é o ativo, e o indicador sai.
    await janela.keyboard.press('Control+2');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w2-p1' });
    await expect(casa).not.toHaveAttribute('data-execucao', /.*/);
  } finally {
    await aberto.limpar();
  }
});
