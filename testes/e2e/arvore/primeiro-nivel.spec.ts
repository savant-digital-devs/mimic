import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { LIMITE_DA_PASTA } from '../../../src/compartilhado/arvore/contrato';
import { ACESSO_NEGADO_NA_ARVORE, maisItensNaArvore, PASTA_VAZIA } from '../../../src/compartilhado/textos';
import { ALTURA_DA_LINHA } from '../../../src/interface/arvore/virtualizacao';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { textosDaArvoreInteira } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirComDados, arvore, regiaoComFoco } from '../../apoio/visoes';

// A árvore completa no primeiro nível (F-02, D-146, D-149), sobre o lugar do antigo e2e da árvore mínima (plano 03, tarefa
// 12, passo 4; dívida da tarefa 11 do plano 04): o nome do projeto no topo, o primeiro nível na ordem do principal, o foco
// móvel, o teto de `LIMITE_DA_PASTA` com "e mais <n> itens" e os estados vazia, acesso negado e carregando.

const ICACLS = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'icacls.exe');
const WHOAMI = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'whoami.exe');

function sidAtual(): string {
  const linha = execFileSync(WHOAMI, ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true }).trim();
  const sid = linha.split(',').at(-1)?.replace(/"/g, '');
  if (!sid?.startsWith('S-')) throw new Error('SID do usuário não encontrado');
  return sid;
}

/**
 * Abre a pasta pela tela inicial (o Sistema de teste devolve a pasta): sem workspace nenhum, "Abrir pasta…" leva ao diálogo
 * "Novo workspace" com a pasta (R-17.7), confirmado com "Criar"; espera a área principal.
 */
async function abrirPasta(mimic: MimicAberto, pasta: string): Promise<void> {
  const { janela } = mimic;
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
  await janela.getByRole('main', { name: 'Tela inicial' }).getByRole('button', { name: 'Abrir pasta…' }).click();
  const dialogo = janela.getByRole('dialog', { name: 'Novo workspace' });
  await dialogo.getByRole('button', { name: 'Criar' }).click();
  await expect(dialogo).toHaveCount(0);
  await expect(janela.getByRole('main', { name: 'Área principal' })).toBeVisible();
}

const itens = (janela: Page) => arvore(janela).getByRole('treeitem');
/** A linha com o foco, pelo índice na lista inteira (`data-linha`): a virtualização não desenha todas. */
const linhaComFoco = (janela: Page) => janela.evaluate(() => Number((document.activeElement as HTMLElement | null)?.dataset['linha'] ?? -1));

