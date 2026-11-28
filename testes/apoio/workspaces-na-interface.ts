import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { abrirMimic, type MimicAberto, type OpcoesAbrirMimic } from './abrir-mimic';
import type { ProjetoGerado, WorkspaceGerado } from './dados-do-mimic';
import { criarProjeto } from './projeto-de-teste';
import { gravarWorkspaces, seletoresAbertos } from './projetos-na-interface';
import { pastaTemporaria } from './temporaria';

// Apoio dos e2e da coluna de workspaces (plano 18a, tarefa 11): abre o Mimic com workspaces já gravados no formato 5 (os
// diálogos que os criam pela interface são das tarefas 13 e 14). Cada projeto aponta para uma pasta real de `criarProjeto`.

export interface WorkspaceMontado {
  id: string;
  nome: string;
  icone?: string;
  cor?: string;
  tema?: string;
  pastaRaiz?: string | null;
  /** Quantos projetos o workspace tem (`<id>-p1`, `<id>-p2`, …). */
  projetos: number;
  /** As pastas dos projetos, na ordem (o teste as cria e apaga); sem elas, cada projeto ganha uma de `criarProjeto`. */
  pastas?: string[];
  /** Os nomes de exibição dos projetos, na ordem; sem eles, "<nome do workspace> N". */
  nomes?: string[];
  /** O último projeto ativo dele, pela posição (0 = primeiro); ausente, o principal escolhe pela regra (R-17.5). */
  ultimo?: number;
}

export interface WorkspacesAbertos {
  mimic: MimicAberto;
  janela: Page;
  /** A pasta de cada projeto, pelo id. */
  pastas: Map<string, string>;
  limpar(): Promise<void>;
}

const CORES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'];

/** O que mais `abrirComWorkspaces` grava na pasta de dados antes de abrir. */
export interface DadosAMais {
  /** `configuracoes.json` (por exemplo, `{ versaoEsquema: 2, salvamentoAutomatico: false, tamanhoFonte: 14, icones: {} }`). */
  configuracoes?: object;
}

/** Grava os workspaces (na ordem), com `ativo` (id de projeto) como projeto ativo, e abre o Mimic sobre esses dados. */
export async function abrirComWorkspaces(
  workspaces: WorkspaceMontado[],
  ativo: string | null,
  opcoes: Omit<OpcoesAbrirMimic, 'pastaDados'> = {},
  aMais: DadosAMais = {},
): Promise<WorkspacesAbertos> {
  const pastaDados = pastaTemporaria('mimic-workspaces-');
  const criados: Array<{ limpar(): Promise<void> }> = [];
  const pastas = new Map<string, string>();
  const projetos: ProjetoGerado[] = [];
  for (const w of workspaces) {
    for (let i = 0; i < w.projetos; i++) {
      let pasta = w.pastas?.[i];
      if (pasta === undefined) {
        const projeto = await criarProjeto('basico');
        criados.push(projeto);
        pasta = projeto.pasta;
      }
      const id = `${w.id}-p${i + 1}`;
      pastas.set(id, pasta);
      projetos.push({ id, nomeExibicao: w.nomes?.[i] ?? `${w.nome} ${i + 1}`, cor: CORES[i % CORES.length]!, pasta, workspaceId: w.id });
    }
  }
  const gerados: WorkspaceGerado[] = workspaces.map((w, i) => ({
    id: w.id,
    nome: w.nome,
    icone: w.icone ?? 'pasta',
    cor: w.cor ?? CORES[i % CORES.length]!,
    tema: w.tema ?? 'padrao',
    pastaRaiz: w.pastaRaiz ?? null,
    ...(w.ultimo === undefined ? {} : { ultimoProjetoAtivoId: `${w.id}-p${w.ultimo + 1}` }),
  }));
  await gravarWorkspaces(pastaDados, projetos, ativo, gerados);
  if (aMais.configuracoes !== undefined) await writeFile(join(pastaDados, 'dados', 'configuracoes.json'), `${JSON.stringify(aMais.configuracoes, null, 2)}\n`);
  const mimic = await abrirMimic({ ...opcoes, pastaDados });
  return {
    mimic,
    janela: mimic.janela,
    pastas,
    async limpar() {
      await mimic.fechar();
      await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      for (const projeto of criados) await projeto.limpar();
    },
  };
}

