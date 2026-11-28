import { rmSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { FECHAR_PROJETO } from '../../../src/compartilhado/textos';
import { abrirComProjetos, abrirMenu } from '../../apoio/configuracoes-do-projeto';
import { areaDoIndisponivel, arvore, ativarProjetoPeloSeletor, botaoDoIndisponivel, focoDentroDe, itensDaArvore, projetosDaBarra, quantosProjetosAbertos, seletorDeProjetos, telaInicial } from '../../apoio/projetos-na-interface';
import { doisQuadros, regiaoComFoco } from '../../apoio/visoes';

// Plano 03, tarefa 14 (foco de revisão 3; D-104, D-134 (4), D-135), reescrito no plano 18a, tarefa 17, pela R-17.5: fechar o
// projeto ativo ativa o anterior na lista do mesmo workspace, ou o seguinte; sem nenhum, o workspace fica vazio, com "<nome> sem
// projetos" e o foco em "Abrir pasta…" (R-17.6). O menu do projeto abre pela opção do seletor (R-17.4) e devolve o foco a ele.
// O foco nunca cai no corpo. Os projetos de `abrirComProjetos` ficam no workspace "Geral".

const TRES = [
  { nome: 'Loja', cor: 'c1' },
  { nome: 'Blog', cor: 'c2' },
  { nome: 'Notas', cor: 'c3' },
];

async function fecharPeloMenu(janela: Page, indice: number): Promise<void> {
  const menu = await abrirMenu(janela, indice);
  await menu.getByRole('menuitem', { name: FECHAR_PROJETO }).click();
}

const nomes = async (janela: Page) => (await projetosDaBarra(janela)).map((p) => `${p.nome}${p.ativo ? '*' : ''}`);

test('fechar o ativo do meio ativa o anterior, e o foco fica no seletor mesmo com outra região lembrada (D-135, R-17.5)', async () => {
  const aberto = await abrirComProjetos(TRES);
  try {
    const { janela } = aberto;
    // Loja (o ativo da partida) lembra a árvore (R-06.9): foco num item da árvore dele.
    await itensDaArvore(janela).first().click();
    await expect.poll(() => regiaoComFoco(janela)).toBe('arvore');
    // Blog ativo.
    await ativarProjetoPeloSeletor(janela, 'Blog');
    expect(await nomes(janela)).toEqual(['Loja', 'Blog*', 'Notas']);

    await fecharPeloMenu(janela, 1);
    await expect.poll(() => nomes(janela)).toEqual(['Loja*', 'Notas']);
    // O menu devolveu o foco ao seletor; a volta à árvore lembrada de Loja não passa por cima (D-135).
    await expect(seletorDeProjetos(janela)).toBeFocused();
    await doisQuadros(janela);
    await doisQuadros(janela);
    await expect(seletorDeProjetos(janela)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('fechar o último da barra, ativo, ativa o anterior', async () => {
  const aberto = await abrirComProjetos(TRES);
  try {
    const { janela } = aberto;
    await ativarProjetoPeloSeletor(janela, 'Notas');
    expect(await nomes(janela)).toEqual(['Loja', 'Blog', 'Notas*']);
    await fecharPeloMenu(janela, 2);
    await expect.poll(() => nomes(janela)).toEqual(['Loja', 'Blog*']);
    await expect(seletorDeProjetos(janela)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('fechar um projeto que não é o ativo não troca o ativo', async () => {
  const aberto = await abrirComProjetos(TRES);
  try {
    const { janela } = aberto;
    await fecharPeloMenu(janela, 1);
    await expect.poll(() => nomes(janela)).toEqual(['Loja*', 'Notas']);
    await expect(seletorDeProjetos(janela)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('fechar o único deixa o workspace vazio, com o foco em "Abrir pasta…" (R-17.5, R-17.6)', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = aberto;
    await fecharPeloMenu(janela, 0);
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(0);
    const vazio = janela.getByRole('main', { name: 'Geral sem projetos' });
    await expect(vazio).toBeVisible();
    await expect(telaInicial(janela)).toHaveCount(0);
    await expect(vazio.getByRole('button', { name: 'Abrir pasta…' })).toBeFocused();
    await expect(janela).toHaveTitle('Geral — Mimic Labs');
  } finally {
    await aberto.limpar();
  }
});

test('"Remover da lista" na área do indisponível ativo ativa o seguinte, e o foco vai à árvore dele, não ao corpo (D-135)', async () => {
  const aberto = await abrirComProjetos(TRES.slice(0, 2));
  try {
    const { janela } = aberto;
    // A pasta de Loja (o ativo) some com o Mimic aberto; "não encontrado" na raiz pela árvore o marca indisponível (D-125).
    rmSync(aberto.pastas[0]!, { recursive: true, force: true });
    await janela.evaluate(() => window.mimic.arvore.listarPasta({ projetoId: 'p1', pastaId: 'p1-pasta', relativo: '' }));
    await expect(areaDoIndisponivel(janela)).toBeVisible();

    await botaoDoIndisponivel(janela, 'remover').click();
    await expect.poll(() => nomes(janela)).toEqual(['Blog*']);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    await expect.poll(() => focoDentroDe(arvore(janela))).toBe(true);
  } finally {
    await aberto.limpar();
  }
});

test('o projeto ativo que fica indisponível com o foco na árvore leva o foco a "Tentar de novo", não ao corpo (D-135)', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = aberto;
    await itensDaArvore(janela).first().click();
    await expect.poll(() => regiaoComFoco(janela)).toBe('arvore');
    rmSync(aberto.pastas[0]!, { recursive: true, force: true });
    await janela.evaluate(() => window.mimic.arvore.listarPasta({ projetoId: 'p1', pastaId: 'p1-pasta', relativo: '' }));
    await expect(areaDoIndisponivel(janela)).toBeVisible();
    await expect(botaoDoIndisponivel(janela, 'tentar')).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});
