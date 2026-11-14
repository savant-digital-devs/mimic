import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ACESSO_NEGADO_NA_ARVORE, maisItensNaArvore, PASTA_VAZIA } from '../../../src/compartilhado/textos';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirComDados, arvore, regiaoComFoco } from '../../apoio/visoes';

// Plano 03, tarefa 12, passo 4 (I20, D-113, D-125). A árvore mínima lista o primeiro nível da pasta do projeto ativo por
// `arvore.listar`: pastas antes, até 2.000 itens com "e mais <n> itens", e os estados vazia, acesso negado e carregando.

// Dívida (plano 04, tarefa 11): a árvore mínima e `arvore.listar` saíram; este teste será reescrito sobre a árvore completa.
// Até lá, só compila: o teto antigo fica aqui e a listagem vem de `arvore.listarPasta`.
const LIMITE_DA_ARVORE_MINIMA = 2_000;

const ICACLS = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'icacls.exe');
const WHOAMI = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'whoami.exe');

function sidAtual(): string {
  const linha = execFileSync(WHOAMI, ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true }).trim();
  const sid = linha.split(',').at(-1)?.replace(/"/g, '');
  if (!sid?.startsWith('S-')) throw new Error('SID do usuário não encontrado');
  return sid;
}

/** Abre a pasta pela tela inicial (o Sistema de teste devolve a pasta) e espera a área principal. */
async function abrirPasta(mimic: MimicAberto, pasta: string): Promise<void> {
  const { janela } = mimic;
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
  await janela.getByRole('main', { name: 'Tela inicial' }).getByRole('button', { name: 'Abrir projeto' }).click();
  await expect(janela.getByRole('main', { name: 'Área principal' })).toBeVisible();
}

const itens = (janela: Page) => arvore(janela).getByRole('treeitem');

