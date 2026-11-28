import { rmSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 8: a casca ligada ao principal. "Abrir pasta…" na tela inicial (R-17.6) vai pela loja a `projetos.abrir`; o
// principal abre o seletor (no artefato de teste, o Sistema de teste devolve a pasta escolhida pelo teste); sem workspace
// nenhum, a pasta vai direto ao diálogo "Novo workspace" (R-17.7), e "Criar" cria o workspace com o projeto, publica
// `projetos.mudou`, e a loja o mostra. O fluxo completo de CA-01.1 (árvore com o primeiro nível e o foco) é da tarefa 14
// (testes/e2e/projetos/CA-01.1.spec.ts); aqui só a ligação ponta a ponta. Reescrito no plano 18a, tarefa 17.

const telaInicial = (janela: Page) => janela.getByRole('main', { name: 'Tela inicial' });
const botaoDaTela = (janela: Page) => telaInicial(janela).getByRole('button', { name: 'Abrir pasta…' });
const novoWorkspace = (janela: Page) => janela.getByRole('dialog', { name: 'Novo workspace' });

/** O diálogo "Novo workspace" que a pasta abre sem workspace nenhum (R-17.7), com o nome da pasta; "Criar" o fecha. */
async function criarWorkspaceDaPasta(janela: Page, nome: string): Promise<void> {
  const dialogo = novoWorkspace(janela);
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByRole('textbox', { name: /^Nome/ })).toHaveValue(nome);
  await dialogo.getByRole('button', { name: 'Criar' }).click();
  await expect(dialogo).toHaveCount(0);
}
const seletoresAbertos = async (janela: Page) => (await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao === 'escolherPasta').length;

test('"Abrir pasta…" da tela inicial abre o seletor do principal e a pasta escolhida, pelo "Novo workspace", vira o projeto ativo na casca', async () => {
  const projeto = await criarProjeto('basico');
  const nome = basename(projeto.pasta);
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await expect(botaoDaTela(janela)).toBeVisible();
    await janela.evaluate((caminho) => window.mimicTeste!.sistema.proximaPasta(caminho), projeto.pasta);
    await botaoDaTela(janela).click();
    await expect.poll(() => seletoresAbertos(janela)).toBe(1);
    await criarWorkspaceDaPasta(janela, nome);

    // O projeto chegou pela loja (projetos.mudou): a tela inicial sai, o nome aparece na barra de título e no título da
    // janela, a cor do workspace vai para o <html> (R-17.16) e a barra de status mostra a pasta.
    await expect(telaInicial(janela)).toHaveCount(0);
    await expect(janela.getByRole('banner', { name: 'Barra de título' })).toContainText(nome);
    await expect(janela).toHaveTitle(`${nome} — Mimic Labs`);
    await expect.poll(() => janela.evaluate(() => document.documentElement.dataset['cor'] ?? null)).toMatch(/^c[1-8]$/);
    await expect(janela.getByRole('contentinfo', { name: 'Barra de status' })).toContainText(projeto.pasta);
    await expect(janela.getByRole('complementary', { name: 'Árvore de arquivos' })).toContainText(nome);

    // O principal tem o mesmo estado que a tela: o projeto é o ativo e está disponível.
    const visao = await janela.evaluate(() => window.mimic.projetos.listar({}));
    expect(visao).toMatchObject({ ok: true, valor: { projetos: [{ nome, caminho: projeto.pasta }] } });
    const valor = (visao as { valor: { ativoId: string; projetos: Array<{ id: string; estado: string }> } }).valor;
    expect(valor.ativoId).toBe(valor.projetos[0]!.id);
    await expect.poll(async () => ((await janela.evaluate(() => window.mimic.projetos.listar({}))) as { valor: { projetos: Array<{ estado: string }> } }).valor.projetos[0]?.estado).toBe('disponivel');
    await expect(janela.getByRole('alert')).toHaveCount(0);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    rmSync(projeto.pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('reaberto com a mesma pasta de dados, o projeto volta sozinho como ativo (lido de projetos.json pelo principal)', async () => {
  const projeto = await criarProjeto('basico');
  const nome = basename(projeto.pasta);
  // Pasta de dados do teste (abrirMimic só apaga a que ele mesmo cria): as duas aberturas usam a mesma.
  const pastaDados = pastaTemporaria('mimic-reabrir-');
  const primeiro = await abrirMimic({ pastaDados });
  try {
    await primeiro.janela.evaluate((caminho) => window.mimicTeste!.sistema.proximaPasta(caminho), projeto.pasta);
    await botaoDaTela(primeiro.janela).click();
    await criarWorkspaceDaPasta(primeiro.janela, nome);
    await expect(primeiro.janela).toHaveTitle(`${nome} — Mimic Labs`);
  } finally {
    await primeiro.fechar();
  }
  const segundo = await abrirMimic({ pastaDados });
  try {
    await expect(segundo.janela).toHaveTitle(`${nome} — Mimic Labs`);
    await expect(telaInicial(segundo.janela)).toHaveCount(0);
    expect(await seletoresAbertos(segundo.janela)).toBe(0);
  } finally {
    await segundo.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    rmSync(projeto.pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
