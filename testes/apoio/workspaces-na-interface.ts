import { rm } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { abrirMimic, type MimicAberto } from './abrir-mimic';
import type { ProjetoGerado, WorkspaceGerado } from './dados-do-mimic';
import { criarProjeto } from './projeto-de-teste';
import { gravarWorkspaces } from './projetos-na-interface';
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

/** Grava os workspaces (na ordem), com `ativo` (id de projeto) como projeto ativo, e abre o Mimic sobre esses dados. */
export async function abrirComWorkspaces(workspaces: WorkspaceMontado[], ativo: string | null): Promise<WorkspacesAbertos> {
  const pastaDados = pastaTemporaria('mimic-workspaces-');
  const criados: Array<{ limpar(): Promise<void> }> = [];
  const pastas = new Map<string, string>();
  const projetos: ProjetoGerado[] = [];
  for (const w of workspaces) {
    for (let i = 0; i < w.projetos; i++) {
      const projeto = await criarProjeto('basico');
      criados.push(projeto);
      const id = `${w.id}-p${i + 1}`;
      pastas.set(id, projeto.pasta);
      projetos.push({ id, nomeExibicao: `${w.nome} ${i + 1}`, cor: CORES[i % CORES.length]!, pasta: projeto.pasta, workspaceId: w.id });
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
  const mimic = await abrirMimic({ pastaDados });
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
