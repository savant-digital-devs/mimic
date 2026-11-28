import { expect, test } from '@playwright/test';
import { botoesDeWorkspace, colunaDeWorkspaces, esperarPronto } from '../../apoio/projetos-na-interface';
import { redimensionarJanela } from '../../apoio/terminais-na-interface';
import { abrirComWorkspaces } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 11 (F-17, R-17.2, CA-17.8): em janela baixa o ícone do Mimic e o pé nunca saem; a lista de workspaces rola
// e mostra no mínimo 2 botões; os módulos que não cabem recolhem em "Mais módulos" antes de a lista ficar abaixo de 2.

test('CA-17.8: 800×500 com 9 módulos e 6 workspaces: pé inteiro, 2 visíveis com rolagem, "Mais módulos"', async () => {
  const aberto = await abrirComWorkspaces(
    Array.from({ length: 6 }, (_, i) => ({ id: `w${i + 1}`, nome: `W${i + 1}`, projetos: 1 })),
    'w1-p1',
  );
  const { janela, mimic } = aberto;
  try {
    // Os 9 módulos: os 7 de sempre e os 2 que pedem configuração (Banco e AWS), lembrados nesta máquina (protótipo, D-251).
    await janela.evaluate(() => localStorage.setItem('mimic.modulos.configurados', JSON.stringify(['banco', 'aws'])));
    await janela.reload();
    await esperarPronto(janela);
    await mimic.app.evaluate(({ BrowserWindow }) => {
      const j = BrowserWindow.getAllWindows()[0]!;
      if (j.isMaximized()) j.unmaximize();
    });
    // Como em largura-800.spec.ts: o tamanho da janela, conferido pela área do documento. Com a escala do Windows acima de 100 %,
    // o arredondamento para pixel de tela pode dar até 2 px CSS a mais: a altura nunca passa de 502.
    await redimensionarJanela(mimic, 800, 500);
    const sobra = () => janela.evaluate(() => [document.documentElement.clientWidth - 800, document.documentElement.clientHeight - 500]);
    await expect.poll(async () => (await sobra()).every((px) => px >= 0 && px <= 2)).toBe(true);

    const coluna = colunaDeWorkspaces(janela);
    await expect(botoesDeWorkspace(janela)).toHaveCount(6);
    const modulos = coluna.getByRole('toolbar', { name: 'Módulos' });
    const mais = modulos.getByRole('button', { name: 'Mais módulos' });
    await expect(mais).toBeVisible();

    const medidas = await coluna.evaluate((nav) => {
      const caixa = (e: Element) => e.getBoundingClientRect();
      const colunaCaixa = caixa(nav);
      const lista = nav.querySelector<HTMLElement>('ul')!;
      const listaCaixa = caixa(lista);
      const inteiroNaLista = [...lista.querySelectorAll('button[data-workspace-id]')].filter((b) => caixa(b).top >= listaCaixa.top - 0.5 && caixa(b).bottom <= listaCaixa.bottom + 0.5).length;
      const dentroDaJanela = (e: Element) => caixa(e).top >= 0 && caixa(e).bottom <= Math.min(window.innerHeight, colunaCaixa.bottom) + 0.5;
      const pe = [...nav.querySelectorAll('button[aria-label="Adicionar"], button[aria-label="Configurações"]')];
      return {
        rola: lista.scrollHeight > lista.clientHeight,
        inteiroNaLista,
        peInteiro: pe.length === 2 && pe.every(dentroDaJanela),
        iconeInteiro: dentroDaJanela(nav.querySelector('.coluna-de-workspaces__icone')!),
        modulosInteiros: [...nav.querySelectorAll('[role="toolbar"] button')].every(dentroDaJanela),
        aVista: nav.querySelectorAll('[role="toolbar"] button[data-modulo]').length,
      };
    });
    expect(medidas.rola).toBe(true);
    expect(medidas.inteiroNaLista).toBeGreaterThanOrEqual(2);
    expect(medidas.peInteiro).toBe(true);
    expect(medidas.iconeInteiro).toBe(true);
    expect(medidas.modulosInteiros).toBe(true);
    expect(medidas.aVista).toBeLessThan(9);

    // Os que não cabem estão no menu "Mais módulos": à vista e no menu, os 9, sem repetir.
    await mais.click();
    const menu = janela.getByRole('menu', { name: 'Mais módulos' });
    await expect(menu).toBeVisible();
    const noMenu = await menu.getByRole('menuitem').allTextContents();
    expect(medidas.aVista + noMenu.length).toBe(9);
    // Escolher um do menu abre o módulo.
    await menu.getByRole('menuitem').first().click();
    await expect(menu).toHaveCount(0);

    // A lista rola: o último workspace chega à vista.
    await botoesDeWorkspace(janela).nth(5).scrollIntoViewIfNeeded();
    await expect(botoesDeWorkspace(janela).nth(5)).toBeInViewport();

    // Janela alta de novo: todos os módulos voltam e o "Mais módulos" sai.
    await redimensionarJanela(mimic, 1280, 800);
    await expect(mais).toHaveCount(0);
    await expect(modulos.locator('button[data-modulo]')).toHaveCount(9);
  } finally {
    await aberto.limpar();
  }
});
