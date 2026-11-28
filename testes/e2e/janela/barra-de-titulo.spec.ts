import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { corDaBarraDeTitulo } from '../../../src/compartilhado/barra-de-titulo';
import type { CorDeProjeto } from '../../../src/compartilhado/projetos/cores';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirComProjetos, areaDaBarra, barraDeTitulo, hexDe, NOME_LONGO, regiaoDeArrasto, TITULO_DA_JANELA } from '../../apoio/barra-de-titulo';
import { abrirWorkspaceCom } from '../../apoio/projetos-na-interface';
import { redimensionarJanela } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 03, tarefa 10, passo 2 (cláusulas antecipadas de CA-06.10 e CA-D.4). A barra de título é a da interface; os
// controles da janela são os do sistema, sobre a faixa da direita (titleBarOverlay, D-123). Reescrito no plano 18a, tarefa 17,
// pelas regras de F-17 ("Alterações em regras vigentes"; R-17.3, R-17.16): "Mimic Labs" à esquerda, no lugar do ícone e de
// "Mimic", sempre visível; o projeto ativo (um botão que abre o seletor de projetos) e o arquivo ou terminal no centro; a cor
// que tinge a barra e os controles da janela é a do workspace ativo.

const identidade = (janela: Page) => barraDeTitulo(janela).locator('[data-parte="identidade"]');
const centro = (janela: Page) => barraDeTitulo(janela).locator('[data-parte="centro"]');
const nomeDoProjeto = (janela: Page) => barraDeTitulo(janela).locator('[data-parte="projeto"]');
const faixaDeArrasto = (janela: Page) => barraDeTitulo(janela).locator('[data-parte="arrasto"]');
const marca = (janela: Page) => identidade(janela).getByText(TITULO_DA_JANELA, { exact: true });

/** Textos visíveis da identidade da barra ("Mimic Labs" e "Administrador"), na ordem. */
async function textosDaIdentidade(janela: Page): Promise<string[]> {
  const textos = await identidade(janela).locator(':scope > *').allInnerTexts();
  return textos.map((t) => t.trim()).filter((t) => t !== '');
}

async function fundoDaBarra(janela: Page): Promise<string> {
  return hexDe(await barraDeTitulo(janela).evaluate((e) => getComputedStyle(e).backgroundColor));
}

test('CA-06.10: a barra de título mostra "Mimic Labs" e o nome do projeto nas três visões', async () => {
  test.setTimeout(180_000);
  for (const visao of ['editor', 'terminal', 'dividir'] as const) {
    const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c1', visao }]);
    try {
      const { janela } = mimic;
      await expect(nomeDoProjeto(janela)).toHaveText('Loja');
      await expect(marca(janela)).toBeVisible();
      expect(await textosDaIdentidade(janela), `visão ${visao}`).toEqual([TITULO_DA_JANELA]);
      // Nenhum ícone na barra (R-17.3: "Mimic Labs" substitui o ícone e "Mimic").
      await expect(barraDeTitulo(janela).locator('img')).toHaveCount(0);
    } finally {
      await limpar();
    }
  }
});

test('CA-D.4: sem aba e sem terminal, a barra de título mostra só "Mimic Labs" e o projeto', async () => {
  const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = mimic;
    await expect(nomeDoProjeto(janela)).toHaveText('Loja');
    expect(await textosDaIdentidade(janela)).toEqual([TITULO_DA_JANELA]);
    // No centro, só o projeto: nenhum arquivo nem terminal ao lado.
    // O texto visível (a dica do nome, escondida, também está no centro).
    await expect.poll(() => centro(janela).evaluate((e) => (e as HTMLElement).innerText.trim())).toBe('Loja');
    await expect(centro(janela).locator('[data-parte="item"]')).toHaveCount(0);
    await expect(janela).toHaveTitle(`Loja — ${TITULO_DA_JANELA}`);
  } finally {
    await limpar();
  }
});

test('o fundo calculado da barra é corDaBarraDeTitulo(cor do workspace).fundo, sem workspace e com workspace', async () => {
  const semProjeto = await abrirMimic();
  try {
    await expect(barraDeTitulo(semProjeto.janela)).toBeVisible();
    await expect.poll(() => fundoDaBarra(semProjeto.janela)).toBe(corDaBarraDeTitulo(null, 'padrao').fundo);
  } finally {
    await semProjeto.fechar();
  }
  // O workspace é c3 e o projeto, c5: a barra segue o workspace (R-17.16).
  const aberto = await abrirComWorkspaces([{ id: 'w1', nome: 'Casa', cor: 'c3', projetos: 1, nomes: ['Loja'] }], 'w1-p1');
  try {
    await expect(nomeDoProjeto(aberto.janela)).toHaveText('Loja');
    await expect.poll(() => fundoDaBarra(aberto.janela)).toBe(corDaBarraDeTitulo('c3', 'padrao').fundo);
  } finally {
    await aberto.limpar();
  }
});

