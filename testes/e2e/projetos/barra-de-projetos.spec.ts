import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { PALETA, resolverCor } from '../../../src/compartilhado/estilo/tokens';
import { PASTA_INDISPONIVEL_NA_BARRA, VERIFICANDO } from '../../../src/compartilhado/textos';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { criarDadosDoMimic, montarProjetosJson, type CenarioDeDados } from '../../apoio/dados-do-mimic';
import { estadosDaFatia } from '../../apoio/montador';
import '../../apoio/montagens/barra-de-projetos';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import {
  abrirListaDoSeletor,
  arvore,
  botoesDeWorkspace,
  colunaDeWorkspaces,
  focoDentroDe,
  imagensEstranhas,
  itensDaArvore,
  opcoesDoSeletor,
  projetosDaBarra,
  quantosProjetosAbertos,
  seletorDeProjetos,
} from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 03, tarefa 11: a barra de projetos (F-01, R-01.5, R-01.11, R-01.13, R-06.7, R-06.8; auditoria I11 e M8), reescrita no
// plano 18a, tarefa 17, pelas regras de F-17 ("Alterações em regras vigentes"): os ícones de projeto saíram da coluna; os
// projetos do workspace ativo estão no seletor do topo do explorador (R-17.4), com a marca da cor, o nome e os indicadores
// (R-17.17), e a coluna tem um botão por workspace (R-17.1), com Ctrl+1 a 9, a dica, o teclado e a lista que rola (R-17.2).
// Dados gerados por criarDadosDoMimic: 'Loja', 'Blog', 'Notas'… com c1, c2, c3…, o primeiro ativo, todos no workspace "Geral".

const pe = (janela: Page) => colunaDeWorkspaces(janela).locator('.coluna-de-workspaces__pe');
const adicionar = (janela: Page) => pe(janela).getByRole('button', { name: 'Adicionar' });
const listaDeWorkspaces = (janela: Page) => colunaDeWorkspaces(janela).locator('.coluna-de-workspaces__lista');
const opcao = (janela: Page, id: string) => janela.locator(`[role="option"][data-projeto-id="${id}"]`);

interface Aberto {
  mimic: MimicAberto;
  janela: Page;
  pastas: string[];
  limpar(): Promise<void>;
}

