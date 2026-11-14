// CA-02.4 (fatia 03, dívida da D-143), D-146: uma pasta com 20.000 filhos diretos. A primeira tela aparece em até 1 s depois do
// clique na pasta, nenhuma tarefa longa da interface passa de 100 ms durante a abertura e a rolagem até o fim, e um clique numa
// linha responde (seleção desenhada) em até 100 ms no percentil 95. Os tempos são medidos na própria página, com
// `performance.now()` (do `pointerdown` do clique ao quadro desenhado depois da mudança) e o `PerformanceObserver` de
// `longtask`; os números vão para saida/relatorios/arvore-CA-02.4.json e para o console. Os tetos são os do critério e não se
// afrouxam.
//
// Um Mimic só para os três testes (criar e apagar 20.000 arquivos é o custo de preparação): cada teste fecha a pasta, se
// aberta, e a abre de novo, o que descarta a listagem e lê a pasta outra vez (D-149).
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { percentil } from '../apoio/estatistica';
import { esperarObservacao, linhaDoNome, linhaDoRelativo, listaDaArvore } from '../apoio/arvore-na-interface';
import { abrirMimic, type MimicAberto } from '../apoio/abrir-mimic';
import { abrirPelaInterface, itensDaArvore } from '../apoio/projetos-na-interface';
import { pastaTemporaria } from '../apoio/temporaria';

const FILHOS = 20_000;
/** CA-02.4: primeira tela em até 1 s. */
const LIMITE_PRIMEIRA_TELA_MS = 1_000;
/** CA-02.4: nenhuma tarefa da interface acima de 100 ms. */
const LIMITE_TAREFA_MS = 100;
/** CA-02.4: clique em até 100 ms no percentil 95. */
const LIMITE_CLIQUE_P95_MS = 100;
const CLIQUES = 100;
const RELATORIO = resolve('saida', 'relatorios', 'arvore-CA-02.4.json');

let base: string;
let mimic: MimicAberto;
let janela: Page;

function registrar(chave: string, valor: unknown): void {
  mkdirSync(resolve('saida', 'relatorios'), { recursive: true });
  const atual = existsSync(RELATORIO) ? (JSON.parse(readFileSync(RELATORIO, 'utf8')) as Record<string, unknown>) : {};
  atual[chave] = valor;
  writeFileSync(RELATORIO, `${JSON.stringify(atual, null, 2)}\n`);
  console.log(`CA-02.4 ${chave} ${JSON.stringify(valor)}`);
}

test.beforeAll(async () => {
  test.setTimeout(180_000);
  rmSync(RELATORIO, { force: true });
  base = pastaTemporaria('mimic-desempenho-ca-02-4-');
  const pasta = join(base, 'projeto');
  mkdirSync(join(pasta, 'grande'), { recursive: true });
  for (let i = 0; i < FILHOS; i++) writeFileSync(join(pasta, 'grande', `arquivo${i}.txt`), '');
  writeFileSync(join(pasta, 'leia.md'), '');
  mimic = await abrirMimic();
  janela = mimic.janela;
  await abrirPelaInterface(mimic, pasta);
  await expect(itensDaArvore(janela)).toHaveCount(2);
  // A observação ligada e a releitura que ela pede já passaram: nada da partida cai dentro das medições.
  await esperarObservacao(janela, 'ativa');
});

test.afterAll(async () => {
  test.setTimeout(180_000);
  await mimic?.fechar();
  if (base) rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

/** Fecha a pasta grande, se aberta, e volta ao topo da lista. */
async function fecharGrande(): Promise<void> {
  await listaDaArvore(janela).evaluate((l) => (l.scrollTop = 0));
  const grande = linhaDoNome(janela, 'grande');
  if ((await grande.getAttribute('aria-expanded')) === 'true') await grande.click();
  await expect(grande).toHaveAttribute('aria-expanded', 'false');
  await expect(itensDaArvore(janela)).toHaveCount(2);
}

/** Liga a coleta de tarefas longas da página (zera a anterior). */
async function coletarTarefasLongas(): Promise<void> {
  await janela.evaluate(() => {
    const w = window as unknown as { __longas: number[]; __observadorDeLongas?: PerformanceObserver };
    w.__observadorDeLongas?.disconnect();
    w.__longas = [];
    w.__observadorDeLongas = new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) w.__longas.push(e.duration);
    });
    w.__observadorDeLongas.observe({ type: 'longtask' });
  });
}

