import { expect, test } from '@playwright/test';
import { barraDeTitulo } from '../../apoio/barra-de-titulo';
import { arvore, opcoesDoSeletor } from '../../apoio/projetos-na-interface';
import { argumentosParaPrograma, criarTerminal, esperarPonte, mostrar, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 12 (F-17, R-17.4, R-05.14 alterada, CA-17.9): Ctrl+Shift+O abre o seletor de projetos de qualquer lugar,
// também com o foco no terminal (a tecla não vai ao programa). Com a árvore na tela, abre o do explorador; com a árvore
// escondida, abre flutuando sob a barra de título. Esc fecha e devolve o foco a quem o tinha.

const flutuante = (janela: import('@playwright/test').Page) => janela.locator('.seletor-de-projetos--flutuante');

test('CA-17.9 @terminal: Ctrl+Shift+O com foco no terminal e com a árvore escondida abre o flutuante', async () => {
  const aberto = await abrirComWorkspaces([{ id: 'w1', nome: 'Hiperbanco', projetos: 2 }], 'w1-p1');
  const { janela } = aberto;
  try {
    await esperarPonte(janela);
    const terminalId = await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'eco.mjs'));
    await mostrar(janela, terminalId);
    const entrada = janela.locator(`#painel-do-terminal-${terminalId} textarea`);
    await entrada.focus();
    await expect(entrada).toBeFocused();

    // Na visão Terminal a árvore começa escondida: Ctrl+Shift+O abre flutuando sob a barra de título, com a lista e o foco nele.
    await expect(arvore(janela)).toHaveCount(0);
    await janela.keyboard.press('Control+Shift+O');
    await expect(flutuante(janela)).toBeVisible();
    await expect(opcoesDoSeletor(janela)).toHaveCount(2);
    await expect(flutuante(janela).locator('[role="combobox"][data-foco="seletor-de-projetos"]')).toBeFocused();
    const fundoDaBarra = await barraDeTitulo(janela).evaluate((b) => b.getBoundingClientRect().bottom);
    const topo = await flutuante(janela).evaluate((f) => f.getBoundingClientRect().top);
    expect(topo).toBeGreaterThanOrEqual(fundoDaBarra - 1);
    expect(topo).toBeLessThan(fundoDaBarra + 40);
    // Esc fecha o flutuante e devolve o foco ao terminal.
    await janela.keyboard.press('Escape');
    await expect(flutuante(janela)).toHaveCount(0);
    await expect(entrada).toBeFocused();

    // Árvore na tela (Ctrl+Shift+B com o foco no terminal): abre o seletor do explorador; Esc devolve o foco ao terminal.
    await janela.keyboard.press('Control+Shift+B');
    await expect(arvore(janela)).toHaveCount(1);
    await entrada.focus();
    await janela.keyboard.press('Control+Shift+O');
    await expect(opcoesDoSeletor(janela)).toHaveCount(2);
    await expect(flutuante(janela)).toHaveCount(0);
    await expect(arvore(janela).locator('[role="combobox"][data-foco="seletor-de-projetos"]')).toBeFocused();
    await janela.keyboard.press('Escape');
    await expect(opcoesDoSeletor(janela)).toHaveCount(0);
    await expect(entrada).toBeFocused();

    // Árvore escondida de novo: o flutuante, e escolher pelo teclado; o segundo projeto fica ativo e o flutuante some.
    await janela.keyboard.press('Control+Shift+B');
    await expect(arvore(janela)).toHaveCount(0);
    await entrada.focus();
    await janela.keyboard.press('Control+Shift+O');
    await expect(flutuante(janela)).toBeVisible();
    await expect(opcoesDoSeletor(janela)).toHaveCount(2);
    await janela.keyboard.press('End');
    await janela.keyboard.press('Enter');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p2' });
    await expect(flutuante(janela)).toHaveCount(0);
  } finally {
    await aberto.limpar();
  }
});