async function abrirCom(cenario: CenarioDeDados, env: (pastas: string[]) => Record<string, string> = () => ({})): Promise<Aberto> {
  const pastaDados = pastaTemporaria('mimic-barra-');
  const { pastas } = await criarDadosDoMimic(cenario, pastaDados);
  const mimic = await abrirMimic({ pastaDados, env: env(pastas) });
  return {
    mimic,
    janela: mimic.janela,
    pastas,
    async limpar() {
      await mimic.fechar();
      for (const pasta of [pastaDados, ...pastas]) await rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/** A cor calculada pelo navegador, normalizada para #rrggbb por um canvas (aceita rgb() e color(srgb …) do color-mix). */
async function corNaTela(alvo: Locator, propriedade: 'background-color' | 'color'): Promise<string> {
  return alvo.evaluate((elemento, p) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const contexto = canvas.getContext('2d')!;
    contexto.fillStyle = getComputedStyle(elemento).getPropertyValue(p);
    contexto.fillRect(0, 0, 1, 1);
    const [r, g, b] = contexto.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((v) => v!.toString(16).padStart(2, '0')).join('')}`;
  }, propriedade);
}

/** Diferença máxima por canal entre dois #rrggbb (arredondamento do color-mix). */
function distancia(a: string, b: string): number {
  const canais = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [canais(a), canais(b)];
  return Math.max(...x.map((v, i) => Math.abs(v - y[i]!)));
}

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

/** O ativo publicado pelo principal (não só o que a tela mostra). */
async function ativoNoPrincipal(janela: Page): Promise<string | null> {
  const visao = await janela.evaluate(() => window.mimic.projetos.listar({}));
  return visao.ok ? visao.valor.ativoId : null;
}

/** Tecla despachada na página com os modificadores dados (o caminho do AltGr no Windows é Ctrl+Alt). */
async function despachar(janela: Page, codigo: string, modificadores: { ctrlKey: boolean; altKey: boolean }): Promise<void> {
  await janela.evaluate(
    ([code, m]) => {
      const alvo = document.activeElement ?? document.body;
      alvo.dispatchEvent(new KeyboardEvent('keydown', { code, key: code.replace('Digit', ''), ...m, bubbles: true, cancelable: true }));
    },
    [codigo, modificadores] as const,
  );
}

/** Três workspaces de cores diferentes, com um projeto cada (o primeiro ativo). */
const TRES_WORKSPACES = [
  { id: 'w1', nome: 'Loja', cor: 'c1', projetos: 1 },
  { id: 'w2', nome: 'Blog', cor: 'c2', projetos: 1 },
  { id: 'w3', nome: 'Notas', cor: 'c3', projetos: 1 },
];

test('três projetos: o seletor mostra a marca da cor e o nome de cada um, o ativo selecionado; o workspace é o bloco cheio na cor, com aria-current e o anel', async () => {
  const { janela, limpar } = await abrirCom('3-projetos');
  try {
    // R-17.4: os projetos do workspace ativo, na ordem, cada um com a marca da própria cor; o ativo selecionado.
    await expect(seletorDeProjetos(janela)).toContainText('Loja');
    await seletorDeProjetos(janela).click();
    await expect(opcoesDoSeletor(janela)).toHaveCount(3);
    for (const [i, chave] of (['c1', 'c2', 'c3'] as const).entries()) {
      const item = opcoesDoSeletor(janela).nth(i);
      await expect(item).toHaveAttribute('data-cor', chave);
      await expect(item).toHaveAccessibleName(['Loja', 'Blog', 'Notas'][i]!);
      await expect(item).toHaveAttribute('data-estado', 'disponivel');
      await expect(item).toHaveAttribute('aria-selected', i === 0 ? 'true' : 'false');
      expect(distancia(await corNaTela(item.locator('[data-marca="cor"]'), 'background-color'), resolverCor('--pc', PALETA[chave].hex))).toBeLessThanOrEqual(1);
    }
    await janela.keyboard.press('Escape');

    // R-17.1: um botão por workspace ("Geral", da cor c1), sem iniciais, com o atalho; o ativo com aria-current e o anel de 2 px
    // na cor, afastado 2 px do --painel.
    await expect(botoesDeWorkspace(janela)).toHaveCount(1);
    const geral = botoesDeWorkspace(janela).nth(0);
    await expect(geral).toHaveAttribute('data-cor', 'c1');
    await expect(geral).toHaveText('');
    await expect(geral).toHaveAccessibleName('Geral · 3 projetos · Ctrl+1');
    await expect(geral).toHaveAttribute('aria-keyshortcuts', 'Control+1');
    await expect(geral).toHaveAttribute('aria-current', 'true');
    await expect(colunaDeWorkspaces(janela).locator('[aria-current]')).toHaveCount(1);
    const pc = PALETA.c1.hex;
    expect(distancia(await corNaTela(geral, 'background-color'), resolverCor('--pc', pc))).toBeLessThanOrEqual(1);
    const anel = await geral.evaluate((e) => getComputedStyle(e).boxShadow);
    expect(anel).toContain(`${rgb(resolverCor('--painel', pc))} 0px 0px 0px 2px`);
    expect(anel).toContain(`${rgb(resolverCor('--pc', pc))} 0px 0px 0px 4px`);

    // 36 px com raio 10 px, numa coluna de 54 px; no pé, "+" ("Adicionar") e "Configurações".
    const caixa = (await geral.boundingBox())!;
    expect([Math.round(caixa.width), Math.round(caixa.height)]).toEqual([36, 36]);
    expect(await geral.evaluate((e) => getComputedStyle(e).borderRadius)).toBe('10px');
    expect((await colunaDeWorkspaces(janela).boundingBox())!.width).toBe(54);
    await expect(pe(janela).getByRole('button')).toHaveCount(2);
    await expect(adicionar(janela)).toBeVisible();
    await expect(pe(janela).getByRole('button', { name: 'Configurações' })).toBeVisible();
  } finally {
    await limpar();
  }
});

test('Ctrl+2 ativa o segundo workspace; Ctrl+Alt+2 (como o AltGr chega) não ativa nada (I11)', async () => {
  const aberto = await abrirComWorkspaces(TRES_WORKSPACES, 'w1-p1');
  const { janela } = aberto;
  try {
    await expect(botoesDeWorkspace(janela)).toHaveCount(3);
    await janela.keyboard.press('Control+Digit2');
    await expect(botoesDeWorkspace(janela).nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(janela).toHaveTitle('Blog 1 — Mimic Labs');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w2-p1' });

    // Pelo teclado do Playwright e por evento despachado com ctrlKey e altKey: nenhum troca o ativo.
    await janela.keyboard.press('Control+Alt+Digit3');
    await despachar(janela, 'Digit3', { ctrlKey: true, altKey: true });
    await despachar(janela, 'Digit1', { ctrlKey: true, altKey: true });
    // A pergunta ao principal vai depois dos eventos: se algum tivesse pedido a troca, ela já teria chegado.
    expect(await ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w2-p1' });
    await expect(botoesDeWorkspace(janela).nth(1)).toHaveAttribute('aria-current', 'true');

    // Prova de que o caminho do despacho chega aos atalhos: o mesmo evento sem Alt ativa.
    await despachar(janela, 'Digit1', { ctrlKey: true, altKey: false });
    await expect(botoesDeWorkspace(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p1' });
  } finally {
    await aberto.limpar();
  }
});

test('a dica do workspace abre pelo foco e mostra nome, quantidade de projetos e "Ctrl+2", fora da área que rola; Esc fecha', async () => {
  const aberto = await abrirComWorkspaces(TRES_WORKSPACES, 'w1-p1');
  const { janela } = aberto;
  try {
    const segundo = botoesDeWorkspace(janela).nth(1);
    await segundo.focus();
    const dica = janela.getByRole('tooltip').filter({ hasText: 'Blog' });
    await expect(dica).toBeVisible();
    await expect(dica).toContainText('1 projeto');
    await expect(dica).toContainText('Ctrl+2');
    // O nome falado já diz tudo (R-17.1): a dica não vira descrição repetida.
    await expect(segundo).toHaveAccessibleName('Blog · 1 projeto · Ctrl+2');
    await expect(segundo).not.toHaveAttribute('aria-describedby', /.+/);
    // A dica fica ao lado do botão (começa depois dele e sai da coluna) e inteira à vista: a lista que rola não a corta. O
    // "inteira à vista" é pelo IntersectionObserver, que desconta o recorte da lista (a caixa sozinha não mostraria o corte).
    const caixaDica = (await dica.boundingBox())!;
    const caixaBotao = (await segundo.boundingBox())!;
    const caixaColuna = (await colunaDeWorkspaces(janela).boundingBox())!;
    expect(caixaDica.x).toBeGreaterThanOrEqual(caixaBotao.x + caixaBotao.width);
    expect(caixaDica.x + caixaDica.width).toBeGreaterThan(caixaColuna.x + caixaColuna.width);
    await expect(dica).toBeInViewport({ ratio: 1 });
    await janela.keyboard.press('Escape');
    await expect(dica).toBeHidden();
  } finally {
    await aberto.limpar();
  }
});

test('nome "<img src=x onerror=alert(1)>" aparece como texto no seletor e na árvore, e a página não ganha img', async () => {
  const pastaDados = pastaTemporaria('mimic-barra-hostil-');
  const projeto = await criarProjeto('basico');
  const nome = '<img src=x onerror=alert(1)>';
  await mkdir(join(pastaDados, 'dados'), { recursive: true });
  await writeFile(join(pastaDados, 'dados', 'projetos.json'), JSON.stringify(montarProjetosJson([{ id: 'p1', nomeExibicao: nome, cor: 'c4', pasta: projeto.pasta }], 'p1')));
  const mimic = await abrirMimic({ pastaDados });
  const { janela } = mimic;
  let dialogos = 0;
  janela.on('dialog', (dialogo) => {
    dialogos++;
    void dialogo.dismiss();
  });
  try {
    await expect(seletorDeProjetos(janela).locator('.seletor-de-projetos__nome')).toHaveText(nome);
    await seletorDeProjetos(janela).click();
    await expect(opcoesDoSeletor(janela)).toHaveCount(1);
    await expect(opcoesDoSeletor(janela).nth(0)).toHaveText(nome);
    await expect(opcoesDoSeletor(janela).nth(0)).toHaveAccessibleName(nome);
    await expect(opcoesDoSeletor(janela).nth(0).locator('img')).toHaveCount(0);
    await janela.keyboard.press('Escape');
    // Nenhuma imagem nasceu do nome: nem a do `src=x`, nem outra fora dos ícones do próprio Mimic (os da coluna e os ícones de
    // arquivo da árvore são `<img>`), nem dentro do seletor; e o `onerror` não rodou (nenhum `alert`, conferido abaixo). A
    // árvore também mostra o nome, no rótulo do topo: como texto.
    await expect(itensDaArvore(janela).first()).toBeVisible();
    await expect(arvore(janela).locator('.arvore__rotulo')).toHaveText(nome);
    await expect(arvore(janela).locator('.arvore__rotulo *')).toHaveCount(0);
    await expect(janela.locator('img[src="x"], img[onerror]')).toHaveCount(0);
    expect(await imagensEstranhas(janela)).toEqual([]);
    await expect(seletorDeProjetos(janela).locator('img')).toHaveCount(0);
    expect(dialogos).toBe(0);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(projeto.pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('clique ativa; teclado: um workspace só na tabulação, setas e Home/End andam, Enter e Espaço ativam', async () => {
  const aberto = await abrirComWorkspaces(TRES_WORKSPACES, 'w1-p1');
  const { janela } = aberto;
  try {
    await expect(botoesDeWorkspace(janela)).toHaveCount(3);
    await botoesDeWorkspace(janela).nth(2).click();
    await expect(botoesDeWorkspace(janela).nth(2)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('w3-p1');

    // Um só na tabulação: o último focado (o clicado).
    await expect(colunaDeWorkspaces(janela).locator('button[data-workspace-id][tabindex="0"]')).toHaveCount(1);
    await botoesDeWorkspace(janela).nth(2).focus();
    await janela.keyboard.press('ArrowUp');
    await expect(botoesDeWorkspace(janela).nth(1)).toBeFocused();
    await janela.keyboard.press('ArrowDown');
    await expect(botoesDeWorkspace(janela).nth(2)).toBeFocused();
    await janela.keyboard.press('ArrowDown');
    await expect(botoesDeWorkspace(janela).nth(0)).toBeFocused();
    await janela.keyboard.press('End');
    await expect(botoesDeWorkspace(janela).nth(2)).toBeFocused();
    await janela.keyboard.press('Home');
    await expect(botoesDeWorkspace(janela).nth(0)).toBeFocused();
    await expect(botoesDeWorkspace(janela).nth(0)).toHaveAttribute('tabindex', '0');

    await janela.keyboard.press('Enter');
    await expect(botoesDeWorkspace(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('Space');
    await expect(botoesDeWorkspace(janela).nth(1)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('w2-p1');

    // Tab sai dos workspaces direto para a barra de módulos (a seguinte na coluna, R-17.1), sem passar pelos outros workspaces.
    await botoesDeWorkspace(janela).nth(1).focus();
    await janela.keyboard.press('Tab');
    await expect.poll(() => focoDentroDe(colunaDeWorkspaces(janela).getByRole('toolbar', { name: 'Módulos' }))).toBe(true);
  } finally {
    await aberto.limpar();
  }
});

test('nove workspaces em 800 × 500: a lista rola, Ctrl+9 ativa o nono e o traz à vista, o "+" fica visível (M8)', async () => {
  const aberto = await abrirComWorkspaces(
    ['Loja', 'Blog', 'Notas', 'Painel', 'API', 'Site', 'Docs', 'App', 'Lab'].map((nome, i) => ({ id: `w${i + 1}`, nome, projetos: 1 })),
    'w1-p1',
  );
  const { mimic, janela } = aberto;
  try {
    await mimic.app.evaluate(({ BrowserWindow }) => {
      const j = BrowserWindow.getAllWindows()[0]!;
      if (j.isMaximized()) j.unmaximize();
      j.setContentSize(800, 500);
    });
    // Nesta máquina a janela de 800 × 500 dá até 2 px CSS a mais pela escala do Windows (como em CA-17.8-janela-baixa).
    await expect.poll(() => janela.evaluate(() => window.innerHeight)).toBeGreaterThanOrEqual(500);
    const altura = await janela.evaluate(() => window.innerHeight);
    expect(altura).toBeLessThanOrEqual(502);
    await expect(botoesDeWorkspace(janela)).toHaveCount(9);
    expect(await listaDeWorkspaces(janela).evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);

    const visivelNaLista = (i: number) =>
      listaDeWorkspaces(janela).evaluate((l, n) => {
        const botao = l.querySelectorAll('button[data-workspace-id]')[n]!.getBoundingClientRect();
        const area = l.getBoundingClientRect();
        return botao.top >= area.top && botao.bottom <= area.bottom;
      }, i);

    expect(await visivelNaLista(8)).toBe(false);
    await janela.keyboard.press('Control+Digit9');
    await expect(botoesDeWorkspace(janela).nth(8)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('w9-p1');
    await expect.poll(() => visivelNaLista(8)).toBe(true);

    // O "+" continua no pé, dentro da janela, e clicável.
    const caixaDoPe = (await adicionar(janela).boundingBox())!;
    expect(caixaDoPe.y + caixaDoPe.height).toBeLessThanOrEqual(altura);
    await expect(adicionar(janela)).toBeVisible();

    // A dica do nono, no fim da janela de 500 px, não passa da borda de baixo.
    await botoesDeWorkspace(janela).nth(8).focus();
    const dicaDoNono = janela.getByRole('tooltip').filter({ hasText: 'Lab' });
    await expect(dicaDoNono).toBeVisible();
    const caixaDoNono = (await dicaDoNono.boundingBox())!;
    expect(caixaDoNono.y + caixaDoNono.height).toBeLessThanOrEqual(altura);
    await janela.keyboard.press('Escape');

    // O botão focado fora da área visível também rola para a vista: com a lista no fim, focar o primeiro o traz.
    await janela.keyboard.press('Control+Digit1');
    await expect(botoesDeWorkspace(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    await listaDeWorkspaces(janela).evaluate((l) => (l.scrollTop = l.scrollHeight));
    await expect.poll(() => visivelNaLista(0)).toBe(false);
    await botoesDeWorkspace(janela).nth(0).focus();
    await expect.poll(() => visivelNaLista(0)).toBe(true);
  } finally {
    await aberto.limpar();
  }
});

test('projeto indisponível: exclamação e "pasta indisponível" na opção do seletor e no botão do workspace; pode ser ativado (R-01.11, R-17.17)', async () => {
  const { janela, limpar } = await abrirCom('pasta-inexistente');
  try {
    // O botão do workspace conta o projeto indisponível que não é o ativo.
    const geral = botoesDeWorkspace(janela).nth(0);
    await expect(geral).toHaveAttribute('data-indisponivel', '1');
    await expect(geral.locator('[data-marca="alerta"]')).toHaveText('!');
    await expect(geral).toHaveAccessibleName(new RegExp(`1 projeto com ${PASTA_INDISPONIVEL_NA_BARRA}`));

    await seletorDeProjetos(janela).click();
    const terceiro = opcao(janela, 'p3');
    await expect(terceiro).toHaveAttribute('data-estado', 'indisponivel');
    await expect(terceiro.locator('[data-marca="alerta"]')).toHaveText('!');
    await expect(terceiro).toHaveAccessibleName(`Notas, ${PASTA_INDISPONIVEL_NA_BARRA}`);
    await terceiro.click();
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('p3');
    // Ativo e indisponível, a árvore (e o seletor do topo dela) sai da tela; o nome fica na barra de título (R-17.3).
    await expect(janela.getByRole('banner', { name: 'Barra de título' }).locator('[data-parte="projeto"]')).toHaveText('Notas');
    // Ativo, ele sai da contagem do botão (os indicadores do botão são dos projetos que não são o ativo).
    await expect(geral).not.toHaveAttribute('data-indisponivel', /.*/);
    // O seletor abre flutuando (Ctrl+Shift+O), com ele selecionado.
    await abrirListaDoSeletor(janela);
    await expect(terceiro).toHaveAttribute('aria-selected', 'true');
    await expect(terceiro).toHaveAttribute('data-estado', 'indisponivel');
    await janela.keyboard.press('Escape');
  } finally {
    await limpar();
  }
});

test('projeto verificando: anel de "carregando" com aria-busy no workspace e "verificando" na opção, até passar a indisponível', async () => {
  // A pasta do terceiro "nunca responde" na sonda (MIMIC_TESTE_PASTAS_MUDAS): cada verificação dura o prazo de 2 s.
  const { janela, limpar } = await abrirCom('3-projetos', (pastas) => ({ MIMIC_TESTE_PASTAS_MUDAS: JSON.stringify([pastas[2]]) }));
  try {
    const geral = botoesDeWorkspace(janela).nth(0);
    await seletorDeProjetos(janela).click();
    const terceiro = opcao(janela, 'p3');
    await expect(terceiro).toHaveAttribute('data-estado', 'indisponivel', { timeout: 10_000 });
    // "Tentar de novo" pelo canal, sem esperar a resposta (o canal só volta no fim da verificação, 2 s depois): verificação
    // nova, que deixa o projeto "verificando" enquanto dura.
    await janela.evaluate(() => {
      void window.mimic.projetos.tentarDeNovo({ projetoId: 'p3' });
    });
    await expect(terceiro).toHaveAttribute('data-estado', 'verificando');
    await expect(terceiro.locator('[data-marca="verificando"]')).toHaveCount(1);
    await expect(terceiro).toHaveAccessibleName(`Notas, ${VERIFICANDO}`);
    await expect(geral).toHaveAttribute('aria-busy', 'true');
    await expect(geral).toHaveAccessibleName(new RegExp(`1 projeto ${VERIFICANDO}`));
    expect(await geral.evaluate((e) => getComputedStyle(e, '::before').getPropertyValue('border-top-style'))).toBe('dashed');
    await expect(terceiro).toHaveAttribute('data-estado', 'indisponivel', { timeout: 5_000 });
    await expect(geral).not.toHaveAttribute('aria-busy', 'true');
  } finally {
    await limpar();
  }
});

test('as montagens da barra (barra-3-projetos, barra-9-projetos, projeto-indisponivel, projeto-verificando) levam a janela ao estado', async () => {
  test.setTimeout(240_000);
  // O que cada estado tem de mostrar depois do `preparar`, pelo seletor (R-17.4).
  const conferir: Record<string, (janela: Page) => Promise<void>> = {
    'barra-3-projetos': async (janela) => {
      await expect.poll(() => quantosProjetosAbertos(janela)).toBe(3);
      expect(await projetosDaBarra(janela)).toHaveLength(3);
    },
    'barra-9-projetos': async (janela) => {
      const projetos = await projetosDaBarra(janela);
      expect(projetos).toHaveLength(9);
      expect(projetos[8]!.ativo).toBe(true);
    },
    'projeto-indisponivel': async (janela) => expect.poll(async () => (await projetosDaBarra(janela))[0]?.estado).toBe('indisponivel'),
    // A pasta lenta segura o "verificando" por DEMORA_DA_PASTA_LENTA_MS: passado o prazo normal de 2 s (com folga), continua.
    'projeto-verificando': async (janela) => {
      await new Promise((pronto) => setTimeout(pronto, 5_000));
      expect((await projetosDaBarra(janela))[0]?.estado).toBe('verificando');
    },
  };
  const nomes = Object.keys(conferir);
  const estados = estadosDaFatia(2).filter((e) => nomes.includes(e.nome));
  expect(estados.map((e) => e.nome)).toEqual(nomes);
  for (const estado of estados) {
    const mimic = await abrirMimic();
    try {
      await estado.preparar(mimic.janela);
      await conferir[estado.nome]!(mimic.janela);
      expect(mimic.violacoesDePolitica()).toEqual([]);
    } finally {
      await mimic.fechar();
    }
  }
});
