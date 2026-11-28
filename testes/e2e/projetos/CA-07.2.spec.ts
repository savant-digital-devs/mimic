import { expect, test } from '@playwright/test';
import { corDaBarraDeTitulo } from '../../../src/compartilhado/barra-de-titulo';
import { PALETA } from '../../../src/compartilhado/estilo/tokens';
import { barraDeTitulo, hexDe } from '../../apoio/barra-de-titulo';
import { abrirComProjetos, abrirConfiguracoes, opcaoDeCor, projetosNoDisco } from '../../apoio/configuracoes-do-projeto';
import { seletorDeProjetos } from '../../apoio/projetos-na-interface';

// Plano 03, tarefa 13 (F-07, R-06.1, R-07.3; auditoria M7): a cor do projeto ativo vale na hora. Reescrito no plano 18a, tarefa
// 17: CA-07.2 alterado por F-17 ("Alterações em regras vigentes"; R-17.16): a cor do projeto muda a marca (no seletor de
// projetos), não a moldura; a moldura (--pc, barra de título e os controles da janela) é a cor do workspace. O projeto "Loja" é
// do workspace "Geral" (c1); a troca do projeto para c4 não pode tingir a janela.

test('CA-07.2: trocar a cor do projeto ativo muda a marca no seletor na hora, não a moldura, e projetos.json grava a cor nova', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c2' }]);
  try {
    const { janela, mimic } = aberto;
    await expect(barraDeTitulo(janela).locator('[data-parte="projeto"]')).toHaveText('Loja');
    const moldura = corDaBarraDeTitulo('c1', 'padrao');
    await expect.poll(() => janela.evaluate(() => document.documentElement.dataset['cor'])).toBe('c1');
    await expect.poll(async () => hexDe(await barraDeTitulo(janela).evaluate((e) => getComputedStyle(e).backgroundColor))).toBe(moldura.fundo);
    const marca = seletorDeProjetos(janela).locator('[data-marca="cor"]');
    await expect(marca).toHaveAttribute('data-cor', 'c2');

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

    // Um observador na página anota, a cada quadro, o --pc da raiz e o fundo calculado da barra de título: nenhum dos dois pode
    // mudar enquanto a cor do projeto muda.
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
    await expect(opcaoDeCor(janela, PALETA.c2.nome)).toHaveAttribute('aria-checked', 'true');
    await opcaoDeCor(janela, PALETA.c4.nome).click();

    await expect(opcaoDeCor(janela, PALETA.c4.nome)).toHaveAttribute('aria-checked', 'true');
    await expect(opcaoDeCor(janela, PALETA.c2.nome)).toHaveAttribute('aria-checked', 'false');
    // A marca do projeto muda na hora (o diálogo continua aberto: a cor vale sem confirmar).
    await expect(marca).toHaveAttribute('data-cor', 'c4');
    await expect(dialogo).toBeVisible();
    // A moldura continua a do workspace.
    expect(await janela.evaluate(() => document.documentElement.dataset['cor'])).toBe('c1');
    expect(hexDe(await barraDeTitulo(janela).evaluate((e) => getComputedStyle(e).backgroundColor))).toBe(moldura.fundo);

    const quadros = await janela.evaluate(() => (window as unknown as { __quadros: Array<{ pc: string; barra: string }> }).__quadros);
    expect(quadros.length).toBeGreaterThan(0);
    const pcDoWorkspace = PALETA.c1.hex.toLowerCase();
    expect(quadros.filter((q) => q.pc.toLowerCase() !== pcDoWorkspace || hexDe(q.barra) !== moldura.fundo)).toEqual([]);

    // Os controles nativos nunca receberam a cor do projeto.
    const sobreposicoes = await mimic.app.evaluate(() => (globalThis as { __sobreposicoes?: Array<{ color?: string; symbolColor?: string; height?: number }> }).__sobreposicoes ?? []);
    const doProjeto = corDaBarraDeTitulo('c4', 'padrao');
    expect(sobreposicoes.filter((s) => s.color === doProjeto.fundo)).toEqual([]);
    for (const s of sobreposicoes) expect(s).toEqual({ color: moldura.fundo, symbolColor: moldura.simbolo, height: 38 });

    // Gravado em até 1 s (o armazém grava em segundo plano).
    await janela.waitForTimeout(1_000);
    expect((await projetosNoDisco(aberto.pastaDados))[0]?.cor).toBe('c4');
  } finally {
    await aberto.limpar();
  }
});
