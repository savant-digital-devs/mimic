import { rmSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { CONFIGURACOES_DO_PROJETO, ROTULO_NOME_DE_EXIBICAO } from '../../src/compartilhado/textos';
import { abrirMimic, type MimicAberto, type OpcoesAbrirMimic } from './abrir-mimic';
import { montarProjetosJson } from './dados-do-mimic';
import { colunaDeWorkspaces, opcoesDoSeletor, seletorDeProjetos } from './projetos-na-interface';
import { criarProjeto } from './projeto-de-teste';
import { pastaTemporaria } from './temporaria';

// Apoio dos testes do menu e das configurações do projeto (plano 03, tarefa 13): e2e de testes/e2e/projetos e as montagens
// de testes/apoio/montagens/menu-do-projeto.ts.

export const barraDeProjetos = colunaDeWorkspaces;
/** Os projetos do workspace ativo: opções da lista do seletor, que `abrirMenu` abre antes de usar. */
export const iconesDaBarra = opcoesDoSeletor;
export const menuDoProjeto = (janela: Page): Locator => janela.getByRole('menu');
export const dialogoDeConfiguracoes = (janela: Page): Locator => janela.getByRole('dialog', { name: CONFIGURACOES_DO_PROJETO });
export const campoDoNome = (janela: Page): Locator => dialogoDeConfiguracoes(janela).getByRole('textbox', { name: ROTULO_NOME_DE_EXIBICAO });
export const contadorDoNome = (janela: Page): Locator => dialogoDeConfiguracoes(janela).locator('.configuracoes__contador');
export const erroDoNome = (janela: Page): Locator => dialogoDeConfiguracoes(janela).locator('.configuracoes__erro');
export const opcaoDeCor = (janela: Page, nome: string): Locator => dialogoDeConfiguracoes(janela).getByRole('radiogroup').getByRole('radio', { name: nome, exact: true });

export type ComoAbrirOMenu = 'botao-direito' | 'tecla-de-menu' | 'shift-f10';

/** Abre o menu do projeto na posição `indice` do seletor, pelo caminho pedido (R-07.2), e espera o primeiro item com o foco. */
export async function abrirMenu(janela: Page, indice: number, como: ComoAbrirOMenu = 'botao-direito'): Promise<Locator> {
  // Os projetos são opções da lista do seletor (R-17.4): abre a lista antes, se estiver fechada.
  if ((await iconesDaBarra(janela).count()) === 0) await seletorDeProjetos(janela).click();
  const icone = iconesDaBarra(janela).nth(indice);
  if (como === 'botao-direito') {
    await icone.click({ button: 'right' });
  } else {
    await icone.focus();
    await janela.keyboard.press(como === 'tecla-de-menu' ? 'ContextMenu' : 'Shift+F10');
  }
  const menu = menuDoProjeto(janela);
  await menu.getByRole('menuitem').first().waitFor();
  return menu;
}

/** Menu do projeto `indice` → "Configurações do projeto"; devolve o diálogo aberto, com o foco no campo do nome. */
export async function abrirConfiguracoes(janela: Page, indice = 0): Promise<Locator> {
  const menu = await abrirMenu(janela, indice);
  await menu.getByRole('menuitem', { name: CONFIGURACOES_DO_PROJETO }).click();
  const dialogo = dialogoDeConfiguracoes(janela);
  await campoDoNome(janela).waitFor();
  return dialogo;
}

/**
 * Insere o texto de uma vez no campo com o foco, como uma colagem: um só evento de entrada com o texto inteiro
 * (`Input.insertText`). Não passa pela área de transferência do Windows, que é da pessoa que usa a máquina.
 */
export async function colar(janela: Page, texto: string): Promise<void> {
  await janela.keyboard.insertText(texto);
}

export interface ProjetoParaAbrir {
  nome: string;
  cor: string;
  /** Pasta do projeto; sem ela, uma pasta básica nova. */
  pasta?: string;
}

export interface AbertoComProjetos {
  mimic: MimicAberto;
  janela: Page;
  pastaDados: string;
  pastas: string[];
  /** Fecha o Mimic e abre outro na mesma pasta de dados (para conferir o que foi gravado). */
  reabrir(): Promise<Page>;
  limpar(): Promise<void>;
}

/** Abre o Mimic com estes projetos em `projetos.json` (o primeiro ativo). `limpar` fecha e apaga as pastas criadas aqui. */
export async function abrirComProjetos(projetos: ProjetoParaAbrir[], opcoes: Omit<OpcoesAbrirMimic, 'pastaDados'> = {}): Promise<AbertoComProjetos> {
  const pastaDados = pastaTemporaria('mimic-teste-config-');
  const criadas: string[] = [];
  const pastas: string[] = [];
  for (const projeto of projetos) {
    if (projeto.pasta) {
      pastas.push(projeto.pasta);
    } else {
      const criado = await criarProjeto('basico');
      criadas.push(criado.pasta);
      pastas.push(criado.pasta);
    }
  }
  const json = montarProjetosJson(
    projetos.map((p, i) => ({ id: `p${i + 1}`, nomeExibicao: p.nome, cor: p.cor, pasta: pastas[i]! })),
    projetos.length > 0 ? 'p1' : null,
  );
  await mkdir(join(pastaDados, 'dados'), { recursive: true });
  await writeFile(join(pastaDados, 'dados', 'projetos.json'), `${JSON.stringify(json, null, 2)}\n`);
  const aberto: AbertoComProjetos = {
    mimic: await abrirMimic({ ...opcoes, pastaDados }),
    get janela() {
      return this.mimic.janela;
    },
    pastaDados,
    pastas,
    async reabrir() {
      await this.mimic.fechar();
      this.mimic = await abrirMimic({ ...opcoes, pastaDados });
      return this.mimic.janela;
    },
    async limpar() {
      await this.mimic.fechar();
      for (const pasta of [pastaDados, ...criadas]) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
  return aberto;
}

export interface ProjetoGravado {
  id: string;
  nomeExibicao: string;
  cor: string;
}

/** Os projetos de `<pastaDados>\dados\projetos.json`, como estão no disco agora. */
export async function projetosNoDisco(pastaDados: string): Promise<ProjetoGravado[]> {
  const bruto = JSON.parse(await readFile(join(pastaDados, 'dados', 'projetos.json'), 'utf8')) as { projetos: ProjetoGravado[] };
  return bruto.projetos.map(({ id, nomeExibicao, cor }) => ({ id, nomeExibicao, cor }));
}

/** O nome do projeto publicado pelo principal (não só o que a tela mostra). */
export async function nomeNoPrincipal(janela: Page, projetoId = 'p1'): Promise<string | null> {
  const visao = await janela.evaluate(() => window.mimic.projetos.listar({}));
  return visao.ok ? (visao.valor.projetos.find((p) => p.id === projetoId)?.nome ?? null) : null;
}