test('o nome do projeto no topo e o primeiro nível inteiro, pastas antes; setas, Home e End movem o foco móvel', async () => {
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
    const listados = (await janela.evaluate((e) => window.mimic.arvore.listarPasta(e), { projetoId: id, pastaId, relativo: '' })) as {
      valor: { nomes: string[]; tipos: string[]; total: number };
    };
    const { nomes, tipos, total } = listados.valor;
    expect(total).toBe(nomes.length);
    expect(tipos.lastIndexOf('pasta')).toBeLessThan(tipos.indexOf('arquivo'));
    expect(nomes).not.toContain('.git');
    await expect(itens(janela).first()).toBeVisible();
    // A lista é virtualizada (D-146): lida inteira rolando, ela é o primeiro nível todo, na mesma ordem.
    expect(await textosDaArvoreInteira(janela)).toEqual(nomes);
    // Todas no primeiro nível, com a posição entre os irmãos (as que estão desenhadas agora).
    await expect(itens(janela).first()).toHaveAttribute('aria-level', '1');
    await expect(itens(janela).first()).toHaveAttribute('aria-setsize', String(nomes.length));
    await expect(itens(janela).first()).toHaveAttribute('aria-posinset', '1');

    // Foco móvel: um item só na tabulação; setas andam, Home e End vão às pontas (End traz a última linha à vista).
    await janela.keyboard.press('Control+Shift+KeyE');
    await expect(itens(janela).first()).toBeFocused();
    await expect(tree.locator('[tabindex="0"]')).toHaveCount(1);
    await janela.keyboard.press('ArrowDown');
    await expect(itens(janela).nth(1)).toBeFocused();
    await expect(itens(janela).nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(itens(janela).nth(1)).toHaveText(nomes[1]!);
    await janela.keyboard.press('ArrowUp');
    await expect(itens(janela).first()).toBeFocused();
    await janela.keyboard.press('End');
    await expect.poll(() => linhaComFoco(janela)).toBe(nomes.length - 1);
    const ultima = tree.locator(`[data-linha="${nomes.length - 1}"]`);
    await expect(ultima).toBeFocused();
    await expect(ultima).toBeInViewport();
    await expect(ultima).toHaveText(nomes.at(-1)!);
    await expect(ultima).toHaveAttribute('aria-posinset', String(nomes.length));
    await expect(tree.locator('[tabindex="0"]')).toHaveCount(1);
    await janela.keyboard.press('Home');
    await expect(itens(janela).first()).toBeFocused();
    await expect(itens(janela).first()).toHaveText(nomes[0]!);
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

const emPtBr = (n: number): string => n.toLocaleString('pt-BR');

test(`pasta com ${emPtBr(LIMITE_DA_PASTA + 1)} arquivos mostra os ${emPtBr(LIMITE_DA_PASTA)} primeiros e a linha "e mais 1 item", sem ação`, async () => {
  // Criar e apagar 50.001 arquivos vazios é o custo deste teste (perto de 20 s nesta máquina); a listagem e o desenho
  // ficam no prazo normal das asserções.
  test.setTimeout(120_000);
  const base = pastaTemporaria('mimic-teste-arvore-grande-');
  const pasta = join(base, 'grande');
  mkdirSync(pasta);
  for (let i = 0; i <= LIMITE_DA_PASTA; i++) writeFileSync(join(pasta, `arquivo${i}.txt`), '');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPasta(mimic, pasta);
    const tree = arvore(janela).getByRole('tree');
    // Os nomes cortados mais a linha "mais": a posição entre irmãos conta as duas.
    await expect(itens(janela).first()).toHaveAttribute('aria-setsize', String(LIMITE_DA_PASTA + 1));
    await expect(itens(janela).first()).toHaveText('arquivo0.txt');
    // Virtualizada (D-146): só as linhas da área visível, com folga, estão no DOM, e a lista rola dentro da área da árvore
    // com a altura de todas as linhas (o espaço das não desenhadas não pode fazer a lista crescer em vez de rolar).
    expect(await itens(janela).count()).toBeLessThan(100);
    const medidas = await tree.evaluate((l) => ({ visivel: l.clientHeight, conteudo: l.scrollHeight, janela: window.innerHeight }));
    expect(medidas.visivel).toBeLessThan(medidas.janela);
    expect(medidas.conteudo).toBe((LIMITE_DA_PASTA + 1) * ALTURA_DA_LINHA);

    await janela.keyboard.press('Control+Shift+KeyE');
    await janela.keyboard.press('End');
    await expect.poll(() => linhaComFoco(janela)).toBe(LIMITE_DA_PASTA);
    const mais = tree.locator(`[data-linha="${LIMITE_DA_PASTA}"]`);
    // D-138 (5): no singular com um item a mais (o texto exato é provado em textos.test.ts).
    await expect(mais).toHaveText(maisItensNaArvore(1));
    await expect(mais).toBeInViewport();
    // A última linha é um item desabilitado: sem seleção, sem expansão e sem botão.
    await expect(mais).toHaveAttribute('aria-disabled', 'true');
    await expect(mais).toHaveAttribute('aria-posinset', String(LIMITE_DA_PASTA + 1));
    await expect(mais).not.toHaveAttribute('aria-selected', /.*/);
    await expect(mais).not.toHaveAttribute('aria-expanded', /.*/);
    await janela.keyboard.press('Enter');
    await expect(mais).not.toHaveAttribute('aria-selected', /.*/);
    // Nenhum botão na lista (no topo do explorador, fora dela, ficam os do seletor de projetos e a lupa, R-17.4).
    await expect(tree.getByRole('button')).toHaveCount(0);
    // Acima dela, o último dos mostrados: `arquivo49999.txt` (ordem numérica, D-125); `arquivo50000.txt` ficou de fora.
    await janela.keyboard.press('ArrowUp');
    const ultimoItem = tree.locator(`[data-linha="${LIMITE_DA_PASTA - 1}"]`);
    await expect(ultimoItem).toBeFocused();
    await expect(ultimoItem).toHaveText(`arquivo${LIMITE_DA_PASTA - 1}.txt`);
    await expect(tree.getByRole('treeitem', { name: `arquivo${LIMITE_DA_PASTA}.txt`, exact: true })).toHaveCount(0);
    expect(mimic.violacoesDePolitica()).toEqual([]);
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

test('arvore.listarPasta atrasado mostra o indicador só depois de 200 ms', async () => {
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
    await expect(janela).toHaveTitle('Blog — Mimic Labs');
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
