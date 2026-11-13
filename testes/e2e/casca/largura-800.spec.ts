import { expect, test, type Page } from '@playwright/test';
import { redimensionarJanela } from '../../apoio/terminais-na-interface';
import { abrirComDados, abrirComInterface, areaPrincipal, arvore, divisoria, interfaceGravada, ladoNaTela, opcaoDaVisao, regiaoComFoco } from '../../apoio/visoes';

// Plano 03, tarefa 12, passo 5 (I-11; R-06.5 sem o painel de contexto). Em 800 × 500 (a janela mínima), cada combinação
// de visão e árvore segue as linhas sem painel da tabela "Layout em 800 px" de docs/produto/tokens.md, sem rolagem
// horizontal. O painel de contexto é da fatia 11.

type Visao = 'editor' | 'terminal' | 'dividir';
const NOMES: Record<Visao, 'Editor' | 'Terminal' | 'Dividir'> = { editor: 'Editor', terminal: 'Terminal', dividir: 'Dividir' };

/** Linhas sem painel de tokens.md: visão e árvore pedida → árvore (px, ou null escondida), área principal, lados na tela. */
const TABELA: Array<{ visao: Visao; arvorePedida: boolean; arvore: number | null; area: number; lados: string[]; divisorias: number }> = [
  { visao: 'editor', arvorePedida: true, arvore: 214, area: 532, lados: ['editor'], divisorias: 0 },
  { visao: 'editor', arvorePedida: false, arvore: null, area: 746, lados: ['editor'], divisorias: 0 },
  { visao: 'terminal', arvorePedida: true, arvore: 214, area: 532, lados: ['terminal'], divisorias: 0 },
  { visao: 'terminal', arvorePedida: false, arvore: null, area: 746, lados: ['terminal'], divisorias: 0 },
  { visao: 'dividir', arvorePedida: true, arvore: null, area: 746, lados: ['editor', 'terminal'], divisorias: 1 },
  { visao: 'dividir', arvorePedida: false, arvore: null, area: 746, lados: ['editor', 'terminal'], divisorias: 1 },
];

const largura = (janela: Page, seletor: string) => janela.locator(seletor).evaluate((e) => Math.round(e.getBoundingClientRect().width));

/**
 * Largura da árvore na tela, ou `null` quando ela não aparece. Uma leitura só: contar e depois medir pelo locator travava
 * a espera quando a árvore saía entre as duas (o `evaluate` do locator espera o elemento voltar).
 */
async function larguraDaArvore(janela: Page): Promise<number | null> {
  return janela.evaluate(() => {
    const aside = document.querySelector('aside[data-regiao="arvore"]');
    return aside ? Math.round(aside.getBoundingClientRect().width) : null;
  });
}

async function ladosNaTela(janela: Page): Promise<string[]> {
  const naTela: string[] = [];
  for (const lado of ['editor', 'terminal'] as const) if (await ladoNaTela(janela, lado)) naTela.push(lado);
  return naTela;
}

/** Rolagem horizontal da janela e da área principal (as duas têm de ser 0). */
const rolagemHorizontal = (janela: Page) =>
  janela.evaluate(() => {
    const area = document.querySelector('main.area-principal')!;
    return [document.documentElement.scrollWidth - document.documentElement.clientWidth, area.scrollWidth - area.clientWidth];
  });