const tarefasLongas = () =>
  janela.evaluate(async () => {
    // As entradas chegam ao observador depois da tarefa: um quadro e uma volta do laço antes de ler.
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    return [...(window as unknown as { __longas: number[] }).__longas];
  });

/**
 * Prepara, na página, a medição da abertura: do `pointerdown` do próximo clique até o quadro desenhado em que a primeira linha
 * filha (`grande\arquivo0.txt`) e a área visível inteira estão no DOM.
 */
async function prepararMedidaDaAbertura(): Promise<void> {
  await janela.evaluate(() => {
    const w = window as unknown as { __abertura: Promise<number> };
    w.__abertura = new Promise<number>((resolver) => {
      const lista = document.querySelector<HTMLElement>('aside[data-regiao="arvore"] [role="tree"]')!;
      let inicio: number | null = null;
      document.addEventListener('pointerdown', () => (inicio = performance.now()), { capture: true, once: true });
      const cheia = () => {
        const linhasVisiveis = Math.ceil(lista.clientHeight / 24);
        const desenhadas = lista.querySelectorAll('[role="treeitem"]').length;
        return lista.querySelector('[data-foco="item:grande\\\\arquivo0.txt"]') !== null && desenhadas >= linhasVisiveis;
      };
      const observador = new MutationObserver(() => {
        if (inicio === null || !cheia()) return;
        observador.disconnect();
        const comeco = inicio;
        requestAnimationFrame(() => setTimeout(() => resolver(performance.now() - comeco), 0));
      });
      observador.observe(lista, { childList: true, subtree: true });
    });
  });
}

test('CA-02.4: @tempo a primeira tela da pasta de 20.000 filhos aparece em até 1 s depois do clique', async () => {
  await fecharGrande();
  await prepararMedidaDaAbertura();
  await linhaDoNome(janela, 'grande').click();
  const ms = await janela.evaluate(() => (window as unknown as { __abertura: Promise<number> }).__abertura);
  registrar('primeiraTelaMs', Math.round(ms));
  await expect(linhaDoRelativo(janela, 'grande\\arquivo0.txt')).toBeVisible();
  await expect(linhaDoRelativo(janela, 'grande\\arquivo0.txt')).toHaveAttribute('aria-setsize', String(FILHOS));
  // Virtualizada (D-146): só a janela visível com folga no DOM.
  expect(await itensDaArvore(janela).count()).toBeLessThan(100);
  expect(ms, 'do clique à primeira tela desenhada (ms)').toBeLessThanOrEqual(LIMITE_PRIMEIRA_TELA_MS);
});

