import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { estadosDaFatia } from '../../apoio/montador';
import '../../apoio/montagens/barra-de-projetos';
import { abrirDoPe, abrirPelaInterface, barra, icones, projetosDaBarra } from '../../apoio/projetos-na-interface';
import { redimensionarJanela } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 14 (R-01.6, R-01.13, R-06.8; auditoria M8): nove projetos abertos pela interface.

const NOMES = ['loja', 'blog', 'notas', 'painel', 'api', 'site', 'docs', 'app', 'lab'];

async function comNoveProjetos(): Promise<{ mimic: MimicAberto; limpar(): Promise<void> }> {
  const base = pastaTemporaria('mimic-ca0112-');
  const mimic = await abrirMimic();
  for (const nome of NOMES) {
    const pasta = join(base, nome);
    mkdirSync(pasta);
    await abrirPelaInterface(mimic, pasta);
  }
  await expect(icones(mimic.janela)).toHaveCount(9);
  return {
    mimic,
    async limpar() {
      await mimic.fechar();
      rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/** A caixa do elemento cabe inteira na área visível da lista que rola. */
async function naVistaDaLista(janela: Page, alvo: Locator): Promise<boolean> {
  const lista = await barra(janela).locator('.barra-de-projetos__lista').boundingBox();
  const caixa = await alvo.boundingBox();
  if (!lista || !caixa) return false;
  return caixa.y >= lista.y - 0.5 && caixa.y + caixa.height <= lista.y + lista.height + 0.5;
}

/** O ponto central do elemento é dele (nada por cima) e está dentro da janela. */
async function clicavel(alvo: Locator): Promise<boolean> {
  return alvo.evaluate((elemento) => {
    const caixa = elemento.getBoundingClientRect();
    const x = caixa.left + caixa.width / 2;
    const y = caixa.top + caixa.height / 2;
    if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return false;
    const noPonto = document.elementFromPoint(x, y);
    return noPonto !== null && (noPonto === elemento || elemento.contains(noPonto));
  });
}

test('CA-01.12: com nove projetos abertos, o nono recebe Coral (c1), a cor menos usada', async () => {
  const { mimic, limpar } = await comNoveProjetos();
  try {
    // As oito primeiras são as oito da paleta, em ordem (R-01.6); com as oito em uso, a menos usada de menor chave: c1.
    const barraAgora = await projetosDaBarra(mimic.janela);
    expect(barraAgora.map((p) => p.cor)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c1']);
    expect(barraAgora.map((p) => p.nome)).toEqual(NOMES);
    expect(barraAgora.map((p) => p.ativo)).toEqual([false, false, false, false, false, false, false, false, true]);
  } finally {
    await limpar();
  }
});

test('CA-01.12: em 800 × 500 a barra rola até o nono e "Abrir projeto" continua visível e clicável', async () => {
  const { mimic, limpar } = await comNoveProjetos();
  const { janela } = mimic;
  try {
    await redimensionarJanela(mimic, 800, 500);
    await expect.poll(() => janela.evaluate(() => document.documentElement.clientHeight)).toBeLessThanOrEqual(500);
    const lista = barra(janela).locator('.barra-de-projetos__lista');
    // Os nove não cabem: a lista rola, e o nono (o ativo, o último aberto) está na vista.
    expect(await lista.evaluate((l) => l.scrollHeight > l.clientHeight)).toBe(true);
    await expect.poll(() => naVistaDaLista(janela, icones(janela).nth(8))).toBe(true);
    expect(await lista.evaluate((l) => l.scrollTop)).toBeGreaterThan(0);
    // O pé fica fixo: "Abrir projeto" visível e clicável (o clique abre o seletor do principal).
    await expect(abrirDoPe(janela)).toBeVisible();
    expect(await clicavel(abrirDoPe(janela))).toBe(true);

    // Ctrl+1 leva ao topo; Ctrl+9 ativa o nono e o traz para a vista de novo (R-06.8, D-127).
    await janela.keyboard.press('Control+Digit1');
    await expect(icones(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => naVistaDaLista(janela, icones(janela).nth(0))).toBe(true);
    // No topo (pela geometria da lista, não por quanto ela transborda): Ctrl+9 tem de rolar para o nono aparecer.
    await expect.poll(() => lista.evaluate((l) => l.scrollTop)).toBe(0);
    await janela.keyboard.press('Control+Digit9');
    await expect(icones(janela).nth(8)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => naVistaDaLista(janela, icones(janela).nth(8))).toBe(true);
    expect(await lista.evaluate((l) => l.scrollTop)).toBeGreaterThan(0);
    await expect(abrirDoPe(janela)).toBeVisible();
    expect(await clicavel(abrirDoPe(janela))).toBe(true);

    // Clicável de fato: o clique abre o seletor (cancelado) e nada muda.
    await abrirPelaInterface(mimic, null);
    await expect(icones(janela)).toHaveCount(9);
  } finally {
    await limpar();
  }
});

test('a montagem barra-9-projetos desenha os nove com o nono ativo', async () => {
  const [estado] = estadosDaFatia(2).filter((e) => e.nome === 'barra-9-projetos');
  expect(estado?.nome).toBe('barra-9-projetos');
  const mimic = await abrirMimic();
  try {
    await estado!.preparar(mimic.janela);
    await expect(icones(mimic.janela)).toHaveCount(9);
    await expect(icones(mimic.janela).nth(8)).toHaveAttribute('aria-current', 'true');
    expect((await projetosDaBarra(mimic.janela))[8]?.cor).toBe('c1');
  } finally {
    await mimic.fechar();
  }
});