for (const linha of TABELA) {
  const caso = `${NOMES[linha.visao]}, árvore ${linha.arvorePedida ? 'pedida' : 'escondida'}`;

  test(`em 800 × 500 sem painel, ${caso}: segue a tabela de tokens.md, sem rolagem horizontal`, async () => {
    const arvorePorVisao = { editor: true, terminal: false, dividir: false, [linha.visao]: linha.arvorePedida };
    const { mimic, limpar } = await abrirComInterface({ visao: linha.visao, arvore: arvorePorVisao });
    const { janela } = mimic;
    try {
      await expect(opcaoDaVisao(janela, NOMES[linha.visao])).toHaveAttribute('aria-checked', 'true');
      await redimensionarJanela(mimic, 800, 500);
      await expect.poll(() => janela.evaluate(() => document.documentElement.clientWidth)).toBe(800);
      await expect(areaPrincipal(janela)).toBeVisible();

      await expect.poll(() => larguraDaArvore(janela)).toBe(linha.arvore);
      await expect.poll(() => largura(janela, 'main.area-principal')).toBe(linha.area);
      expect(await ladosNaTela(janela)).toEqual(linha.lados);
      await expect(divisoria(janela)).toHaveCount(linha.divisorias);
      expect(await rolagemHorizontal(janela)).toEqual([0, 0]);
      // A escolha gravada não muda por falta de espaço (a árvore se esconde sozinha e volta ao alargar).
      expect((await interfaceGravada(janela, 'p1')).arvore[linha.visao]).toBe(linha.arvorePedida);
    } finally {
      await limpar();
    }
  });
}

test('a árvore encolhe até 160 px antes de se esconder sozinha e volta ao alargar', async () => {
  const { mimic, limpar } = await abrirComInterface({ visao: 'dividir', arvore: { editor: true, terminal: false, dividir: true } });
  const { janela } = mimic;
  try {
    // Dividir precisa de 641 px: com 54 + 180 + 641 = 875, a árvore encolhe para 180.
    await redimensionarJanela(mimic, 875, 600);
    await expect.poll(() => janela.evaluate(() => document.documentElement.clientWidth)).toBe(875);
    await expect.poll(() => larguraDaArvore(janela)).toBe(180);
    // Abaixo de 54 + 160 + 641 = 855, some sozinha (a escolha gravada continua "visível").
    await redimensionarJanela(mimic, 850, 600);
    await expect.poll(() => larguraDaArvore(janela)).toBeNull();
    expect((await interfaceGravada(janela, 'p1')).arvore.dividir).toBe(true);
    // Ao alargar, volta inteira.
    await redimensionarJanela(mimic, 1000, 600);
    await expect.poll(() => larguraDaArvore(janela)).toBe(214);
  } finally {
    await limpar();
  }
});

test('em 800 px com escala de 150 %, Dividir mostra só o lado com foco e o seletor continua marcando Dividir', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await redimensionarJanela(mimic, 800, 500);
    await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.setZoomFactor(1.5));
    await expect.poll(() => janela.evaluate(() => document.documentElement.clientWidth)).toBeLessThanOrEqual(540);
    await opcaoDaVisao(janela, 'Dividir').click();
    await expect(opcaoDaVisao(janela, 'Dividir')).toHaveAttribute('aria-checked', 'true');
    expect(await ladosNaTela(janela)).toEqual(['editor']);
    await expect(divisoria(janela)).toHaveCount(0);
    // Ctrl+' troca o lado do foco: agora só o terminal aparece, e o seletor segue em Dividir.
    await janela.keyboard.press("Control+'");
    await expect.poll(() => ladosNaTela(janela)).toEqual(['terminal']);
    await expect(opcaoDaVisao(janela, 'Dividir')).toHaveAttribute('aria-checked', 'true');
    expect(await rolagemHorizontal(janela)).toEqual([0, 0]);
  } finally {
    await limpar();
  }
});

test('Ctrl+Shift+E com a árvore escondida por falta de largura leva o foco à visão na tela (R-06.9)', async () => {
  const { mimic, limpar } = await abrirComInterface({ visao: 'dividir', arvore: { editor: true, terminal: false, dividir: true } });
  const { janela } = mimic;
  try {
    await redimensionarJanela(mimic, 800, 500);
    await expect.poll(() => janela.evaluate(() => document.documentElement.clientWidth)).toBe(800);
    await expect(arvore(janela)).toHaveCount(0);
    await opcaoDaVisao(janela, 'Dividir').focus();
    await janela.keyboard.press('Control+Shift+KeyE');
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');
  } finally {
    await limpar();
  }
});
