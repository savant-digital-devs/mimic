import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { registrarEstado } from '../montador';
import { criarProjeto } from '../projeto-de-teste';
import { pastaTemporaria } from '../temporaria';

// Estados de tela das visões e da árvore mínima (plano 03, tarefa 12). `preparar` recebe a janela de um Mimic recém-aberto
// sem dados: o projeto entra por "Abrir projeto", com a pasta escolhida pelo Sistema de teste.

/** Pastas criadas pelas montagens (projeto básico, sem somente leitura); apagadas quando o processo de teste termina. */
const pastas = new Set<string>();
process.once('exit', () => {
  for (const pasta of pastas) rmSync(pasta, { recursive: true, force: true });
});

async function abrirPasta(janela: Page, pasta: string): Promise<void> {
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
  await janela.getByRole('main', { name: 'Tela inicial' }).getByRole('button', { name: 'Abrir projeto' }).click();
  await janela.getByRole('main', { name: 'Área principal' }).waitFor();
}

async function abrirProjetoBasico(janela: Page): Promise<void> {
  const projeto = await criarProjeto('basico');
  pastas.add(projeto.pasta);
  await abrirPasta(janela, projeto.pasta);
  await janela.getByRole('complementary', { name: 'Árvore de arquivos' }).getByRole('treeitem').first().waitFor();
}

async function escolherVisao(janela: Page, nome: 'Editor' | 'Terminal' | 'Dividir'): Promise<void> {
  const opcao = janela.getByRole('contentinfo', { name: 'Barra de status' }).getByRole('radio', { name: nome });
  await opcao.click();
  await janela.waitForFunction((n) => document.querySelector(`[role="radio"][aria-checked="true"]`)?.textContent === n, nome);
}

registrarEstado(2, 'visao-editor', async (janela) => {
  await abrirProjetoBasico(janela);
  await escolherVisao(janela, 'Editor');
});

/** Visão Terminal sem terminal: o texto "Novo terminal (Ctrl+Shift+')" (D-104). */
registrarEstado(2, 'visao-terminal', async (janela) => {
  await abrirProjetoBasico(janela);
  await escolherVisao(janela, 'Terminal');
});

registrarEstado(2, 'visao-dividir', async (janela) => {
  await abrirProjetoBasico(janela);
  await escolherVisao(janela, 'Dividir');
  await janela.getByRole('separator', { name: 'Divisória entre editor e terminal' }).waitFor();
});

/** Ctrl+Shift+B esconde a árvore da visão Editor. */
registrarEstado(2, 'arvore-escondida', async (janela) => {
  await abrirProjetoBasico(janela);
  await janela.keyboard.press('Control+Shift+KeyB');
  await janela.getByRole('complementary', { name: 'Árvore de arquivos' }).waitFor({ state: 'detached' });
});

registrarEstado(2, 'arvore-vazia', async (janela) => {
  const pasta = pastaTemporaria('mimic-teste-vazia-');
  pastas.add(pasta);
  mkdirSync(join(pasta, 'vazia'));
  await abrirPasta(janela, join(pasta, 'vazia'));
  await janela.getByRole('complementary', { name: 'Árvore de arquivos' }).getByText('Pasta vazia', { exact: true }).waitFor();
});

/** A resposta de `arvore.listarPasta` fica segura na interface: o indicador aparece depois de 200 ms e fica. */
registrarEstado(2, 'arvore-carregando', async (janela) => {
  const projeto = await criarProjeto('basico');
  pastas.add(projeto.pasta);
  await janela.evaluate(() => window.mimicTeste!.segurarArvore());
  await abrirPasta(janela, projeto.pasta);
  await janela.locator('.arvore__indicador').waitFor();
});