test('o nome do projeto no topo e o primeiro nível, pastas antes; setas, Home e End movem sem abrir pastas', async () => {
  const projeto = await criarProjeto('basico');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPasta(mimic, projeto.pasta);
    const nome = basename(projeto.pasta);
    const tree = arvore(janela).getByRole('tree', { name: nome });
    await expect(tree).toBeVisible();
    await expect(arvore(janela).locator('.arvore__rotulo')).toHaveText(nome);
    // A ordem é a do principal (D-125): pastas antes, depois o Collator pt-BR numérico; `.git` não aparece.
    const resposta = (await janela.evaluate(() => window.mimic.projetos.listar({}))) as { valor: { projetos: Array<{ id: string; pastaId: string }> } };
    const { id, pastaId } = resposta.valor.projetos[0]!;
    const listados = (await janela.evaluate((e) => window.mimic.arvore.listarPasta(e), { projetoId: id, pastaId, relativo: '' })) as { valor: { nomes: string[]; tipos: string[] } };
    await expect(itens(janela)).toHaveText(listados.valor.nomes);
    const tipos = listados.valor.tipos;
    expect(tipos.lastIndexOf('pasta')).toBeLessThan(tipos.indexOf('arquivo'));
    expect(listados.valor.nomes).not.toContain('.git');

    // Foco móvel: um item só na tabulação; setas andam, Home e End vão às pontas; nenhuma pasta abre (não há grupo).
    await janela.keyboard.press('Control+Shift+KeyE');
    await expect(itens(janela).first()).toBeFocused();
    await expect(tree.locator('[tabindex="0"]')).toHaveCount(1);
    await janela.keyboard.press('ArrowDown');
    await expect(itens(janela).nth(1)).toBeFocused();
    await expect(itens(janela).nth(1)).toHaveAttribute('aria-selected', 'true');
    await janela.keyboard.press('ArrowRight');
    await expect(itens(janela).nth(1)).toBeFocused();
    await expect(tree.getByRole('group')).toHaveCount(0);
    await janela.keyboard.press('End');
    await expect(itens(janela).last()).toBeFocused();
    await janela.keyboard.press('Home');
    await expect(itens(janela).first()).toBeFocused();
    expect(await regiaoComFoco(janela)).toBe('arvore');
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('pasta vazia mostra "Pasta vazia"', async () => {
  const base = pastaTemporaria('mimic-teste-arvore-vazia-');
  const pasta = join(base, 'vazia');
  mkdirSync(pasta);
  const mimic = await abrirMimic();
  try {
    await abrirPasta(mimic, pasta);
    await expect(arvore(mimic.janela).getByText(PASTA_VAZIA, { exact: true })).toBeVisible();
    await expect(arvore(mimic.janela).getByRole('treeitem')).toHaveCount(0);
  } finally {
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('pasta com 2.001 arquivos mostra os 2.000 primeiros e o texto do resto, sem ação', async () => {
  test.setTimeout(120_000);
  const base = pastaTemporaria('mimic-teste-arvore-grande-');
  const pasta = join(base, 'grande');
  mkdirSync(pasta);
  for (let i = 0; i <= LIMITE_DA_ARVORE_MINIMA; i++) writeFileSync(join(pasta, `arquivo${i}.txt`), '');
  const mimic = await abrirMimic();
  try {
    await abrirPasta(mimic, pasta);
    await expect(itens(mimic.janela)).toHaveCount(LIMITE_DA_ARVORE_MINIMA);
    // D-138 (5): no singular com um item a mais (o texto exato é provado em textos.test.ts).
    const resto = arvore(mimic.janela).getByText(maisItensNaArvore(1), { exact: true });
    await expect(resto).toBeVisible();
    // A última linha não é item nem botão.
    expect(await resto.evaluate((e) => e.getAttribute('role') ?? e.tagName.toLowerCase())).toBe('p');
    await expect(arvore(mimic.janela).getByRole('button')).toHaveCount(0);
  } finally {
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('pasta com leitura negada por icacls mostra "Acesso negado"', async () => {
  const projeto = await criarProjeto('basico');
  const mimic = await abrirMimic();
  const regra = `*${sidAtual()}`;
  try {
    await abrirPasta(mimic, projeto.pasta);
    await expect(itens(mimic.janela).first()).toBeVisible();
    // Nega a listagem depois de aberto (aberto com a leitura negada, o projeto nem entra); recarregar a interface lê de novo.
    execFileSync(ICACLS, [projeto.pasta, '/deny', `${regra}:(RD)`], { windowsHide: true, stdio: 'ignore' });
    await mimic.janela.reload();
    await expect(arvore(mimic.janela).getByText(ACESSO_NEGADO_NA_ARVORE, { exact: true })).toBeVisible();
    await expect(itens(mimic.janela)).toHaveCount(0);
  } finally {
    // Sem negação aplicada, /remove:d não muda nada.
    execFileSync(ICACLS, [projeto.pasta, '/remove:d', regra], { windowsHide: true, stdio: 'ignore' });
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('arvore.listar atrasado mostra o indicador só depois de 200 ms', async () => {
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await expect(itens(janela).first()).toBeVisible();
    // Relógio falso parado (os temporizadores criados daqui em diante são falsos) e a resposta segura na interface.
    await janela.clock.install();
    const agora = await janela.evaluate(() => Date.now());
    await janela.clock.pauseAt(agora + 1_000);
    await janela.evaluate(() => window.mimicTeste!.segurarArvore());

    await janela.evaluate(() => window.mimic.projetos.ativar({ projetoId: 'p2' }));
    await expect(janela).toHaveTitle('Blog — Mimic');
    await expect(arvore(janela).getByRole('tree')).toHaveAttribute('aria-busy', 'true');
    await expect(arvore(janela).locator('.arvore__indicador')).toHaveCount(0);
    await janela.clock.runFor(199);
    await expect(arvore(janela).locator('.arvore__indicador')).toHaveCount(0);
    await janela.clock.runFor(1);
    await expect(arvore(janela).locator('.arvore__indicador')).toBeVisible();

    await janela.evaluate(() => window.mimicTeste!.liberarArvore());
    await expect(itens(janela).first()).toBeVisible();
    await expect(arvore(janela).locator('.arvore__indicador')).toHaveCount(0);
    await expect(arvore(janela).getByRole('tree')).not.toHaveAttribute('aria-busy', 'true');
  } finally {
    await limpar();
  }
});
