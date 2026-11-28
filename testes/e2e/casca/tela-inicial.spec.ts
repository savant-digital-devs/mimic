import { rmSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { ABRA_UMA_PASTA, LISTA_REINICIADA, MOTIVO_RAIZ_DE_DISCO } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarDadosDoMimic } from '../../apoio/dados-do-mimic';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 9, passo 4 (M4: tempos por page.clock). A tela inicial é o que aparece sem workspace nenhum; "Abrir pasta…"
// (R-17.6, antes "Abrir projeto") chama `projetos.abrir` (tarefa 8), e o seletor de pasta é o substituto de teste
// (window.mimicTeste.sistema). Reescrito no plano 18a, tarefa 17: no pé da coluna ficam o "+" ("Adicionar", com "Novo
// workspace…" e "Abrir pasta…", Ctrl+O) e "Configurações" (R-17.1).

const telaInicial = (janela: Page) => janela.getByRole('main', { name: 'Tela inicial' });
const botaoDaTela = (janela: Page) => telaInicial(janela).getByRole('button', { name: 'Abrir pasta…' });
const coluna = (janela: Page) => janela.getByRole('navigation', { name: 'Workspaces' });
const botaoDaBarra = (janela: Page) => coluna(janela).getByRole('button', { name: 'Adicionar' });
const seletoresAbertos = async (janela: Page) => (await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao === 'escolherPasta').length;

/**
 * Instala o relógio falso na página já carregada e o para. Sem recarregar: só os temporizadores criados depois daqui
 * (indicador de 200 ms, prazo do aviso) são falsos, e cada teste dispara a sua ação só depois de o relógio parar.
 */
async function relogioParado(janela: Page): Promise<void> {
  await expect(botaoDaTela(janela)).toBeVisible();
  await janela.clock.install();
  const agora = await janela.evaluate(() => Date.now());
  await janela.clock.pauseAt(agora + 1_000);
}

test('sem dados: ícone, "Abra uma pasta para começar" e "Abrir pasta…" com o atalho; sem árvore, área principal nem barra de status', async () => {
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    const tela = telaInicial(janela);
    await expect(tela).toBeVisible();
    const icone = tela.locator('img.tela-inicial__icone');
    await expect(icone).toBeVisible();
    // M-1: o ícone é recursos/icone/mimic.svg servido pelo pacote ('self'), carregado de verdade, nunca um data:.
    expect(await icone.evaluate((img: HTMLImageElement) => new URL(img.currentSrc).protocol)).toBe('app:');
    expect(await icone.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(tela.getByRole('heading', { name: ABRA_UMA_PASTA })).toBeVisible();
    await expect(botaoDaTela(janela)).toBeVisible();
    await expect(botaoDaTela(janela)).toHaveAttribute('aria-keyshortcuts', 'Control+O');
    await expect(tela.locator('kbd')).toHaveText('Ctrl O');
    // D-104: sem projeto, o foco fica em "Abrir pasta…".
    await expect(botaoDaTela(janela)).toBeFocused();

    await expect(janela.getByRole('complementary', { name: 'Árvore de arquivos' })).toHaveCount(0);
    await expect(janela.getByRole('main', { name: 'Área principal' })).toHaveCount(0);
    await expect(janela.getByRole('contentinfo', { name: 'Barra de status' })).toHaveCount(0);
    // A coluna fica, sem nenhum workspace, com o "+" e "Configurações" no pé (R-17.1).
    await expect(botaoDaBarra(janela)).toBeVisible();
    await expect(coluna(janela).locator('button[data-workspace-id]')).toHaveCount(0);
    await expect(coluna(janela).locator('.coluna-de-workspaces__pe').getByRole('button')).toHaveCount(2);
    await expect(coluna(janela).locator('.coluna-de-workspaces__pe').getByRole('button', { name: 'Configurações' })).toBeVisible();
    await expect(janela.getByRole('banner', { name: 'Barra de título' })).toContainText('Mimic Labs');
    await expect(janela).toHaveTitle('Mimic Labs');

    // Sem projeto, o destaque é o neutro: nenhum data-cor no <html>.
    expect(await janela.evaluate(() => document.documentElement.dataset['cor'] ?? null)).toBeNull();
    // A marca "pronto" (CA-G.4) é posta quando a tela inicial está desenhada, em ms desde a época.
    await expect.poll(() => janela.evaluate(() => window.mimicTeste!.marcas().filter((m) => m.nome === 'pronto').length)).toBe(1);
    const pronto = (await janela.evaluate(() => window.mimicTeste!.marcas())).find((m) => m.nome === 'pronto')!;
    expect(Math.abs(pronto.ms - Date.now())).toBeLessThan(60_000);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
  }
});