/** O workspace ativo e o projeto ativo, pela visão do principal. */
export async function ativosNoPrincipal(janela: Page): Promise<{ workspace: string | null; projeto: string | null }> {
  const resposta = await janela.evaluate(() => window.mimic.projetos.listar({}));
  if (!resposta.ok) throw new Error('projetos.listar falhou');
  return { workspace: resposta.valor.workspaceAtivoId, projeto: resposta.valor.ativoId };
}

/** "Adicionar a" (R-17.7): a pergunta da pasta que vira projeto. */
export const dialogoAdicionarA = (janela: Page): Locator => janela.getByRole('dialog', { name: 'Adicionar a' });

/** O menu do workspace (R-17.10): botão direito no botão dele na coluna; devolve o menu aberto. */
export async function menuDoWorkspace(janela: Page, workspaceId: string): Promise<Locator> {
  await janela.locator(`nav[aria-label="Workspaces"] button[data-workspace-id="${workspaceId}"]`).click({ button: 'right' });
  const menu = janela.getByRole('menu');
  await menu.getByRole('menuitem').first().waitFor();
  return menu;
}

/** Escolhe `pasta` em "Abrir pasta…" (Ctrl+O, o Sistema de teste devolve a pasta), sem confirmar o diálogo que vier. */
export async function escolherSemConfirmar(janela: Page, pasta: string): Promise<void> {
  const antes = await seletoresAbertos(janela);
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
  await janela.keyboard.press('Control+O');
  await expect.poll(() => seletoresAbertos(janela)).toBe(antes + 1);
}

/** O diálogo "Novo workspace" (R-17.9). */
export const dialogoNovoWorkspace = (janela: Page): Locator => janela.getByRole('dialog', { name: 'Novo workspace' });

/**
 * Um repositório para a procura (R-17.8): a pasta com `.git` que é pasta e o `.git/config` com o `origin`, se vier. Sem rodar o
 * git: a procura só olha o `.git` e lê o `config`.
 */
export async function repositorioDaProcura(pasta: string, origin?: string): Promise<void> {
  await mkdir(join(pasta, '.git'), { recursive: true });
  const config = '[core]\n\tbare = false\n' + (origin === undefined ? '' : `[remote "origin"]\n\turl = ${origin}\n`);
  await writeFile(join(pasta, '.git', 'config'), config);
  await writeFile(join(pasta, 'leia.txt'), 'repositório de teste\n');
}

/**
 * Escolhe `pasta` em "Abrir pasta…" (Ctrl+O, o Sistema de teste devolve a pasta) e devolve o diálogo "Novo workspace" que a
 * procura abre, sem confirmar nada.
 */
export async function abrirPastaNoDialogo(janela: Page, pasta: string): Promise<Locator> {
  const antes = await seletoresAbertos(janela);
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
  await janela.keyboard.press('Control+O');
  await expect.poll(() => seletoresAbertos(janela)).toBe(antes + 1);
  const dialogo = dialogoNovoWorkspace(janela);
  await dialogo.waitFor();
  return dialogo;
}

/** As linhas da lista de repositórios achados do diálogo, na ordem. */
export const linhasDaProcura = (dialogo: Locator): Locator => dialogo.getByRole('list', { name: 'Repositórios' }).getByRole('listitem');

/** Os workspaces e projetos da visão do principal. */
export async function visaoNoPrincipal(janela: Page) {
  const resposta = await janela.evaluate(() => window.mimic.projetos.listar({}));
  if (!resposta.ok) throw new Error('projetos.listar falhou');
  return resposta.valor;
}
