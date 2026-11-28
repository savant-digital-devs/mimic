import { rmSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { NOVO_TERMINAL_SEM_TERMINAL } from '../../../src/compartilhado/textos';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { argumentosParaPrograma, criarTerminal, esperarPonte, mostrar, PASTA_DOS_PROGRAMAS, redimensionarJanela, texto } from '../../apoio/terminais-na-interface';
import { abrirComDados, areaPrincipal, divisoria, doisQuadros, interfaceGravada, lado, ladoNaTela, opcaoDaVisao, regiaoComFoco, seletorDeVisao } from '../../apoio/visoes';

// Plano 03, tarefa 12, passo 2 (cláusulas antecipadas de CA-06.9, CA-D.2 e CA-D.3). O seletor de visão fica na barra de
// título; a área principal mostra Editor ou Terminal na área toda, ou Dividir com a divisória (D-074). A visão e a divisória
// mudam na tela na hora e são gravadas em segundo plano (D-108); a divisória é gravada como fração (M-5).

const larguraDoEditor = (janela: Page) => lado(janela, 'editor').evaluate((e) => Math.round(e.getBoundingClientRect().width));
const larguraDaArea = (janela: Page) => areaPrincipal(janela).evaluate((e) => Math.round(e.getBoundingClientRect().width));
const valorDaDivisoria = async (janela: Page) => Number(await divisoria(janela).getAttribute('aria-valuenow'));

async function escolher(janela: Page, nome: 'Editor' | 'Terminal' | 'Dividir'): Promise<void> {
  await opcaoDaVisao(janela, nome).click();
  await expect(opcaoDaVisao(janela, nome)).toHaveAttribute('aria-checked', 'true');
}

test('CA-06.9: o seletor troca as três visões; em Editor e em Terminal só uma aparece e em Dividir as duas', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await expect(seletorDeVisao(janela)).toBeVisible();
    await expect(seletorDeVisao(janela).getByRole('radio')).toHaveText(['Editor', 'Terminal', 'Dividir']);
    // O padrão do projeto é Editor (dados gerados): só o editor, sem divisória.
    await expect(opcaoDaVisao(janela, 'Editor')).toHaveAttribute('aria-checked', 'true');
    expect([await ladoNaTela(janela, 'editor'), await ladoNaTela(janela, 'terminal')]).toEqual([true, false]);
    await expect(divisoria(janela)).toHaveCount(0);

    await escolher(janela, 'Terminal');
    expect([await ladoNaTela(janela, 'editor'), await ladoNaTela(janela, 'terminal')]).toEqual([false, true]);
    // Sem terminal, o botão com o texto de R-05.1 (D-065): nenhum terminal é criado sozinho.
    await expect(lado(janela, 'terminal')).toContainText(NOVO_TERMINAL_SEM_TERMINAL);
    await expect(lado(janela, 'terminal').getByRole('button', { name: NOVO_TERMINAL_SEM_TERMINAL })).toHaveCount(1);
    // A visão escondida é inert (R-06.13): nada nela recebe o foco.
    expect(await lado(janela, 'editor').evaluate((e) => e.hasAttribute('inert'))).toBe(true);

    await escolher(janela, 'Dividir');
    expect([await ladoNaTela(janela, 'editor'), await ladoNaTela(janela, 'terminal')]).toEqual([true, true]);
    await expect(divisoria(janela)).toBeVisible();
    // Editor à esquerda, terminal à direita.
    const [esquerda, direita] = await Promise.all([lado(janela, 'editor').boundingBox(), lado(janela, 'terminal').boundingBox()]);
    expect(esquerda!.x + esquerda!.width).toBeLessThanOrEqual(direita!.x + 1);

    // Setas no grupo também trocam (R-06.15), e o foco fica no seletor.
    await opcaoDaVisao(janela, 'Dividir').focus();
    await janela.keyboard.press('ArrowRight');
    await expect(opcaoDaVisao(janela, 'Editor')).toHaveAttribute('aria-checked', 'true');
    await expect(opcaoDaVisao(janela, 'Editor')).toBeFocused();
    await janela.keyboard.press('ArrowLeft');
    await expect(opcaoDaVisao(janela, 'Dividir')).toHaveAttribute('aria-checked', 'true');
    // Só a escolhida está na tabulação; o segundo sinal além da cor é o peso 600.
    await expect(seletorDeVisao(janela).locator('[tabindex="0"]')).toHaveText('Dividir');
    expect(await opcaoDaVisao(janela, 'Dividir').evaluate((e) => getComputedStyle(e).fontWeight)).toBe('600');

    // Gravada em segundo plano (D-108).
    await expect.poll(async () => (await interfaceGravada(janela, 'p1')).visao).toBe('dividir');
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await limpar();
  }
});

