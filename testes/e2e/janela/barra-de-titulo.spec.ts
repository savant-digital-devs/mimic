import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { corDaBarraDeTitulo } from '../../../src/compartilhado/barra-de-titulo';
import type { CorDeProjeto } from '../../../src/compartilhado/projetos/cores';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirComProjetos, areaDaBarra, barraDeTitulo, hexDe, NOME_LONGO, regiaoDeArrasto } from '../../apoio/barra-de-titulo';
import { redimensionarJanela } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 10, passo 2 (cláusulas antecipadas de CA-06.10 e CA-D.4). A barra de título é a da interface; os
// controles da janela são os do sistema, sobre a faixa da direita (titleBarOverlay, D-123). Os testes com projeto dependem
// do serviço e dos canais de projetos (tarefas 7 e 8) e o do seletor, do seletor de visão (tarefa 12).

const identidade = (janela: Page) => barraDeTitulo(janela).locator('[data-parte="identidade"]');
const nomeDoProjeto = (janela: Page) => barraDeTitulo(janela).locator('[data-parte="projeto"]');
const faixaDeArrasto = (janela: Page) => barraDeTitulo(janela).locator('[data-parte="arrasto"]');

/** Textos visíveis da identidade da barra (ícone, "Mimic", "Administrador", projeto e o que vier ao lado), na ordem. */
async function textosDaIdentidade(janela: Page): Promise<string[]> {
  const textos = await identidade(janela).locator(':scope > *').allInnerTexts();
  return textos.map((t) => t.trim()).filter((t) => t !== '');
}

async function fundoDaBarra(janela: Page): Promise<string> {
  return hexDe(await barraDeTitulo(janela).evaluate((e) => getComputedStyle(e).backgroundColor));
}

test('CA-06.10: a barra de título mostra "Mimic" e o nome do projeto nas três visões', async () => {
  test.setTimeout(180_000);
  for (const visao of ['editor', 'terminal', 'dividir'] as const) {
    const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c1', visao }]);
    try {
      const { janela } = mimic;
      await expect(nomeDoProjeto(janela)).toHaveText('Loja');
      await expect(identidade(janela)).toContainText('Mimic');
      expect(await textosDaIdentidade(janela), `visão ${visao}`).toEqual(['Mimic', 'Loja']);
    } finally {
      await limpar();
    }
  }
});

test('CA-D.4: sem aba e sem terminal, a barra de título mostra só "Mimic" e o projeto', async () => {
  const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = mimic;
    await expect(nomeDoProjeto(janela)).toHaveText('Loja');
    expect(await textosDaIdentidade(janela)).toEqual(['Mimic', 'Loja']);
    // Fora a identidade, a barra só tem a faixa de arrasto (vazia) e o seletor de visão: nenhum arquivo nem terminal.
    await expect(faixaDeArrasto(janela)).toHaveText('');
  } finally {
    await limpar();
  }
});

test('o fundo calculado da barra é corDaBarraDeTitulo(cor).fundo, sem projeto e com projeto', async () => {
  const semProjeto = await abrirMimic();
  try {
    await expect(barraDeTitulo(semProjeto.janela)).toBeVisible();
    await expect.poll(() => fundoDaBarra(semProjeto.janela)).toBe(corDaBarraDeTitulo(null, 'padrao').fundo);
  } finally {
    await semProjeto.fechar();
  }
  const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c3' }]);
  try {
    await expect(nomeDoProjeto(mimic.janela)).toHaveText('Loja');
    await expect.poll(() => fundoDaBarra(mimic.janela)).toBe(corDaBarraDeTitulo('c3', 'padrao').fundo);
  } finally {
    await limpar();
  }
});

test('o título da janela é "<projeto> — Mimic Labs" e, sem projeto, "Mimic"', async () => {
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

test('com MIMIC_TESTE_ADMINISTRADOR=1, "Administrador" aparece na barra de título, depois de "Mimic"', async () => {
  const comPrivilegio = await abrirMimic({ env: { MIMIC_TESTE_ADMINISTRADOR: '1' } });
  try {
    await expect(identidade(comPrivilegio.janela).getByText('Administrador', { exact: true })).toBeVisible();
    expect(await textosDaIdentidade(comPrivilegio.janela)).toEqual(['Mimic', 'Administrador']);
  } finally {
    await comPrivilegio.fechar();
  }
  const semPrivilegio = await abrirMimic();
  try {
    await expect(identidade(semPrivilegio.janela)).toContainText('Mimic');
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
    // 800 px de janela com escala de 150 % (CA-06.11): sem o seletor (tarefa 12), 800 px a 100 % ainda cabem o nome
    // inteiro; a 150 % a área útil cai para cerca de 533 px CSS e o nome de 40 caracteres não cabe.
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

    // Reticências, sem passar de 8 caracteres; "Mimic" e "Administrador" inteiros.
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
    for (const fixo of ['Mimic', 'Administrador']) {
      const alvo = identidade(janela).getByText(fixo, { exact: true });
      expect(await alvo.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    }

    // Faixa livre de arrasto: pelo menos 48 px, arrastando a janela.
    expect((await faixaDeArrasto(janela).boundingBox())!.width).toBeGreaterThanOrEqual(48);
    expect(await regiaoDeArrasto(faixaDeArrasto(janela))).toBe('drag');

    // O nome completo aparece ao passar o mouse e ao focar (R-06.12).
    const dica = janela.getByRole('tooltip').filter({ hasText: NOME_LONGO });
    await nome.hover();
    await expect(dica).toBeVisible();
    await janela.mouse.move(400, 300);
    await expect(dica).toBeHidden();
    await nome.focus();
    await expect(dica).toBeVisible();
    await expect(nome).toHaveAttribute('aria-describedby', /.+/);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await limpar();
  }
});

test('a barra arrasta a janela; ícone, "Mimic", projeto e seletor de visão têm app-region: no-drag', async () => {
  const { mimic, limpar } = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = mimic;
    await expect(nomeDoProjeto(janela)).toHaveText('Loja');
    expect(await regiaoDeArrasto(barraDeTitulo(janela))).toBe('drag');
    expect(await regiaoDeArrasto(faixaDeArrasto(janela))).toBe('drag');
    expect(await regiaoDeArrasto(barraDeTitulo(janela).locator('img'))).toBe('no-drag');
    expect(await regiaoDeArrasto(identidade(janela).getByText('Mimic', { exact: true }))).toBe('no-drag');
    expect(await regiaoDeArrasto(nomeDoProjeto(janela))).toBe('no-drag');
    // O seletor de visão (tarefa 12) e cada opção dele.
    const seletor = barraDeTitulo(janela).getByRole('radiogroup');
    await expect(seletor).toBeVisible();
    for (const opcao of await seletor.getByRole('radio').all()) expect(await regiaoDeArrasto(opcao)).toBe('no-drag');
  } finally {
    await limpar();
  }
});

test('setTitleBarOverlay recebe a cor do projeto ativo ao trocar de projeto', async () => {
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

    // Abre um segundo projeto: ele vira o ativo, com a cor seguinte da paleta (R-01.6).
    await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), outraPasta);
    await janela.getByRole('navigation', { name: 'Workspaces' }).getByRole('button', { name: 'Abrir projeto' }).click();
    await expect(nomeDoProjeto(janela)).toHaveText('Blog');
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
