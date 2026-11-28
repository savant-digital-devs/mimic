import { expect, test } from '@playwright/test';
import { corDaBarraDeTitulo } from '../../../src/compartilhado/barra-de-titulo';
import { PALETA } from '../../../src/compartilhado/estilo/tokens';
import { barraDeTitulo, hexDe } from '../../apoio/barra-de-titulo';
import { abrirComProjetos, abrirConfiguracoes, opcaoDeCor, projetosNoDisco } from '../../apoio/configuracoes-do-projeto';

// Plano 03, tarefa 13 (F-07, R-06.1, R-07.3; auditoria M7): a cor do projeto ativo vale na hora, para a moldura inteira.

test('CA-07.2: trocar a cor do projeto ativo muda --pc e a barra de título no mesmo quadro, e projetos.json grava a cor nova', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela, mimic } = aberto;
    await expect(barraDeTitulo(janela).locator('[data-parte="projeto"]')).toHaveText('Loja');

    // Toda chamada a setTitleBarOverlay passa a ser registrada e continua chegando ao Electron (como em barra-de-titulo.spec.ts).
    await mimic.app.evaluate(({ BrowserWindow }) => {
      const j = BrowserWindow.getAllWindows()[0]!;
      const original = j.setTitleBarOverlay.bind(j);
      const registro: unknown[] = [];
      (globalThis as { __sobreposicoes?: unknown[] }).__sobreposicoes = registro;
      j.setTitleBarOverlay = (opcoes) => {
        registro.push(opcoes);
        original(opcoes);
      };
    });

    // Um observador na página anota, a cada quadro, o --pc da raiz e o fundo calculado da barra de título: os dois têm de
    // trocar no mesmo quadro (nenhum quadro com um novo e o outro velho).
    await janela.evaluate(() => {
      const quadros: Array<{ pc: string; barra: string }> = [];
      (window as unknown as { __quadros: typeof quadros }).__quadros = quadros;
      const barra = document.querySelector('header[aria-label="Barra de título"]')!;
      const anotar = () => {
        quadros.push({ pc: getComputedStyle(document.documentElement).getPropertyValue('--pc').trim(), barra: getComputedStyle(barra).backgroundColor });
        if (quadros.length < 600) requestAnimationFrame(anotar);
      };
      requestAnimationFrame(anotar);
    });

    const dialogo = await abrirConfiguracoes(janela, 0);
    await expect(opcaoDeCor(janela, PALETA.c1.nome)).toHaveAttribute('aria-checked', 'true');
    await opcaoDeCor(janela, PALETA.c4.nome).click();

    const esperada = corDaBarraDeTitulo('c4', 'padrao');
    await expect(opcaoDeCor(janela, PALETA.c4.nome)).toHaveAttribute('aria-checked', 'true');
    await expect(opcaoDeCor(janela, PALETA.c1.nome)).toHaveAttribute('aria-checked', 'false');
    await expect.poll(() => janela.evaluate(() => document.documentElement.dataset['cor'])).toBe('c4');
    await expect.poll(async () => hexDe(await barraDeTitulo(janela).evaluate((e) => getComputedStyle(e).backgroundColor))).toBe(esperada.fundo);
    // O diálogo continua aberto: a cor vale na hora, sem confirmar.
    await expect(dialogo).toBeVisible();

    const quadros = await janela.evaluate(() => (window as unknown as { __quadros: Array<{ pc: string; barra: string }> }).__quadros);
    const pcNovo = PALETA.c4.hex.toLowerCase();
    const barraNova = esperada.fundo;
    const misturados = quadros.filter((q) => (q.pc.toLowerCase() === pcNovo) !== (hexDe(q.barra) === barraNova));
    expect(quadros.some((q) => q.pc.toLowerCase() === pcNovo)).toBe(true);
    expect(misturados).toEqual([]);

    const sobreposicoes = () => mimic.app.evaluate(() => (globalThis as { __sobreposicoes?: Array<{ color?: string; symbolColor?: string; height?: number }> }).__sobreposicoes ?? []);
    await expect.poll(async () => (await sobreposicoes()).at(-1)).toEqual({ color: esperada.fundo, symbolColor: esperada.simbolo, height: 38 });

    // Gravado em até 1 s (o armazém grava em segundo plano).
    await janela.waitForTimeout(1_000);
    expect((await projetosNoDisco(aberto.pastaDados))[0]?.cor).toBe('c4');
  } finally {
    await aberto.limpar();
  }
});