test('CA-06.9: a divisória de Dividir se move por arrasto e por teclado', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await redimensionarJanela(mimic, 1400, 800);
    await escolher(janela, 'Dividir');
    const antes = await larguraDoEditor(janela);
    expect(await valorDaDivisoria(janela)).toBe(antes);

    // Arrasto: a posição muda durante o arrasto e é gravada ao soltar.
    const caixa = (await divisoria(janela).boundingBox())!;
    const y = caixa.y + caixa.height / 2;
    await janela.mouse.move(caixa.x + caixa.width / 2, y);
    await janela.mouse.down();
    await janela.mouse.move(caixa.x + caixa.width / 2 + 60, y, { steps: 6 });
    await expect.poll(() => larguraDoEditor(janela)).toBe(antes + 60);
    await janela.mouse.up();
    await expect.poll(async () => (await interfaceGravada(janela, 'p1')).divisoria).toBeCloseTo((antes + 60) / (await larguraDaArea(janela)), 2);

    // Teclado: a divisória focada anda com as setas e grava a cada tecla.
    await divisoria(janela).focus();
    await janela.keyboard.press('ArrowLeft');
    await expect.poll(() => larguraDoEditor(janela)).toBe(antes + 60 - 16);
    await expect.poll(async () => (await interfaceGravada(janela, 'p1')).divisoria).toBeCloseTo((antes + 44) / (await larguraDaArea(janela)), 2);
  } finally {
    await limpar();
  }
});

test('CA-D.2: setas movem a divisória em passos de 16 px, Home e End vão aos limites de 320 px e duplo clique divide ao meio', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await redimensionarJanela(mimic, 1400, 800);
    await escolher(janela, 'Dividir');
    await divisoria(janela).focus();
    const area = await larguraDaArea(janela);
    const inicio = await valorDaDivisoria(janela);

    await janela.keyboard.press('ArrowRight');
    await expect.poll(() => valorDaDivisoria(janela)).toBe(inicio + 16);
    await janela.keyboard.press('ArrowRight');
    await expect.poll(() => valorDaDivisoria(janela)).toBe(inicio + 32);
    await janela.keyboard.press('ArrowLeft');
    await expect.poll(() => valorDaDivisoria(janela)).toBe(inicio + 16);
    expect(await larguraDoEditor(janela)).toBe(inicio + 16);

    await janela.keyboard.press('Home');
    await expect.poll(() => larguraDoEditor(janela)).toBe(320);
    // No limite, a seta não move.
    await janela.keyboard.press('ArrowLeft');
    await doisQuadros(janela);
    expect(await larguraDoEditor(janela)).toBe(320);

    await janela.keyboard.press('End');
    // O terminal fica com 320 px: a área menos o editor e a linha de 1 px.
    await expect.poll(() => larguraDoEditor(janela)).toBe(area - 1 - 320);
    const terminal = await lado(janela, 'terminal').evaluate((e) => Math.round(e.getBoundingClientRect().width));
    expect(terminal).toBe(320);

    await divisoria(janela).dblclick();
    await expect.poll(() => larguraDoEditor(janela)).toBe(Math.round(area / 2));
    // Duplo clique restaura o padrão (a metade, gravada como null).
    await expect.poll(async () => (await interfaceGravada(janela, 'p1')).divisoria).toBeNull();
  } finally {
    await limpar();
  }
});

test('CA-06.9: trocar de projeto e voltar mantém a visão de cada um', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    // X (p1) em Terminal; Y (p2) em Editor.
    await escolher(janela, 'Terminal');
    await janela.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p2' }));
    await expect(janela).toHaveTitle('Blog — Mimic Labs');
    await expect(opcaoDaVisao(janela, 'Editor')).toHaveAttribute('aria-checked', 'true');
    expect(await ladoNaTela(janela, 'editor')).toBe(true);

    await janela.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p1' }));
    await expect(janela).toHaveTitle('Loja — Mimic Labs');
    await expect(opcaoDaVisao(janela, 'Terminal')).toHaveAttribute('aria-checked', 'true');
    expect([await ladoNaTela(janela, 'editor'), await ladoNaTela(janela, 'terminal')]).toEqual([false, true]);

    await janela.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p2' }));
    await expect(janela).toHaveTitle('Blog — Mimic Labs');
    await expect(opcaoDaVisao(janela, 'Editor')).toHaveAttribute('aria-checked', 'true');
  } finally {
    await limpar();
  }
});