test('o título da janela é "<projeto> — Mimic Labs" e, sem workspace, "Mimic Labs"', async () => {
  const tituloNativo = (m: { app: import('@playwright/test').ElectronApplication }) => m.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getTitle());
  const semProjeto = await abrirMimic();
  try {
    await expect(semProjeto.janela).toHaveTitle('Mimic Labs');
    await expect.poll(() => tituloNativo(semProjeto)).toBe('Mimic Labs');
  } finally {
    await semProjeto.fechar();
  }
  const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    await expect(mimic.janela).toHaveTitle('Loja — Mimic Labs');
    await expect.poll(() => tituloNativo(mimic)).toBe('Loja — Mimic Labs');
  } finally {
    await limpar();
  }
});

test('com MIMIC_TESTE_ADMINISTRADOR=1, "Administrador" aparece na barra de título, depois de "Mimic Labs"', async () => {
  const comPrivilegio = await abrirMimic({ env: { MIMIC_TESTE_ADMINISTRADOR: '1' } });
  try {
    await expect(identidade(comPrivilegio.janela).getByText('Administrador', { exact: true })).toBeVisible();
    expect(await textosDaIdentidade(comPrivilegio.janela)).toEqual([TITULO_DA_JANELA, 'Administrador']);
  } finally {
    await comPrivilegio.fechar();
  }
  const semPrivilegio = await abrirMimic();
  try {
    await expect(marca(semPrivilegio.janela)).toBeVisible();
    await expect(identidade(semPrivilegio.janela).getByText('Administrador', { exact: true })).toHaveCount(0);
  } finally {
    await semPrivilegio.fechar();
  }
});

test('em 800 px, nome de 40 caracteres ganha reticências com o completo no Tooltip, nada invade os controles e há 48 px de arrasto', async () => {
  const { mimic, limpar } = await abrirComProjetos([{ nome: NOME_LONGO, cor: 'c2' }], { env: { MIMIC_TESTE_ADMINISTRADOR: '1' } });
  try {
    const { janela } = mimic;
    await expect(nomeDoProjeto(janela)).toHaveText(NOME_LONGO);
    // 800 px de janela com escala de 150 % (CA-06.11): a 150 % a área útil cai para cerca de 533 px CSS e o nome de 40
    // caracteres não cabe.
    await redimensionarJanela(mimic, 800, 500);
    await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.setZoomFactor(1.5));
    await expect.poll(() => janela.evaluate(() => document.documentElement.clientWidth)).toBeLessThanOrEqual(540);

    // Os controles do sistema estão sobre a página e a barra os deixa livres.
    const area = await areaDaBarra(janela);
    expect(area.visivel).toBe(true);
    expect(area.larguraDaPagina - (area.x + area.largura)).toBeGreaterThan(0);
    const limiteDireito = area.x + area.largura;

    // Premissa: com o nome inteiro, a barra passaria do limite dos controles (início do nome + largura natural dele + folga
    // de 10 px + 48 px de arrasto). Sem isso, o corte não seria provado e o teste para aqui com a medida.
    const natural = await nomeDoProjeto(janela).evaluate((e) => ({ inicio: e.getBoundingClientRect().left, largura: e.scrollWidth }));
    expect(natural.inicio + natural.largura + 10 + 48, `premissa: o nome inteiro (${natural.largura} px a partir de ${natural.inicio}) caberia antes de ${limiteDireito}`).toBeGreaterThan(limiteDireito);
    const direitas = await barraDeTitulo(janela)
      .locator('*')
      .evaluateAll((elementos) => elementos.filter((e) => !e.closest('[role="tooltip"]')).map((e) => ({ classe: e.className, direita: e.getBoundingClientRect().right })));
    for (const { classe, direita } of direitas) expect(direita, `${String(classe)} invade os controles`).toBeLessThanOrEqual(limiteDireito + 0.5);

    // Reticências, sem passar de 8 caracteres; "Mimic Labs" e "Administrador" inteiros (nunca encolhem, R-17.3).
    const nome = nomeDoProjeto(janela);
    await expect.poll(() => nome.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
    expect(await nome.evaluate((e) => getComputedStyle(e).textOverflow)).toBe('ellipsis');
    const larguraDeOito = await nome.evaluate((e, texto) => {
      const medida = document.createElement('span');
      medida.textContent = `${texto.slice(0, 8)}…`;
      medida.className = e.className;
      medida.style.setProperty('position', 'absolute');
      medida.style.setProperty('visibility', 'hidden');
      e.parentElement!.appendChild(medida);
      const largura = medida.getBoundingClientRect().width;
      medida.remove();
      return largura;
    }, NOME_LONGO);
    expect((await nome.boundingBox())!.width).toBeGreaterThanOrEqual(larguraDeOito - 1);
    for (const fixo of [TITULO_DA_JANELA, 'Administrador']) {
      const alvo = identidade(janela).getByText(fixo, { exact: true });
      expect(await alvo.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    }

    // Faixa livre de arrasto: pelo menos 48 px, arrastando a janela.
    expect((await faixaDeArrasto(janela).boundingBox())!.width).toBeGreaterThanOrEqual(48);
    expect(await regiaoDeArrasto(faixaDeArrasto(janela))).toBe('drag');

    // O nome completo aparece ao passar o mouse e ao focar (R-06.12). O nome do projeto é o botão que abre o seletor (R-17.3).
    const dica = janela.getByRole('tooltip').filter({ hasText: NOME_LONGO });
    const botaoDoNome = barraDeTitulo(janela).locator('button[data-acao="seletor-de-projetos"]');
    await nome.hover();
    await expect(dica).toBeVisible();
    await janela.mouse.move(400, 300);
    await expect(dica).toBeHidden();
    await botaoDoNome.focus();
    await expect(dica).toBeVisible();
    await expect(botaoDoNome).toHaveAttribute('aria-describedby', /.+/);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await limpar();
  }
});

test('a barra arrasta a janela; "Mimic Labs", o projeto e os botões da barra têm app-region: no-drag', async () => {
  const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = mimic;
    await expect(nomeDoProjeto(janela)).toHaveText('Loja');
    expect(await regiaoDeArrasto(barraDeTitulo(janela))).toBe('drag');
    expect(await regiaoDeArrasto(faixaDeArrasto(janela))).toBe('drag');
    expect(await regiaoDeArrasto(marca(janela))).toBe('no-drag');
    expect(await regiaoDeArrasto(nomeDoProjeto(janela))).toBe('no-drag');
    // Cada controle da barra (o nome do projeto, que abre o seletor de projetos, o chip e as contas) responde ao clique sem
    // arrastar a janela.
    const botoes = await barraDeTitulo(janela).getByRole('button').all();
    expect(botoes.length).toBeGreaterThan(0);
    for (const botao of botoes) expect(await regiaoDeArrasto(botao), (await botao.getAttribute('aria-label')) ?? (await botao.innerText())).toBe('no-drag');
  } finally {
    await limpar();
  }
});