test('CA-02.4: @tempo nenhuma tarefa longa passa de 100 ms durante a abertura e a rolagem até o fim', async () => {
  test.setTimeout(120_000);
  await fecharGrande();
  // Controle positivo: uma tarefa de 150 ms feita de propósito é vista pelo observador (a medição não passa por vazia).
  await coletarTarefasLongas();
  await janela.evaluate(() => new Promise<void>((r) => setTimeout(() => {
    const fim = performance.now() + 150;
    while (performance.now() < fim) { /* ocupa a linha da página */ }
    r();
  }, 0)));
  expect(Math.max(0, ...(await tarefasLongas())), 'o observador de longtask vê a tarefa de controle').toBeGreaterThanOrEqual(140);
  await coletarTarefasLongas();
  await prepararMedidaDaAbertura();
  await linhaDoNome(janela, 'grande').click();
  await janela.evaluate(() => (window as unknown as { __abertura: Promise<number> }).__abertura);
  const naAbertura = await tarefasLongas();

  // Rolagem até o fim, um passo de duas alturas visíveis por quadro, como uma rolagem rápida; os intervalos entre quadros
  // ficam de evidência (fluidez), sem teto próprio no critério.
  const rolagem = await listaDaArvore(janela).evaluate(async (lista) => {
    const quadros: number[] = [];
    let anterior = performance.now();
    while (lista.scrollTop + lista.clientHeight < lista.scrollHeight - 1) {
      lista.scrollTop += lista.clientHeight * 2;
      await new Promise((r) => requestAnimationFrame(r));
      const agora = performance.now();
      quadros.push(agora - anterior);
      anterior = agora;
    }
    for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
    const ordenados = [...quadros].sort((a, b) => a - b);
    return { quadros: quadros.length, maiorQuadroMs: ordenados.at(-1) ?? 0, p95QuadroMs: ordenados[Math.floor(ordenados.length * 0.95)] ?? 0, mediaQuadroMs: quadros.reduce((s, q) => s + q, 0) / Math.max(1, quadros.length) };
  });
  const ultima = linhaDoRelativo(janela, `grande\\arquivo${FILHOS - 1}.txt`);
  await expect(ultima).toBeInViewport();
  const todas = await tarefasLongas();
  registrar('tarefasLongas', {
    naAberturaMs: naAbertura.map(Math.round),
    naAberturaERolagemMs: todas.map(Math.round),
    maiorMs: Math.round(Math.max(0, ...todas)),
    rolagem: { ...rolagem, maiorQuadroMs: Math.round(rolagem.maiorQuadroMs), p95QuadroMs: Math.round(rolagem.p95QuadroMs), mediaQuadroMs: Math.round(rolagem.mediaQuadroMs * 10) / 10 },
  });
  expect(rolagem.quadros).toBeGreaterThan(10);
  for (const ms of todas) expect(ms, 'tarefa longa da interface (ms)').toBeLessThanOrEqual(LIMITE_TAREFA_MS);
});

test('CA-02.4: @tempo 100 cliques em linhas têm o percentil 95 da resposta até 100 ms', async () => {
  test.setTimeout(120_000);
  await fecharGrande();
  await linhaDoNome(janela, 'grande').click();
  await expect(linhaDoRelativo(janela, 'grande\\arquivo0.txt')).toBeVisible();
  // Do `pointerdown` ao quadro desenhado depois de a linha clicada ficar com `aria-selected="true"`.
  await janela.evaluate(() => {
    const w = window as unknown as { __cliques: number[] };
    w.__cliques = [];
    document.addEventListener(
      'pointerdown',
      (evento) => {
        const li = (evento.target as Element).closest<HTMLElement>('[role="treeitem"]');
        if (!li) return;
        const inicio = performance.now();
        const fim = () => requestAnimationFrame(() => setTimeout(() => w.__cliques.push(performance.now() - inicio), 0));
        if (li.getAttribute('aria-selected') === 'true') return fim();
        const observador = new MutationObserver(() => {
          if (li.getAttribute('aria-selected') !== 'true') return;
          observador.disconnect();
          fim();
        });
        observador.observe(li, { attributes: true, attributeFilter: ['aria-selected'] });
      },
      { capture: true },
    );
  });
  for (let i = 0; i < CLIQUES; i++) {
    // Linhas 1 a 20 da pasta, alternadas, para cada clique trocar a seleção.
    const alvo = linhaDoRelativo(janela, `grande\\arquivo${(i * 7) % 20}.txt`);
    await alvo.click();
    await expect.poll(() => janela.evaluate(() => (window as unknown as { __cliques: number[] }).__cliques.length)).toBe(i + 1);
    await expect(alvo).toHaveAttribute('aria-selected', 'true');
  }
  const tempos = await janela.evaluate(() => (window as unknown as { __cliques: number[] }).__cliques);
  const p95 = percentil(tempos, 95);
  registrar('cliques', { quantos: tempos.length, p50Ms: Math.round(percentil(tempos, 50) * 10) / 10, p95Ms: Math.round(p95 * 10) / 10, maiorMs: Math.round(Math.max(...tempos) * 10) / 10 });
  expect(tempos).toHaveLength(CLIQUES);
  expect(p95, 'resposta do clique, percentil 95 (ms)').toBeLessThanOrEqual(LIMITE_CLIQUE_P95_MS);
});
