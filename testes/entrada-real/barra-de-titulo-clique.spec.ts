import { expect, test } from '@playwright/test';
import { abrirComProjetos, barraDeTitulo, diferencaDeRetangulos, estadoDaJanela, regiaoDeArrasto, retanguloDaJanela } from '../apoio/barra-de-titulo';
import { entradaDoSistema, exigirEntradaRealLiberada } from '../apoio/entrada-do-sistema';

// Plano 03, tarefa 10, passo 4 (grupo entrada-real; auditoria M-6, cláusula antecipada de CA-D.4). O seletor de visão
// fica na barra de título, que arrasta a janela: o clique de verdade nele troca a visão sem mover a janela. O seletor é da
// tarefa 12; o projeto ativo vem do serviço e dos canais de projetos (tarefas 7 e 8).

// Sem MIMIC_ENTRADA_REAL=1 o grupo falha antes de abrir o Mimic (trava redundante com a do playwright.config.ts).
test.beforeAll(() => exigirEntradaRealLiberada());

test('CA-D.4: clicar em "Terminal" no seletor troca a visão e a janela não se move', async () => {
  const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c1', visao: 'editor' }]);
  try {
    const { janela, app } = mimic;
    await app.evaluate(({ BrowserWindow }) => {
      const j = BrowserWindow.getAllWindows()[0]!;
      if (j.isMaximized()) j.unmaximize();
      j.setBounds({ x: 140, y: 90, width: 1100, height: 700 });
    });
    const seletor = barraDeTitulo(janela).getByRole('radiogroup');
    const terminal = seletor.getByRole('radio', { name: 'Terminal' });
    await expect(terminal).toBeVisible();
    await expect(seletor.getByRole('radio', { name: 'Editor' })).toHaveAttribute('aria-checked', 'true');
    expect(await regiaoDeArrasto(terminal)).toBe('no-drag');

    const entrada = entradaDoSistema(app);
    await entrada.trazerParaFrente();
    const antes = await retanguloDaJanela(mimic);
    const caixa = (await terminal.boundingBox())!;
    await entrada.clicar({ x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 });

    await expect(terminal).toHaveAttribute('aria-checked', 'true');
    // Espera um pouco além do clique: um arrasto começado pelo sistema moveria a janela depois do botão solto.
    await janela.waitForTimeout(300);
    expect(diferencaDeRetangulos(await retanguloDaJanela(mimic), antes), 'a janela mudou de lugar ou de tamanho').toBeLessThanOrEqual(1);
    expect((await estadoDaJanela(mimic)).maximizada).toBe(false);
  } finally {
    await limpar();
  }
});