test('CA-D.3: reabrir o Mimic mantém visão, árvore por visão e divisória de cada projeto', async () => {
  test.setTimeout(120_000);
  const primeiro = await abrirComDados('3-projetos');
  const { pastaDados, pastas } = primeiro;
  /** O Mimic aberto agora (o primeiro, depois o reaberto): o `finally` fecha só ele. */
  let aberto: MimicAberto = primeiro.mimic;
  try {
    const janela = primeiro.mimic.janela;
    await redimensionarJanela(primeiro.mimic, 1400, 800);
    // p1: Dividir, árvore ligada em Dividir (Ctrl+Shift+B; o padrão é escondida) e divisória no limite da direita.
    await escolher(janela, 'Dividir');
    await janela.keyboard.press('Control+Shift+KeyB');
    await expect(janela.getByRole('complementary', { name: 'Árvore de arquivos' })).toBeVisible();
    await divisoria(janela).focus();
    await janela.keyboard.press('End');
    // Espera as duas gravações (a árvore e a divisória do End), que chegam em qualquer ordem.
    await expect
      .poll(async () => {
        const gravada = await interfaceGravada(janela, 'p1');
        return gravada.arvore.dividir && gravada.divisoria !== null;
      })
      .toBe(true);
    const gravadaP1 = await interfaceGravada(janela, 'p1');
    expect(gravadaP1.visao).toBe('dividir');
    expect(gravadaP1.divisoria).not.toBeNull();
    // p2: Terminal.
    await janela.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p2' }));
    await expect(janela).toHaveTitle('Blog — Mimic Labs');
    await escolher(janela, 'Terminal');
    await expect.poll(async () => (await interfaceGravada(janela, 'p2')).visao).toBe('terminal');
    await janela.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p1' }));
    await expect(janela).toHaveTitle('Loja — Mimic Labs');
    await primeiro.mimic.fechar();

    const segundo = await abrirMimic({ pastaDados });
    aberto = segundo;
    const outra = segundo.janela;
    await redimensionarJanela(segundo, 1400, 800);
    await expect(outra).toHaveTitle('Loja — Mimic Labs');
    await expect(opcaoDaVisao(outra, 'Dividir')).toHaveAttribute('aria-checked', 'true');
    await expect(outra.getByRole('complementary', { name: 'Árvore de arquivos' })).toBeVisible();
    expect(await interfaceGravada(outra, 'p1')).toEqual(gravadaP1);
    // A divisória gravada no limite da direita volta no limite (o terminal com 320 px).
    await expect.poll(() => lado(outra, 'terminal').evaluate((e) => Math.round(e.getBoundingClientRect().width))).toBe(320);
    await outra.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p2' }));
    await expect(opcaoDaVisao(outra, 'Terminal')).toHaveAttribute('aria-checked', 'true');
    // Em Terminal a árvore segue o padrão daquela visão (escondida).
    await expect(outra.getByRole('complementary', { name: 'Árvore de arquivos' })).toHaveCount(0);
  } finally {
    await aberto.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    for (const pasta of pastas) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('CA-D.3: reabrir com outra largura de janela mantém a proporção da divisória dentro dos limites', async () => {
  test.setTimeout(120_000);
  const primeiro = await abrirComDados('3-projetos');
  const { pastaDados, pastas } = primeiro;
  let aberto: MimicAberto = primeiro.mimic;
  try {
    const janela = primeiro.mimic.janela;
    await redimensionarJanela(primeiro.mimic, 1600, 800);
    await escolher(janela, 'Dividir');
    await divisoria(janela).focus();
    for (let i = 0; i < 10; i++) await janela.keyboard.press('ArrowRight');
    await expect.poll(async () => (await interfaceGravada(janela, 'p1')).divisoria).not.toBeNull();
    await doisQuadros(janela);
    const fracao = (await interfaceGravada(janela, 'p1')).divisoria!;
    await primeiro.mimic.fechar();

    const segundo = await abrirMimic({ pastaDados });
    aberto = segundo;
    const outra = segundo.janela;
    // Mais estreita: a mesma proporção, dentro dos limites de 320 px de cada lado.
    await redimensionarJanela(segundo, 1200, 800);
    await expect(opcaoDaVisao(outra, 'Dividir')).toHaveAttribute('aria-checked', 'true');
    await expect
      .poll(async () => {
        const area = await larguraDaArea(outra);
        const esperado = Math.min(area - 321, Math.max(320, Math.round(fracao * area)));
        return (await larguraDoEditor(outra)) - esperado;
      })
      .toBe(0);
    // Estreita ao ponto de o limite valer: o terminal fica com 320 px, nunca menos.
    await redimensionarJanela(segundo, 800, 600);
    await expect.poll(() => lado(outra, 'terminal').evaluate((e) => Math.round(e.getBoundingClientRect().width))).toBeGreaterThanOrEqual(320);
    expect((await interfaceGravada(outra, 'p1')).divisoria).toBe(fracao);
  } finally {
    await aberto.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    for (const pasta of pastas) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('digitar logo depois de trocar de visão vai para o elemento que apareceu (R-06.13)', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await esperarPonte(janela);
    const id = await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'eco.mjs'));
    await mostrar(janela, id);
    await escolher(janela, 'Editor');
    await lado(janela, 'editor').locator('[data-foco="editor"]').focus();

    // Ctrl+' troca para Terminal e o texto digitado em seguida chega ao programa.
    await janela.keyboard.press("Control+'");
    await expect(opcaoDaVisao(janela, 'Terminal')).toHaveAttribute('aria-checked', 'true');
    await janela.keyboard.type('ola-visao');
    await janela.keyboard.press('Enter');
    await expect.poll(() => texto(janela, id)).toContain('eco:ola-visao');
    expect(await regiaoComFoco(janela)).toBe('terminal');

    // E de volta: o foco vai ao editor, nunca à visão escondida.
    await janela.keyboard.press("Control+'");
    await expect(opcaoDaVisao(janela, 'Editor')).toHaveAttribute('aria-checked', 'true');
    await expect.poll(() => regiaoComFoco(janela)).toBe('editor');
  } finally {
    await limpar();
  }
});
