import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { registrarEstado } from '../montador';
import { pastaLenta } from '../pasta-lenta';
import { escolherPasta } from '../projetos-na-interface';
import { pastaTemporaria } from '../temporaria';

// Estados de tela da barra de projetos (plano 03, tarefa 11). `preparar` recebe a janela de um Mimic recém-aberto; os
// projetos entram por "Abrir pasta…" (o primeiro cria o workspace, os outros entram nele por "Adicionar a", R-17.7), com o
// seletor de teste (`proximaPasta`), cada um numa pasta nova.

/** Pastas criadas pelas montagens; apagadas quando o processo de teste termina (o Mimic aberto as usa como projeto). */
const criadas = new Set<string>();
process.once('exit', () => {
  for (const pasta of criadas) rmSync(pasta, { recursive: true, force: true });
});

const NOMES = ['loja', 'blog', 'notas', 'painel', 'api', 'site', 'docs', 'app', 'lab'];

/** Os projetos abertos, como o principal os publica (a lista do seletor só existe aberta, R-17.4). */
async function projetosAbertos(janela: Page): Promise<Array<{ id: string; estado: string }>> {
  return janela.evaluate(async () => {
    const visao = await window.mimic.projetos.listar({});
    if (!visao.ok) throw new Error('projetos.listar falhou');
    return visao.valor.projetos.map((p) => ({ id: p.id, estado: p.estado }));
  });
}

/** Espera o principal publicar `quantos` projetos abertos. */
async function esperarProjetos(janela: Page, quantos: number): Promise<void> {
  await expect.poll(async () => (await projetosAbertos(janela)).length).toBe(quantos);
}

/** Abre `quantos` projetos novos pela barra; devolve as pastas, na ordem. O último aberto fica ativo. */
export async function abrirProjetosPelaBarra(janela: Page, quantos: number): Promise<string[]> {
  const base = pastaTemporaria('mimic-teste-barra-');
  criadas.add(base);
  const pastas: string[] = [];
  for (let i = 0; i < quantos; i++) {
    const pasta = join(base, NOMES[i % NOMES.length]! + (i >= NOMES.length ? `-${i}` : ''));
    mkdirSync(pasta);
    const antes = (await projetosAbertos(janela)).length;
    await escolherPasta(janela, pasta);
    await esperarProjetos(janela, antes + 1);
    pastas.push(pasta);
  }
  return pastas;
}

registrarEstado(2, 'barra-3-projetos', async (janela) => {
  await abrirProjetosPelaBarra(janela, 3);
});

/** Nove projetos no mesmo workspace: o seletor ganha o filtro (R-17.4) e o nono (o último aberto) é o ativo. */
registrarEstado(2, 'barra-9-projetos', async (janela) => {
  await abrirProjetosPelaBarra(janela, 9);
  await esperarProjetos(janela, 9);
});

/**
 * Projeto ativo indisponível: a pasta é apagada depois de aberta e a árvore pede a raiz dela; "não encontrado" na raiz marca
 * o projeto indisponível (D-125), como quando a pasta some com o Mimic aberto.
 */
registrarEstado(2, 'projeto-indisponivel', async (janela) => {
  const [pasta] = await abrirProjetosPelaBarra(janela, 1);
  // Com novas tentativas: no Windows a pasta pode estar presa por um instante (EPERM) logo depois de aberta.
  rmSync(pasta!, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  await janela.evaluate(async (caminho) => {
    const visao = await window.mimic.projetos.listar({});
    if (!visao.ok) throw new Error('projetos.listar falhou');
    const projeto = visao.valor.projetos.find((p) => p.caminho === caminho);
    if (!projeto) throw new Error('projeto aberto pela montagem não encontrado');
    await window.mimic.arvore.listarPasta({ projetoId: projeto.id, pastaId: projeto.pastaId, relativo: '' });
  }, pasta!);
  await expect.poll(async () => (await projetosAbertos(janela)).map((p) => p.estado)).toEqual(['indisponivel']);
});

/** Id do projeto aberto com este caminho, ou `null`. */
async function idPeloCaminho(janela: Page, caminho: string): Promise<string | null> {
  return janela.evaluate(async (c) => {
    const visao = await window.mimic.projetos.listar({});
    if (!visao.ok) throw new Error('projetos.listar falhou');
    return visao.valor.projetos.find((p) => p.caminho === c)?.id ?? null;
  }, caminho);
}

/**
 * Projeto "verificando" (D-128): a pasta lenta (`MIMIC_TESTE_PASTAS_LENTAS`, que `abrirMimic` sempre passa) faz cada
 * verificação durar `DEMORA_DA_PASTA_LENTA_MS`. Ela é aberta pelo caminho com barra no fim: a lista compara o caminho
 * exatamente, então a abertura responde na hora, e o projeto é gravado sem a barra (o caminho de exibição). Depois, "Tentar
 * de novo" sem esperar a resposta (o canal só volta no fim da verificação) deixa o projeto verificando. Remontado no mesmo
 * Mimic, reaproveita o projeto em vez de abrir de novo (abrir esperaria a verificação em andamento).
 */
registrarEstado(2, 'projeto-verificando', async (janela) => {
  const pasta = pastaLenta();
  let id = await idPeloCaminho(janela, pasta);
  if (id === null) {
    const antes = (await projetosAbertos(janela)).length;
    await escolherPasta(janela, `${pasta}\\`);
    await esperarProjetos(janela, antes + 1);
    id = await idPeloCaminho(janela, pasta);
    if (id === null) throw new Error('a pasta lenta não virou projeto com o caminho sem a barra final');
  }
  await janela.evaluate((projetoId) => {
    void window.mimic.projetos.tentarDeNovo({ projetoId });
  }, id);
  await expect.poll(async () => (await projetosAbertos(janela)).find((p) => p.id === id)?.estado).toBe('verificando');
});
