import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { registrarEstado } from '../montador';
import { pastaLenta } from '../pasta-lenta';
import { pastaTemporaria } from '../temporaria';

// Estados de tela da barra de projetos (plano 03, tarefa 11). `preparar` recebe a janela de um Mimic recém-aberto; os
// projetos entram por "Abrir projeto" da barra, com o seletor de teste (`proximaPasta`), cada um numa pasta nova.

/** Pastas criadas pelas montagens; apagadas quando o processo de teste termina (o Mimic aberto as usa como projeto). */
const criadas = new Set<string>();
process.once('exit', () => {
  for (const pasta of criadas) rmSync(pasta, { recursive: true, force: true });
});

const NOMES = ['loja', 'blog', 'notas', 'painel', 'api', 'site', 'docs', 'app', 'lab'];

const barra = (janela: Page) => janela.getByRole('navigation', { name: 'Projetos' });
const icones = (janela: Page) => barra(janela).locator('button.icone-projeto');

/** Abre `quantos` projetos novos pela barra; devolve as pastas, na ordem. O último aberto fica ativo. */
export async function abrirProjetosPelaBarra(janela: Page, quantos: number): Promise<string[]> {
  const base = pastaTemporaria('mimic-teste-barra-');
  criadas.add(base);
  const pastas: string[] = [];
  for (let i = 0; i < quantos; i++) {
    const pasta = join(base, NOMES[i % NOMES.length]! + (i >= NOMES.length ? `-${i}` : ''));
    mkdirSync(pasta);
    const antes = await icones(janela).count();
    await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
    await barra(janela).getByRole('button', { name: 'Abrir projeto' }).click();
    await icones(janela).nth(antes).waitFor();
    pastas.push(pasta);
  }
  return pastas;
}

registrarEstado(2, 'barra-3-projetos', async (janela) => {
  await abrirProjetosPelaBarra(janela, 3);
});

/** Nove projetos: a lista rola e o nono (o último aberto) é o ativo; "Abrir projeto" continua no pé (R-01.13). */
registrarEstado(2, 'barra-9-projetos', async (janela) => {
  await abrirProjetosPelaBarra(janela, 9);
  await icones(janela).nth(8).and(janela.locator('[aria-current="true"]')).waitFor();
});

/**
 * Projeto ativo indisponível: a pasta é apagada depois de aberta e a árvore pede a raiz dela; "não encontrado" na raiz marca
 * o projeto indisponível (D-125), como quando a pasta some com o Mimic aberto.
 */
registrarEstado(2, 'projeto-indisponivel', async (janela) => {
  const [pasta] = await abrirProjetosPelaBarra(janela, 1);
  rmSync(pasta!, { recursive: true, force: true });
  await janela.evaluate(async (caminho) => {
    const visao = await window.mimic.projetos.listar({});
    if (!visao.ok) throw new Error('projetos.listar falhou');
    const projeto = visao.valor.projetos.find((p) => p.caminho === caminho);
    if (!projeto) throw new Error('projeto aberto pela montagem não encontrado');
    await window.mimic.arvore.listarPasta({ projetoId: projeto.id, pastaId: projeto.pastaId, relativo: '' });
  }, pasta!);
  await barra(janela).locator('button.icone-projeto[data-estado="indisponivel"]').waitFor();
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
    const antes = await icones(janela).count();
    await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), `${pasta}\\`);
    await barra(janela).getByRole('button', { name: 'Abrir projeto' }).click();
    await icones(janela).nth(antes).waitFor();
    id = await idPeloCaminho(janela, pasta);
    if (id === null) throw new Error('a pasta lenta não virou projeto com o caminho sem a barra final');
  }
  await janela.evaluate((projetoId) => {
    void window.mimic.projetos.tentarDeNovo({ projetoId });
  }, id);
  await barra(janela).locator(`button.icone-projeto[data-projeto-id="${id}"][aria-busy="true"]`).waitFor();
});
