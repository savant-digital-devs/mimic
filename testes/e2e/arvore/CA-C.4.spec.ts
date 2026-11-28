import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { ACESSO_NEGADO_NA_ARVORE, FECHAR_PROJETO } from '../../../src/compartilhado/textos';
import { esperarObservacao, linhaDoNome, linhaDoRelativo, negarLeitura, projetoAtivo, quandoNoDisco, rolagemDaLista, rolarPara } from '../../apoio/arvore-na-interface';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirMenu } from '../../apoio/configuracoes-do-projeto';
import { abrirPelaInterface, ativarProjetoPeloSeletor, botoesDeWorkspace, itensDaArvore, projetoNoPrincipal, quantosProjetosAbertos } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirComDados, regiaoComFoco } from '../../apoio/visoes';

// CA-C.4 (fatia 03, dívida da D-143), D-149 e R-02.5: as pastas abertas, a seleção e a rolagem voltam ao trocar de projeto e
// voltar (só na sessão: fechar o projeto esquece); "Acesso negado" só na pasta negada, com o projeto disponível (D-148), e
// reavaliado ao fechar e abrir; a troca só de caixa aparece em até 2 s e não fecha a pasta aberta nem perde a seleção.
// Plano 18a, tarefa 17: a troca de projeto é pelo seletor de projetos (R-17.4; os ícones saíram da coluna) e a pasta fechada
// volta por "Abrir pasta…" e "Adicionar a" (R-17.7).

/** CA-C.4: até 2 s entre a renomeação no disco e a árvore. Não se afrouxa. */
const PRAZO_MS = 2_000;

/** Acrescenta `a` (com 30 arquivos) e `a\b` (com 30 arquivos) à pasta do projeto. */
function criarAeB(pasta: string): void {
  mkdirSync(join(pasta, 'a', 'b'), { recursive: true });
  for (let i = 0; i < 30; i++) {
    writeFileSync(join(pasta, 'a', `doc${i}.txt`), '');
    writeFileSync(join(pasta, 'a', 'b', `fundo${i}.txt`), '');
  }
}

test('CA-C.4: abrir a e a\\b, trocar de projeto e voltar mantém as duas abertas e a mesma rolagem', async () => {
  const { mimic, pastas, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    // `a` e `a\b` criadas com a observação já ligada (a releitura da ligação passou): a observação as traz para a raiz.
    await esperarObservacao(janela, 'ativa');
    criarAeB(pastas[0]!);
    const a = linhaDoNome(janela, 'a');
    await a.click();
    await expect(a).toHaveAttribute('aria-expanded', 'true');
    const b = linhaDoRelativo(janela, 'a\\b');
    await b.click();
    await expect(b).toHaveAttribute('aria-expanded', 'true');
    await expect(linhaDoRelativo(janela, 'a\\b\\fundo0.txt')).toBeVisible();
    const rolagem = await rolarPara(janela, 15 * 24 + 7);
    const escolhida = linhaDoRelativo(janela, 'a\\b\\fundo20.txt');
    await escolhida.click();
    await expect(escolhida).toHaveAttribute('aria-selected', 'true');
    expect(await rolagemDaLista(janela)).toBe(rolagem);

    await ativarProjetoPeloSeletor(janela, 'Blog');
    await expect(janela).toHaveTitle('Blog — Mimic Labs');
    await expect(linhaDoNome(janela, 'a')).toHaveCount(0);
    await expect(itensDaArvore(janela).first()).toBeVisible();

    await ativarProjetoPeloSeletor(janela, 'Loja');
    await expect(janela).toHaveTitle('Loja — Mimic Labs');
    // A linha escolhida (dentro de `a\b`) de volta, selecionada, na mesma rolagem e à vista.
    await expect(escolhida).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => rolagemDaLista(janela)).toBe(rolagem);
    await expect(escolhida).toBeInViewport();
    // `a` e `a\b` ficam acima da janela desenhada nesta rolagem (virtualização): rolando ao topo, as duas abertas.
    await rolarPara(janela, 0);
    await expect(a).toHaveAttribute('aria-expanded', 'true');
    await expect(b).toHaveAttribute('aria-expanded', 'true');
  } finally {
    await limpar();
  }
});

test('fechar o projeto e abri-lo de novo não traz as pastas abertas (D-149, D-157 (5))', async () => {
  const { mimic, pastas, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await esperarObservacao(janela, 'ativa');
    criarAeB(pastas[0]!);
    const a = linhaDoNome(janela, 'a');
    await a.click();
    await expect(a).toHaveAttribute('aria-expanded', 'true');
    const menu = await abrirMenu(janela, 0);
    await menu.getByRole('menuitem', { name: FECHAR_PROJETO }).click();
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(2);

    await abrirPelaInterface(mimic, pastas[0]!);
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(3);
    expect((await projetoAtivo(janela)).caminho).toBe(pastas[0]);
    await expect(linhaDoNome(janela, 'a')).toHaveAttribute('aria-expanded', 'false');
    await expect(linhaDoRelativo(janela, 'a\\b')).toHaveCount(0);
  } finally {
    await limpar();
  }
});

