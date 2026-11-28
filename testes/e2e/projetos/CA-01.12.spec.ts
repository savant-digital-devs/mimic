import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { estadosDaFatia } from '../../apoio/montador';
import '../../apoio/montagens/barra-de-projetos';
import { abrirDoPe, abrirPelaInterface, opcoesDoSeletor, projetosDaBarra, quantosProjetosAbertos, seletorDeProjetos } from '../../apoio/projetos-na-interface';
import { redimensionarJanela } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 14 (R-01.6, R-01.13, R-06.8; auditoria M8): nove projetos abertos pela interface. Reescrito no plano 18a,
// tarefa 17 (CA-01.12 alterado por F-17): os nove ficam no mesmo workspace (o primeiro cria, os outros entram por "Adicionar a",
// R-17.7), a cor é escolhida entre os projetos dele (R-17.16) e a lista que rola é a do seletor de projetos (R-17.4, com o
// filtro acima de 8); o "+" do pé da coluna ("Abrir pasta…", R-17.1) continua visível e clicável.

const NOMES = ['loja', 'blog', 'notas', 'painel', 'api', 'site', 'docs', 'app', 'lab'];

async function comNoveProjetos(): Promise<{ mimic: MimicAberto; limpar(): Promise<void> }> {
  const base = pastaTemporaria('mimic-ca0112-');
  const mimic = await abrirMimic();
  for (const nome of NOMES) {
    const pasta = join(base, nome);
    mkdirSync(pasta);
    await abrirPelaInterface(mimic, pasta);
  }
  await expect.poll(() => quantosProjetosAbertos(mimic.janela)).toBe(9);
  return {
    mimic,
    async limpar() {
      await mimic.fechar();
      rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

const listaDoSeletor = (janela: Page) => janela.getByRole('listbox', { name: 'Projetos' });

/** A caixa do elemento cabe inteira na área visível da lista que rola. */
async function naVistaDaLista(janela: Page, alvo: Locator): Promise<boolean> {
  const lista = await listaDoSeletor(janela).boundingBox();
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

test('CA-01.12: em 800 × 500 a lista do seletor rola até o nono e o "+" ("Abrir pasta…") continua visível e clicável', async () => {
  const { mimic, limpar } = await comNoveProjetos();
  const { janela } = mimic;
  try {
    await redimensionarJanela(mimic, 800, 500);
    // Nesta máquina a janela de 800 × 500 dá até 2 px CSS a mais pela escala do Windows (como em CA-17.8-janela-baixa).
    await expect.poll(() => janela.evaluate(() => document.documentElement.clientHeight)).toBeLessThanOrEqual(502);
    const altura = await janela.evaluate(() => document.documentElement.clientHeight);
    // A lista abre com o filtro (mais de 8, R-17.4) e o ativo (o nono, o último aberto) destacado e na vista, dentro da janela.
    await seletorDeProjetos(janela).click();
    await expect(janela.getByRole('textbox', { name: 'Filtrar projetos' })).toBeFocused();
    await expect(opcoesDoSeletor(janela)).toHaveCount(9);
    await expect(opcoesDoSeletor(janela).nth(8)).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => naVistaDaLista(janela, opcoesDoSeletor(janela).nth(8))).toBe(true);
    const caixaDaLista = (await listaDoSeletor(janela).boundingBox())!;
    expect(caixaDaLista.y + caixaDaLista.height).toBeLessThanOrEqual(altura);
    // A lista rola de fato: o conteúdo passa da altura visível dela (não basta crescer até caber).
    const medidas = () => listaDoSeletor(janela).evaluate((e) => ({ conteudo: e.scrollHeight, visivel: e.clientHeight, topo: e.scrollTop }));
    const aberta = await medidas();
    expect(aberta.conteudo).toBeGreaterThan(aberta.visivel);

    // As setas levam o destaque ao primeiro e de volta ao nono, sempre na vista (a lista rola com o destaque, R-17.4; no campo
    // de filtro, Home e End são do texto).
    for (let i = 0; i < 8; i++) await janela.keyboard.press('ArrowUp');
    await expect(opcoesDoSeletor(janela).nth(0)).toHaveAttribute('data-destacada', 'true');
    await expect.poll(() => naVistaDaLista(janela, opcoesDoSeletor(janela).nth(0))).toBe(true);
    await expect.poll(async () => (await medidas()).topo).toBe(0);
    for (let i = 0; i < 8; i++) await janela.keyboard.press('ArrowDown');
    await expect(opcoesDoSeletor(janela).nth(8)).toHaveAttribute('data-destacada', 'true');
    await expect.poll(() => naVistaDaLista(janela, opcoesDoSeletor(janela).nth(8))).toBe(true);
    // Para pôr o nono na vista a lista rolou para baixo.
    await expect.poll(async () => (await medidas()).topo).toBeGreaterThan(0);
    await janela.keyboard.press('Escape');
    await expect(opcoesDoSeletor(janela)).toHaveCount(0);

    // O pé fica fixo: o "+" visível e clicável.
    await expect(abrirDoPe(janela)).toBeVisible();
    expect(await clicavel(abrirDoPe(janela))).toBe(true);

    // "Abrir pasta…" (Ctrl+O) de fato: abre o seletor do principal (cancelado) e nada muda.
    await abrirPelaInterface(mimic, null);
    expect(await quantosProjetosAbertos(janela)).toBe(9);
    await expect(abrirDoPe(janela)).toBeVisible();
    expect(await clicavel(abrirDoPe(janela))).toBe(true);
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
    const projetos = await projetosDaBarra(mimic.janela);
    expect(projetos).toHaveLength(9);
    expect(projetos[8]?.ativo).toBe(true);
    expect(projetos[8]?.cor).toBe('c1');
  } finally {
    await mimic.fechar();
  }
});