test('o "+" da coluna mostra a dica própria com "Abrir pasta…" e o atalho, pelo foco e pelo mouse (R-06.6)', async () => {
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    const botao = botaoDaBarra(janela);
    await botao.focus();
    const dica = janela.getByRole('tooltip');
    await expect(dica).toBeVisible();
    await expect(dica).toContainText('Novo workspace…');
    await expect(dica).toContainText('Abrir pasta…');
    await expect(dica).toContainText('Ctrl+O');
    await janela.keyboard.press('Escape');
    await expect(dica).toBeHidden();
    await botaoDaTela(janela).hover();
    await botao.hover();
    await expect(dica).toBeVisible();
  } finally {
    await mimic.fechar();
  }
});

test('seletor cancelado (proximaPasta(null)) não muda nada', async () => {
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await janela.evaluate(() => window.mimicTeste!.sistema.proximaPasta(null));
    await botaoDaTela(janela).click();
    await expect.poll(() => seletoresAbertos(janela)).toBe(1);
    await expect(botaoDaTela(janela)).not.toHaveAttribute('aria-disabled', 'true');
    await expect(telaInicial(janela)).toBeVisible();
    await expect(janela.getByRole('main', { name: 'Área principal' })).toHaveCount(0);
    await expect(janela.getByRole('alert')).toHaveCount(0);
    await expect(janela).toHaveTitle('Mimic Labs');
  } finally {
    await mimic.fechar();
  }
});

test('com o seletor aberto, dois cliques e um Ctrl+O abrem um seletor só; bloqueado, com indicador só depois de 200 ms', async () => {
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await relogioParado(janela);
    await janela.evaluate(() => window.mimicTeste!.sistema.segurarSeletor());

    // Bloqueado, o botão fica com aria-disabled e o `click()` do Playwright espera o controle habilitar: os dois cliques vão
    // pelo mouse no centro do botão, um logo depois do outro, como a pessoa faria, e o Mimic tem de ignorar o segundo.
    const caixa = (await botaoDaTela(janela).boundingBox())!;
    await janela.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await janela.mouse.click(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await janela.keyboard.press('Control+o');
    await expect.poll(() => seletoresAbertos(janela)).toBe(1);

    for (const botao of [botaoDaTela(janela), botaoDaBarra(janela)]) await expect(botao).toHaveAttribute('aria-disabled', 'true');
    await expect(janela.locator('.indicador')).toHaveCount(0);
    await janela.clock.runFor(199);
    await expect(janela.locator('.indicador')).toHaveCount(0);
    await janela.clock.runFor(1);
    await expect(botaoDaTela(janela).locator('.indicador')).toBeVisible();
    await expect(botaoDaBarra(janela).locator('.indicador')).toBeVisible();
    await expect(botaoDaTela(janela)).toHaveAttribute('aria-busy', 'true');
    // O texto do botão continua (tokens.md, botão carregando).
    await expect(botaoDaTela(janela)).toContainText('Abrir pasta…');

    await janela.evaluate(() => window.mimicTeste!.sistema.liberarSeletor(null));
    for (const botao of [botaoDaTela(janela), botaoDaBarra(janela)]) await expect(botao).not.toHaveAttribute('aria-disabled', 'true');
    await expect(janela.locator('.indicador')).toHaveCount(0);
    expect(await seletoresAbertos(janela)).toBe(1);
    await expect(telaInicial(janela)).toBeVisible();
  } finally {
    await mimic.fechar();
  }
});

