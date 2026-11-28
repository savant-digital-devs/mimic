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
import { arvore, imagensEstranhas, itensDaArvore } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 11: a barra de projetos (F-01, R-01.5, R-01.11, R-01.13, R-06.7, R-06.8; auditoria I11 e M8). Dados
// gerados por criarDadosDoMimic: 'Loja', 'Blog', 'Notas'… com c1, c2, c3…, o primeiro ativo.

const barra = (janela: Page) => janela.getByRole('navigation', { name: 'Workspaces' });
const icones = (janela: Page) => barra(janela).locator('[role=option][data-projeto-id]');
const lista = (janela: Page) => barra(janela).locator('.barra-de-projetos__lista');
const abrirProjetoDaBarra = (janela: Page) => barra(janela).getByRole('button', { name: 'Abrir projeto' });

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

test('três projetos: botões com as iniciais e a cor de cada um; o ativo com aria-current e o anel do mockup', async () => {
  const { janela, pastas, limpar } = await abrirCom('3-projetos');
  try {
    await expect(icones(janela)).toHaveCount(3);
    await expect(icones(janela)).toHaveText(['LO', 'BL', 'NO']);
    for (const [i, cor] of (['c1', 'c2', 'c3'] as const).entries()) {
      const icone = icones(janela).nth(i);
      await expect(icone).toHaveAttribute('data-cor', cor);
      await expect(icone).toHaveAccessibleName(`${['Loja', 'Blog', 'Notas'][i]} (${pastas[i]})`);
      await expect(icone).toHaveAttribute('aria-keyshortcuts', `Control+${i + 1}`);
      await expect(icone).toHaveAttribute('data-estado', 'disponivel');
    }
    await expect(icones(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    await expect(barra(janela).locator('[aria-current]')).toHaveCount(1);

    // Ativo: fundo --pc (a cor dele), sigla --sobre-cor e o anel de 2 px --pc afastado 2 px do --painel.
    const ativo = icones(janela).nth(0);
    const pc = PALETA.c1.hex;
    expect(distancia(await corNaTela(ativo, 'background-color'), resolverCor('--pc', pc))).toBeLessThanOrEqual(1);
    expect(distancia(await corNaTela(ativo, 'color'), resolverCor('--sobre-cor', pc))).toBeLessThanOrEqual(1);
    const anel = await ativo.evaluate((e) => getComputedStyle(e).boxShadow);
    expect(anel).toContain(`${rgb(resolverCor('--painel', pc))} 0px 0px 0px 2px`);
    expect(anel).toContain(`${rgb(resolverCor('--pc', pc))} 0px 0px 0px 4px`);

    // Inativos: 30% da própria cor sobre a base do inativo, sigla --texto, sem anel.
    for (const [i, chave] of ([[1, 'c2'], [2, 'c3']] as const)) {
      const icone = icones(janela).nth(i);
      expect(distancia(await corNaTela(icone, 'background-color'), resolverCor('--projeto-inativo-fundo', PALETA[chave].hex))).toBeLessThanOrEqual(1);
      expect(distancia(await corNaTela(icone, 'color'), resolverCor('--texto', PALETA[chave].hex))).toBeLessThanOrEqual(1);
      expect(await icone.evaluate((e) => getComputedStyle(e).boxShadow)).toBe('none');
    }

    // 36 px com raio 10 px, numa barra de 54 px; "Abrir projeto" no pé e nada de "Configurações" (D-104).
    const caixa = (await icones(janela).nth(1).boundingBox())!;
    expect([caixa.width, caixa.height]).toEqual([36, 36]);
    expect(await icones(janela).nth(1).evaluate((e) => getComputedStyle(e).borderRadius)).toBe('10px');
    expect((await barra(janela).boundingBox())!.width).toBe(54);
    await expect(barra(janela).getByRole('button')).toHaveCount(4);
  } finally {
    await limpar();
  }
});

test('Ctrl+2 ativa o segundo; Ctrl+Alt+2 (como o AltGr chega) não ativa nada (I11)', async () => {
  const { janela, limpar } = await abrirCom('3-projetos');
  try {
    await expect(icones(janela)).toHaveCount(3);
    await janela.keyboard.press('Control+Digit2');
    await expect(icones(janela).nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(janela).toHaveTitle('Blog — Mimic Labs');
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('p2');

    // Pelo teclado do Playwright e por evento despachado com ctrlKey e altKey: nenhum troca o ativo.
    await janela.keyboard.press('Control+Alt+Digit3');
    await despachar(janela, 'Digit3', { ctrlKey: true, altKey: true });
    await despachar(janela, 'Digit1', { ctrlKey: true, altKey: true });
    // A pergunta ao principal vai depois dos eventos: se algum tivesse pedido a troca, ela já teria chegado.
    expect(await ativoNoPrincipal(janela)).toBe('p2');
    await expect(icones(janela).nth(1)).toHaveAttribute('aria-current', 'true');

    // Prova de que o caminho do despacho chega aos atalhos: o mesmo evento sem Alt ativa.
    await despachar(janela, 'Digit1', { ctrlKey: true, altKey: false });
    await expect(icones(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('p1');
  } finally {
    await limpar();
  }
});

test('a dica abre pelo foco e mostra nome, caminho e "Ctrl+2", fora da área que rola; Esc fecha', async () => {
  const { janela, pastas, limpar } = await abrirCom('3-projetos');
  try {
    const segundo = icones(janela).nth(1);
    await segundo.focus();
    const dica = janela.getByRole('tooltip').filter({ hasText: 'Blog' });
    await expect(dica).toBeVisible();
    await expect(dica).toContainText(pastas[1]!);
    await expect(dica.locator('kbd')).toHaveText('Ctrl+2');
    // A descrição do leitor de tela não repete nome e caminho (já são o nome acessível): só o atalho.
    await expect(segundo).toHaveAccessibleDescription('Ctrl+2');
    // A dica fica ao lado do ícone (começa depois dele e sai da barra) e inteira à vista: a lista que rola não a corta. O
    // "inteira à vista" é pelo IntersectionObserver, que desconta o recorte da lista (a caixa sozinha não mostraria o corte).
    // Pode cobrir a borda da barra, como o menu do mockup (`.menu` em left: 50px numa barra de 54).
    const caixaDica = (await dica.boundingBox())!;
    const caixaIcone = (await segundo.boundingBox())!;
    const caixaBarra = (await barra(janela).boundingBox())!;
    expect(caixaDica.x).toBeGreaterThanOrEqual(caixaIcone.x + caixaIcone.width);
    expect(caixaDica.x + caixaDica.width).toBeGreaterThan(caixaBarra.x + caixaBarra.width);
    await expect(dica).toBeInViewport({ ratio: 1 });
    await janela.keyboard.press('Escape');
    await expect(dica).toBeHidden();
  } finally {
    await limpar();
  }
});

test('nome "<img src=x onerror=alert(1)>" aparece como texto e a página não ganha img', async () => {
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
    await expect(icones(janela)).toHaveCount(1);
    await expect(icones(janela).nth(0)).toHaveText('IM');
    await expect(icones(janela).nth(0)).toHaveAccessibleName(`${nome} (${projeto.pasta})`);
    await icones(janela).nth(0).focus();
    await expect(janela.getByRole('tooltip').filter({ hasText: nome })).toBeVisible();
    // Nenhuma imagem nasceu do nome: nem a do `src=x`, nem outra fora dos ícones do próprio Mimic (o da barra de título e os
    // ícones de arquivo da árvore são `<img>`), nem dentro da barra de projetos ou da dica; e o `onerror` não rodou (nenhum
    // `alert`, conferido abaixo). A árvore também mostra o nome, no rótulo do topo: como texto.
    await expect(itensDaArvore(janela).first()).toBeVisible();
    await expect(arvore(janela).locator('.arvore__rotulo')).toHaveText(nome);
    await expect(arvore(janela).locator('.arvore__rotulo *')).toHaveCount(0);
    await expect(janela.locator('img[src="x"], img[onerror]')).toHaveCount(0);
    expect(await imagensEstranhas(janela)).toEqual([]);
    await expect(barra(janela).locator('img')).toHaveCount(0);
    expect(dialogos).toBe(0);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(projeto.pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('clique ativa; teclado: um ícone só na tabulação, setas e Home/End andam, Enter e Espaço ativam', async () => {
  const { janela, limpar } = await abrirCom('3-projetos');
  try {
    await expect(icones(janela)).toHaveCount(3);
    await icones(janela).nth(2).click();
    await expect(icones(janela).nth(2)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('p3');

    // Um só na tabulação: o último focado (o clicado).
    await expect(barra(janela).locator('[role=option][data-projeto-id][tabindex="0"]')).toHaveCount(1);
    await icones(janela).nth(2).focus();
    await janela.keyboard.press('ArrowUp');
    await expect(icones(janela).nth(1)).toBeFocused();
    await janela.keyboard.press('ArrowDown');
    await expect(icones(janela).nth(2)).toBeFocused();
    await janela.keyboard.press('ArrowDown');
    await expect(icones(janela).nth(0)).toBeFocused();
    await janela.keyboard.press('End');
    await expect(icones(janela).nth(2)).toBeFocused();
    await janela.keyboard.press('Home');
    await expect(icones(janela).nth(0)).toBeFocused();
    await expect(icones(janela).nth(0)).toHaveAttribute('tabindex', '0');

    await janela.keyboard.press('Enter');
    await expect(icones(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('Space');
    await expect(icones(janela).nth(1)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('p2');

    // Tab sai dos ícones direto para "Abrir projeto".
    await janela.keyboard.press('Tab');
    await expect(abrirProjetoDaBarra(janela)).toBeFocused();
  } finally {
    await limpar();
  }
});

test('nove projetos em 800 × 500: a lista rola, Ctrl+9 ativa o nono e o traz à vista, "Abrir projeto" fica visível (M8)', async () => {
  const { mimic, janela, limpar } = await abrirCom('9-projetos');
  try {
    await mimic.app.evaluate(({ BrowserWindow }) => {
      const j = BrowserWindow.getAllWindows()[0]!;
      if (j.isMaximized()) j.unmaximize();
      j.setContentSize(800, 500);
    });
    await expect.poll(() => janela.evaluate(() => window.innerHeight)).toBe(500);
    await expect(icones(janela)).toHaveCount(9);
    expect(await lista(janela).evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);

    const visivelNaLista = (i: number) =>
      lista(janela).evaluate((l, n) => {
        const icone = l.querySelectorAll('[role=option][data-projeto-id]')[n]!.getBoundingClientRect();
        const area = l.getBoundingClientRect();
        return icone.top >= area.top && icone.bottom <= area.bottom;
      }, i);

    expect(await visivelNaLista(8)).toBe(false);
    await janela.keyboard.press('Control+Digit9');
    await expect(icones(janela).nth(8)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('p9');
    await expect.poll(() => visivelNaLista(8)).toBe(true);

    // "Abrir projeto" continua no pé, dentro da janela, e clicável.
    const pe = (await abrirProjetoDaBarra(janela).boundingBox())!;
    expect(pe.y + pe.height).toBeLessThanOrEqual(500);
    await expect(abrirProjetoDaBarra(janela)).toBeVisible();

    // A dica do nono, no fim da janela de 500 px, não passa da borda de baixo.
    await icones(janela).nth(8).focus();
    const dicaDoNono = janela.getByRole('tooltip').filter({ hasText: 'Lab' });
    await expect(dicaDoNono).toBeVisible();
    const caixaDoNono = (await dicaDoNono.boundingBox())!;
    expect(caixaDoNono.y + caixaDoNono.height).toBeLessThanOrEqual(500);
    await janela.keyboard.press('Escape');

    // O ícone focado fora da área visível também rola para a vista: com a lista no fim, focar o primeiro o traz.
    await janela.keyboard.press('Control+Digit1');
    await expect(icones(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    await lista(janela).evaluate((l) => (l.scrollTop = l.scrollHeight));
    await expect.poll(() => visivelNaLista(0)).toBe(false);
    await icones(janela).nth(0).focus();
    await expect.poll(() => visivelNaLista(0)).toBe(true);
  } finally {
    await limpar();
  }
});

test('projeto indisponível: exclamação, traço e "pasta indisponível" na descrição; pode ser ativado (R-01.11)', async () => {
  const { janela, limpar } = await abrirCom('pasta-inexistente');
  try {
    const terceiro = icones(janela).nth(2);
    await expect(terceiro).toHaveAttribute('data-estado', 'indisponivel');
    await expect(terceiro.locator('.projeto-alerta')).toHaveText('!');
    await expect(terceiro).toHaveAccessibleDescription(new RegExp(PASTA_INDISPONIVEL_NA_BARRA));
    // O traço diagonal --esmaecido sobre o ícone.
    const traco = await terceiro.evaluate((e) => getComputedStyle(e, '::after').getPropertyValue('content'));
    expect(traco).not.toBe('none');
    await terceiro.click();
    await expect(terceiro).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => ativoNoPrincipal(janela)).toBe('p3');
    // Mesmo ativo, o indisponível mantém a sigla --texto sobre o fundo de inativo.
    expect(distancia(await corNaTela(terceiro, 'background-color'), resolverCor('--projeto-inativo-fundo', PALETA.c3.hex))).toBeLessThanOrEqual(1);
  } finally {
    await limpar();
  }
});

test('projeto verificando: anel de "carregando" com aria-busy e "verificando" na descrição, até passar a indisponível', async () => {
  // A pasta do terceiro "nunca responde" na sonda (MIMIC_TESTE_PASTAS_MUDAS): cada verificação dura o prazo de 2 s.
  const { janela, limpar } = await abrirCom('3-projetos', (pastas) => ({ MIMIC_TESTE_PASTAS_MUDAS: JSON.stringify([pastas[2]]) }));
  try {
    const terceiro = icones(janela).nth(2);
    await expect(terceiro).toHaveAttribute('data-estado', 'indisponivel', { timeout: 10_000 });
    // "Tentar de novo" pelo canal, sem esperar a resposta (o canal só volta no fim da verificação, 2 s depois): verificação
    // nova, que deixa o projeto "verificando" enquanto dura.
    await janela.evaluate(() => {
      void window.mimic.projetos.tentarDeNovo({ projetoId: 'p3' });
    });
    await expect(terceiro).toHaveAttribute('data-estado', 'verificando');
    await expect(terceiro).toHaveAttribute('aria-busy', 'true');
    await expect(terceiro).toHaveAccessibleDescription(new RegExp(VERIFICANDO));
    expect(await terceiro.evaluate((e) => getComputedStyle(e, '::before').getPropertyValue('border-top-style'))).toBe('dashed');
    await expect(terceiro).toHaveAttribute('data-estado', 'indisponivel', { timeout: 5_000 });
    await expect(terceiro).not.toHaveAttribute('aria-busy', 'true');
  } finally {
    await limpar();
  }
});

test('as montagens da barra (barra-3-projetos, barra-9-projetos, projeto-indisponivel, projeto-verificando) levam a janela ao estado', async () => {
  test.setTimeout(180_000);
  // O que cada estado tem de mostrar depois do `preparar`.
  const conferir: Record<string, (janela: Page) => Promise<void>> = {
    'barra-3-projetos': (janela) => expect(icones(janela)).toHaveCount(3),
    'barra-9-projetos': (janela) => expect(icones(janela).nth(8)).toHaveAttribute('aria-current', 'true'),
    'projeto-indisponivel': (janela) => expect(icones(janela).nth(0)).toHaveAttribute('data-estado', 'indisponivel'),
    // A pasta lenta segura o "verificando" por DEMORA_DA_PASTA_LENTA_MS: passado o prazo normal de 2 s (com folga), continua.
    'projeto-verificando': async (janela) => {
      await new Promise((pronto) => setTimeout(pronto, 5_000));
      await expect(icones(janela).nth(0)).toHaveAttribute('data-estado', 'verificando');
      await expect(icones(janela).nth(0)).toHaveAttribute('aria-busy', 'true');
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
