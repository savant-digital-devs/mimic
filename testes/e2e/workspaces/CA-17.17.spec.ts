import { expect, test } from '@playwright/test';
import { ativarProjetoPeloSeletor, botaoDoWorkspace } from '../../apoio/projetos-na-interface';
import { argumentosParaPrograma, criarTerminal, esperarPonte, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal, menuDoWorkspace, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 14 (F-17, R-17.15, CA-17.17): fechar um workspace com uma aba suja (num projeto) e um terminal em execução
// (no outro) mostra uma confirmação só, "Fechar o workspace <nome> e os N projetos dele?", com as pendências de F-14 dos dois;
// cancelar não fecha nada; confirmar fecha o workspace e todos os projetos dele. O salvamento automático vem desligado, para a aba
// ficar suja. Guardar o workspace fechado e reabri-lo pela raiz (resto de CA-17.17) não está nesta parte (D-313).

test('CA-17.17 @terminal: confirmação única com aba suja e terminal em execução; cancelar não fecha', async () => {
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Casa', projetos: 2, nomes: ['api', 'web'] },
      { id: 'w2', nome: 'Trabalho', projetos: 1 },
    ],
    'w1-p1',
    {},
    { configuracoes: { versaoEsquema: 2, salvamentoAutomatico: false, tamanhoFonte: 14, icones: {} } },
  );
  const { janela } = aberto;
  try {
    // Uma aba suja em "api".
    await janela.getByRole('treeitem', { name: /alfa\.txt/ }).dblclick();
    const editor = janela.locator('[data-regiao="editor"] .cm-content');
    await editor.click();
    await janela.keyboard.type('mudança não salva ');
    await expect(janela.locator('[data-regiao="abas-do-editor"] [role="tab"][aria-selected="true"]')).toHaveAccessibleName(/alfa\.txt/);

    // Um terminal em execução em "web".
    await ativarProjetoPeloSeletor(janela, 'web');
    await esperarPonte(janela);
    await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'dorme.mjs', 600_000));
    await janela.keyboard.press('Control+2');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w2-p1' });
    await expect(botaoDoWorkspace(janela, 'w1')).toHaveAttribute('data-execucao', '1', { timeout: 30_000 });

    // Uma confirmação só, com as duas pendências; cancelar não fecha nada.
    let menu = await menuDoWorkspace(janela, 'w1');
    await menu.getByRole('menuitem', { name: 'Fechar workspace' }).click();
    const pergunta = janela.getByRole('dialog', { name: 'Fechar o workspace Casa e os 2 projetos dele?' });
    await expect(pergunta).toBeVisible();
    await expect(janela.getByRole('dialog')).toHaveCount(1);
    await expect(pergunta.locator('[data-pendencia="arquivo"]')).toHaveCount(1);
    await expect(pergunta.locator('[data-pendencia="arquivo"]')).toContainText('alfa.txt');
    await expect(pergunta.locator('[data-pendencia="terminal"]')).toHaveCount(1);
    await pergunta.getByRole('button', { name: 'Cancelar' }).click();
    await expect(pergunta).toHaveCount(0);
    await expect(janela.getByRole('dialog')).toHaveCount(0);
    const depoisDoCancelar = await visaoNoPrincipal(janela);
    expect(depoisDoCancelar.workspaces.map((w) => w.id)).toEqual(['w1', 'w2']);
    expect(depoisDoCancelar.workspaces[0]!.projetoIds).toEqual(['w1-p1', 'w1-p2']);
    await expect(botaoDoWorkspace(janela, 'w1')).toHaveAttribute('data-execucao', '1');

    // Confirmar ("Fechar sem salvar"): o workspace e os dois projetos saem numa vez; o foco vai ao workspace seguinte.
    menu = await menuDoWorkspace(janela, 'w1');
    await menu.getByRole('menuitem', { name: 'Fechar workspace' }).click();
    await expect(pergunta).toBeVisible();
    await expect(janela.getByRole('dialog')).toHaveCount(1);
    await pergunta.getByRole('button', { name: 'Fechar sem salvar' }).click();
    await expect(pergunta).toHaveCount(0);
    await expect.poll(async () => (await visaoNoPrincipal(janela)).workspaces.map((w) => w.id)).toEqual(['w2']);
    const depois = await visaoNoPrincipal(janela);
    expect(depois.projetos.map((p) => p.id)).toEqual(['w2-p1']);
    await expect(botaoDoWorkspace(janela, 'w2')).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});