test('Ctrl+Alt+O e AltGr+O não abrem o seletor; Ctrl+O abre (R-06.7, I11)', async () => {
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await expect(botaoDaTela(janela)).toBeVisible();
    await janela.evaluate(() => window.mimicTeste!.sistema.segurarSeletor());
    await janela.evaluate(() => {
      // No Windows, AltGr chega como Ctrl+Alt; o segundo evento traz também o modificador AltGraph.
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyO', key: 'o', ctrlKey: true, altKey: true, bubbles: true, cancelable: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyO', key: 'o', ctrlKey: true, altKey: true, modifierAltGraph: true, bubbles: true, cancelable: true } as KeyboardEventInit));
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2', key: '2', ctrlKey: true, altKey: true, bubbles: true, cancelable: true }));
    });
    // Se algum tivesse disparado, o botão estaria bloqueado (o seletor está segurado) até o fim do teste.
    await janela.evaluate(() => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))));
    await expect(botaoDaTela(janela)).not.toHaveAttribute('aria-disabled', 'true');
    expect(await seletoresAbertos(janela)).toBe(0);

    await janela.keyboard.press('Control+o');
    await expect(botaoDaTela(janela)).toHaveAttribute('aria-disabled', 'true');
    await expect.poll(() => seletoresAbertos(janela)).toBe(1);
    await janela.evaluate(() => window.mimicTeste!.sistema.liberarSeletor(null));
  } finally {
    await mimic.fechar();
  }
});

test('erro dado pelo principal (recusa da raiz de disco) continua aos 60 s até "Fechar"', async () => {
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await relogioParado(janela);
    await janela.evaluate(() => window.mimicTeste!.sistema.proximaPasta('C:\\'));
    await botaoDaTela(janela).click();
    const erro = janela.getByRole('alert').filter({ hasText: MOTIVO_RAIZ_DE_DISCO });
    await expect(erro).toBeVisible();
    await expect(janela.getByRole('region', { name: 'Avisos' })).toContainText(MOTIVO_RAIZ_DE_DISCO);
    await janela.clock.runFor(60_000);
    await expect(erro).toBeVisible();
    await erro.getByRole('button', { name: 'Fechar' }).click();
    await expect(erro).toHaveCount(0);
  } finally {
    await mimic.fechar();
  }
});

test('aviso de nível "aviso" some aos 8 s; erro continua aos 60 s até "Fechar"', async () => {
  // O prazo é contado na interface (D-120), a partir de quando o aviso chega a ela. O aviso entra pelo mesmo caminho de
  // `avisos.novo` (ponte de teste), depois de o relógio parar: não depende de fonte de aviso do principal nem do prazo
  // que o principal conta em tempo real na lista dele.
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await relogioParado(janela);
    await janela.evaluate(() => {
      window.mimicTeste!.simularAvisoNovo({ id: 'teste-aviso', nivel: 'aviso', texto: 'Aviso de teste que passa' });
      window.mimicTeste!.simularAvisoNovo({ id: 'teste-erro', nivel: 'erro', texto: 'Erro de teste que fica' });
    });
    const aviso = janela.getByRole('status').filter({ hasText: 'Aviso de teste que passa' });
    const erro = janela.getByRole('alert').filter({ hasText: 'Erro de teste que fica' });
    await expect(aviso).toBeVisible();
    await expect(erro).toBeVisible();
    await janela.clock.runFor(7_000);
    await expect(aviso).toBeVisible();
    await janela.clock.runFor(2_000);
    await expect(aviso).toHaveCount(0);
    await janela.clock.runFor(51_000);
    await expect(erro).toBeVisible();
    await erro.getByRole('button', { name: 'Fechar' }).click();
    await expect(erro).toHaveCount(0);
  } finally {
    await mimic.fechar();
  }
});

test('avisos dados pelo principal antes de a interface carregar aparecem', async () => {
  const pastaDados = pastaTemporaria('mimic-teste-corrompido-');
  await criarDadosDoMimic('corrompido', pastaDados);
  const mimic = await abrirMimic({ pastaDados });
  const { janela } = mimic;
  try {
    // O aviso foi dado na partida, antes da carga da página (e abrirMimic ainda recarrega a página): vem de avisos.listar.
    await expect(janela.getByRole('region', { name: 'Avisos' })).toContainText(LISTA_REINICIADA);
    await expect(telaInicial(janela)).toBeVisible();
  } finally {
    await mimic.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