test('CA-C.4: pasta com leitura negada mostra "Acesso negado" dentro dela e, restaurada a ACL, fechar e abrir mostra o conteúdo', async () => {
  const { mimic, pastas, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  const negada = join(pastas[0]!, 'negada');
  mkdirSync(negada);
  writeFileSync(join(negada, 'segredo.txt'), '');
  const acl = negarLeitura(negada);
  try {
    const linha = linhaDoNome(janela, 'negada');
    await linha.click();
    await expect(linha).toHaveAttribute('aria-expanded', 'true');
    // A linha de estado, desabilitada, no nível de baixo; nenhum filho.
    const estado = itensDaArvore(janela).filter({ hasText: ACESSO_NEGADO_NA_ARVORE });
    await expect(estado).toHaveCount(1);
    await expect(estado).toHaveAttribute('aria-disabled', 'true');
    await expect(estado).toHaveAttribute('aria-level', '2');
    await expect(linhaDoRelativo(janela, 'negada\\segredo.txt')).toHaveCount(0);
    // O erro fica só na pasta (D-148): o projeto continua disponível e as outras pastas abrem.
    const { projetoId } = await projetoAtivo(janela);
    expect((await projetoNoPrincipal(janela, projetoId))?.estado).toBe('disponivel');
    await linhaDoNome(janela, 'src').click();
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toBeVisible();

    acl.restaurar();
    await linha.click();
    await expect(linha).toHaveAttribute('aria-expanded', 'false');
    await linha.click();
    await expect(linhaDoRelativo(janela, 'negada\\segredo.txt')).toBeVisible();
    await expect(estado).toHaveCount(0);
  } finally {
    acl.restaurar();
    await limpar();
  }
});

test('CA-C.4: @tempo renomear Arquivo.txt para arquivo.txt por fora aparece em até 2 s', async () => {
  const base = pastaTemporaria('mimic-teste-ca-c-4-caixa-');
  const pasta = join(base, 'caixa');
  mkdirSync(pasta);
  writeFileSync(join(pasta, 'Arquivo.txt'), 'x\n');
  writeFileSync(join(pasta, 'outro.txt'), 'y\n');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, pasta);
    const antiga = linhaDoNome(janela, 'Arquivo.txt');
    const nova = linhaDoNome(janela, 'arquivo.txt');
    await expect(antiga).toBeVisible();
    // A observação ligada: a medição começa com ela pronta para ver a mudança.
    await esperarObservacao(janela, 'ativa');

    renameSync(join(pasta, 'Arquivo.txt'), join(pasta, 'arquivo.txt'));
    const inicio = await quandoNoDisco(() => existsSync(join(pasta, 'arquivo.txt')));
    await expect(nova).toBeVisible({ timeout: PRAZO_MS });
    await expect(antiga).toHaveCount(0, { timeout: PRAZO_MS });
    const ms = Date.now() - inicio;
    console.log(`CA-C.4 caixa ${ms} ms`);
    expect(ms, 'da renomeação no disco à árvore (ms)').toBeLessThanOrEqual(PRAZO_MS);
    await expect(itensDaArvore(janela)).toHaveCount(2);
  } finally {
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('renomear só a caixa de uma pasta aberta e de um arquivo selecionado mantém a pasta aberta e a seleção', async () => {
  const base = pastaTemporaria('mimic-teste-ca-c-4-pasta-');
  const pasta = join(base, 'caixa');
  mkdirSync(join(pasta, 'Pasta', 'Dentro'), { recursive: true });
  writeFileSync(join(pasta, 'Pasta', 'Dentro', 'fundo.txt'), '');
  writeFileSync(join(pasta, 'Pasta', 'Escolhido.txt'), '');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, pasta);
    await linhaDoNome(janela, 'Pasta').click();
    await linhaDoRelativo(janela, 'Pasta\\Dentro').click();
    await expect(linhaDoRelativo(janela, 'Pasta\\Dentro\\fundo.txt')).toBeVisible();
    const escolhido = linhaDoRelativo(janela, 'Pasta\\Escolhido.txt');
    await escolhido.click();
    await expect(escolhido).toHaveAttribute('aria-selected', 'true');

    // A pasta aberta muda só de caixa: continua aberta, com a subpasta aberta e a seleção dentro dela, no caminho novo.
    renameSync(join(pasta, 'Pasta'), join(pasta, 'pasta'));
    await expect(linhaDoNome(janela, 'pasta')).toHaveAttribute('aria-expanded', 'true', { timeout: PRAZO_MS });
    await expect(linhaDoRelativo(janela, 'pasta\\Dentro')).toHaveAttribute('aria-expanded', 'true');
    await expect(linhaDoRelativo(janela, 'pasta\\Dentro\\fundo.txt')).toBeVisible();
    await expect(linhaDoRelativo(janela, 'pasta\\Escolhido.txt')).toHaveAttribute('aria-selected', 'true');
    await expect(linhaDoNome(janela, 'Pasta')).toHaveCount(0);

    // O arquivo selecionado muda só de caixa com o foco fora da árvore (no botão do workspace): a seleção acompanha (achado
    // menor do C4; com o foco na linha, quem a refazia era o foco, não o armazém).
    await botoesDeWorkspace(janela).first().focus();
    expect(await regiaoComFoco(janela)).not.toBe('arvore');
    renameSync(join(pasta, 'pasta', 'Escolhido.txt'), join(pasta, 'pasta', 'escolhido.txt'));
    const renomeado = linhaDoRelativo(janela, 'pasta\\escolhido.txt');
    await expect(renomeado).toBeVisible({ timeout: PRAZO_MS });
    await expect(renomeado).toHaveAttribute('aria-selected', 'true');
  } finally {
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
