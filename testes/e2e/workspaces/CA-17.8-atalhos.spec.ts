import { expect, test } from '@playwright/test';
import { botaoDoWorkspace } from '../../apoio/projetos-na-interface';
import { argumentosParaPrograma, criarTerminal, esperarPonte, mostrar, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 11 (F-17, R-17.1, R-17.5, CA-17.8): Ctrl+1 a Ctrl+9 ativam o 1º ao 9º workspace, e o principal ativa nele o
// último projeto ativo; vale também com o foco no terminal (teclas-do-mimic.ts deixa Ctrl+dígito passar ao Mimic).

test('CA-17.8 @terminal: Ctrl+2 ativa o segundo no último projeto, também com foco no terminal', async () => {
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Hiperbanco', projetos: 1 },
      // O último ativo do segundo é o terceiro projeto dele, não o primeiro.
      { id: 'w2', nome: 'Casa', projetos: 3, ultimo: 2 },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    await expect(botaoDoWorkspace(janela, 'w1')).toHaveAttribute('aria-current', 'true');
    await expect(botaoDoWorkspace(janela, 'w2')).toHaveAttribute('aria-keyshortcuts', 'Control+2');

    // Com o foco no corpo da janela.
    await janela.keyboard.press('Control+2');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w2-p3' });
    await expect(botaoDoWorkspace(janela, 'w2')).toHaveAttribute('aria-current', 'true');
    await janela.keyboard.press('Control+1');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p1' });

    // Com o foco no terminal do projeto ativo.
    await esperarPonte(janela);
    const terminalId = await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'eco.mjs'));
    await mostrar(janela, terminalId);
    const entrada = janela.locator(`#painel-do-terminal-${terminalId} textarea`);
    await entrada.focus();
    await expect(entrada).toBeFocused();
    await janela.keyboard.press('Control+2');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w2-p3' });

    // Ctrl+3 sem terceiro workspace não faz nada.
    await janela.keyboard.press('Control+3');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w2-p3' });
  } finally {
    await aberto.limpar();
  }
});