test('setTitleBarOverlay recebe a cor do workspace ativo ao criar outro workspace', async () => {
  const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  const outraPasta = join(pastaTemporaria('mimic-teste-barra-outra-'), 'Blog');
  mkdirSync(outraPasta);
  try {
    const { janela, app } = mimic;
    await expect(nomeDoProjeto(janela)).toHaveText('Loja');
    // Envolve o método da própria janela: toda chamada passa a ser registrada e continua chegando ao Electron.
    await app.evaluate(({ BrowserWindow }) => {
      const j = BrowserWindow.getAllWindows()[0]!;
      const original = j.setTitleBarOverlay.bind(j);
      const registro: unknown[] = [];
      (globalThis as { __sobreposicoes?: unknown[] }).__sobreposicoes = registro;
      j.setTitleBarOverlay = (opcoes) => {
        registro.push(opcoes);
        original(opcoes);
      };
    });
    const chamadas = () => app.evaluate(() => (globalThis as { __sobreposicoes?: Array<{ color?: string; symbolColor?: string; height?: number }> }).__sobreposicoes ?? []);

    // A segunda pasta vira um workspace novo ("Adicionar a" → "Novo workspace…"), que fica o ativo, com a cor seguinte da
    // paleta entre os workspaces (R-17.9, regra de R-01.6 aplicada aos workspaces).
    const antes = (await ativosNoPrincipal(janela)).workspace;
    await abrirWorkspaceCom(mimic, [outraPasta]);
    await expect(nomeDoProjeto(janela)).toHaveText('Blog');
    await expect.poll(async () => (await ativosNoPrincipal(janela)).workspace).not.toBe(antes);
    const corNova = (await janela.evaluate(() => document.documentElement.dataset['cor'] ?? null)) as CorDeProjeto | null;
    expect(corNova).not.toBeNull();
    expect(corNova).not.toBe('c1');
    const esperada = corDaBarraDeTitulo(corNova, 'padrao');
    await expect.poll(async () => (await chamadas()).at(-1)).toEqual({ color: esperada.fundo, symbolColor: esperada.simbolo, height: 38 });
    // A interface pinta o mesmo valor.
    await expect.poll(() => fundoDaBarra(janela)).toBe(esperada.fundo);
  } finally {
    await limpar();
    rmSync(join(outraPasta, '..'), { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
