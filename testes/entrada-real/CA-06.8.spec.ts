import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../apoio/abrir-mimic';
import { areaDaBarra, barraDeTitulo, diferencaDeRetangulos, estadoDaJanela, retanguloDaJanela } from '../apoio/barra-de-titulo';
import { centrosDosControles, EntradaRecusada, entradaDoSistema, exigirEntradaRealLiberada, type Ponto } from '../apoio/entrada-do-sistema';

// Plano 03, tarefa 10, passo 3 (grupo entrada-real: só no verificar:entrega, máquina ociosa, um teste por vez). Mouse de
// verdade por SendInput sobre os controles do sistema (titleBarOverlay) e a faixa livre da barra de título. Antes de cada
// entrada, o apoio confere que a janela do Mimic está em primeiro plano e sob o ponto; senão lança sem clicar.

// Sem MIMIC_ENTRADA_REAL=1 o grupo falha antes de abrir o Mimic (trava redundante com a do playwright.config.ts).
test.beforeAll(() => exigirEntradaRealLiberada());

const LARGURA = 1100;
const ALTURA = 700;

/** Abre o Mimic numa janela normal (não maximizada), num tamanho conhecido, e a traz para a frente. */
async function abrirNormal(): Promise<MimicAberto> {
  const mimic = await abrirMimic();
  await expect(barraDeTitulo(mimic.janela)).toBeVisible();
  await mimic.app.evaluate(({ BrowserWindow }, [l, a]) => {
    const j = BrowserWindow.getAllWindows()[0]!;
    if (j.isMaximized()) j.unmaximize();
    j.setBounds({ x: 120, y: 80, width: l!, height: a! });
  }, [LARGURA, ALTURA]);
  await entradaDoSistema(mimic.app).trazerParaFrente();
  return mimic;
}

/** Um ponto no meio da faixa livre de arrasto da barra de título, em px CSS da página. */
async function pontoDaFaixa(mimic: MimicAberto): Promise<Ponto> {
  const caixa = (await barraDeTitulo(mimic.janela).locator('[data-parte="arrasto"]').boundingBox())!;
  expect(caixa.width).toBeGreaterThanOrEqual(48);
  return { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
}

const controles = async (mimic: MimicAberto) => centrosDosControles(await areaDaBarra(mimic.janela));

test('CA-06.8: clicar em minimizar minimiza a janela', async () => {
  const mimic = await abrirNormal();
  try {
    const entrada = entradaDoSistema(mimic.app);
    await entrada.clicar((await controles(mimic)).minimizar);
    await expect.poll(async () => (await estadoDaJanela(mimic)).minimizada).toBe(true);
    // Restaurar pela API: a janela volta visível e normal.
    await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.restore());
    await expect.poll(async () => estadoDaJanela(mimic)).toEqual({ minimizada: false, maximizada: false, visivel: true });
  } finally {
    await mimic.fechar();
  }
});

test('CA-06.8: clicar em maximizar maximiza e clicar de novo restaura', async () => {
  const mimic = await abrirNormal();
  try {
    const entrada = entradaDoSistema(mimic.app);
    const antes = await retanguloDaJanela(mimic);
    await entrada.clicar((await controles(mimic)).maximizar);
    await expect.poll(async () => (await estadoDaJanela(mimic)).maximizada).toBe(true);
    // Maximizada, os controles mudaram de lugar: recalcula antes de clicar de novo.
    await entrada.trazerParaFrente();
    await entrada.clicar((await controles(mimic)).maximizar);
    await expect.poll(async () => (await estadoDaJanela(mimic)).maximizada).toBe(false);
    expect(diferencaDeRetangulos(await retanguloDaJanela(mimic), antes), 'a janela mudou de lugar ou de tamanho').toBeLessThanOrEqual(1);
  } finally {
    await mimic.fechar();
  }
});

test('CA-06.8: arrastar a faixa livre 200 px para a direita move a janela 200 px', async () => {
  const mimic = await abrirNormal();
  try {
    const entrada = entradaDoSistema(mimic.app);
    const antes = await retanguloDaJanela(mimic);
    const de = await pontoDaFaixa(mimic);
    await entrada.arrastar(de, { x: de.x + 200, y: de.y });
    await expect.poll(async () => (await retanguloDaJanela(mimic)).x - antes.x).toBeGreaterThanOrEqual(196);
    const depois = await retanguloDaJanela(mimic);
    expect(Math.abs(depois.x - antes.x - 200)).toBeLessThanOrEqual(4);
    expect(Math.abs(depois.y - antes.y)).toBeLessThanOrEqual(4);
    expect((await estadoDaJanela(mimic)).maximizada).toBe(false);
  } finally {
    await mimic.fechar();
  }
});

test('CA-06.8: duplo clique na faixa livre maximiza e de novo restaura', async () => {
  const mimic = await abrirNormal();
  try {
    const entrada = entradaDoSistema(mimic.app);
    const antes = await retanguloDaJanela(mimic);
    await entrada.duploClique(await pontoDaFaixa(mimic));
    await expect.poll(async () => (await estadoDaJanela(mimic)).maximizada).toBe(true);
    await entrada.trazerParaFrente();
    await entrada.duploClique(await pontoDaFaixa(mimic));
    await expect.poll(async () => (await estadoDaJanela(mimic)).maximizada).toBe(false);
    expect(diferencaDeRetangulos(await retanguloDaJanela(mimic), antes), 'a janela mudou de lugar ou de tamanho').toBeLessThanOrEqual(1);
  } finally {
    await mimic.fechar();
  }
});

test('com outra janela na frente, a entrada real lança e nada é clicado', async () => {
  const mimic = await abrirNormal();
  try {
    const entrada = entradaDoSistema(mimic.app);
    const { minimizar } = await controles(mimic);
    const faixa = await pontoDaFaixa(mimic);
    const antes = await retanguloDaJanela(mimic);
    // Uma janela de teste, sem conteúdo, posta na frente do Mimic, cobrindo a barra de título.
    await mimic.app.evaluate(({ BrowserWindow }, r) => {
      const outra = new BrowserWindow({ x: r.x, y: r.y, width: r.width, height: 200, show: false, frame: false, alwaysOnTop: true, title: 'janela-de-teste' });
      (globalThis as { __janelaDeTeste?: Electron.BrowserWindow }).__janelaDeTeste = outra;
      outra.show();
      outra.focus();
    }, antes);
    try {
      await expect(entrada.clicar(minimizar)).rejects.toBeInstanceOf(EntradaRecusada);
      await expect(entrada.duploClique(faixa)).rejects.toBeInstanceOf(EntradaRecusada);
      await expect(entrada.arrastar(faixa, { x: faixa.x + 200, y: faixa.y })).rejects.toBeInstanceOf(EntradaRecusada);
      // Nada foi clicado: a janela do Mimic não minimizou, não maximizou e não se moveu.
      expect(await estadoDaJanela(mimic)).toEqual({ minimizada: false, maximizada: false, visivel: true });
      expect(diferencaDeRetangulos(await retanguloDaJanela(mimic), antes), 'a janela mudou de lugar ou de tamanho').toBeLessThanOrEqual(1);
    } finally {
      await mimic.app.evaluate(() => (globalThis as { __janelaDeTeste?: Electron.BrowserWindow }).__janelaDeTeste?.destroy());
    }
  } finally {
    await mimic.fechar();
  }
});
