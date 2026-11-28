// CA-17.23 (R-17.21, plano 18a, tarefa 19): carga de workspaces. 6 workspaces com temas alternados, 25 projetos no total e
// 3 terminais em cada um de 5 projetos (15 terminais). Troca entre workspaces de temas diferentes dentro das metas de CA-05.8
// (da ação ao primeiro quadro com o tema e o projeto de destino desenhados: p95 de 20 trocas em até 200 ms) e, ao fechar o Mimic,
// nenhum processo órfão. Os tempos são medidos na própria página (`performance.now()` e dois `requestAnimationFrame`).
import { mkdirSync, rmSync, writeFileSync, cpSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { percentil } from '../apoio/estatistica';
import { descendentes, esperarSumirOuMatar, fotografar, type ProcessoConferido } from '../apoio/processos';
import { botaoDoWorkspace, esperarPronto } from '../apoio/projetos-na-interface';
import { argumentosParaPrograma, criarTerminal, esperarPonte } from '../apoio/terminais-na-interface';
import { pastaTemporaria } from '../apoio/temporaria';
import { opcaoDaVisao } from '../apoio/visoes';
import { abrirComWorkspaces, ativosNoPrincipal, type WorkspaceMontado } from '../apoio/workspaces-na-interface';

/** CA-05.8: troca em até 200 ms no percentil 95 de 20 trocas. */
const LIMITE_TROCA_MS = 200;
const TROCAS = 20;
const TERMINAIS_POR_PROJETO = 3;
/** Projetos por workspace: 5+5+5+4+3+3 = 25. */
const PROJETOS = [5, 5, 5, 4, 3, 3];
/** Temas alternados: vizinhos (e o último com o primeiro) sempre diferentes. */
const TEMAS = ['padrao', 'trabalho', 'free', 'pessoal', 'padrao', 'trabalho'];

test('CA-17.23: 6 workspaces, 25 projetos e 15 terminais: troca entre temas diferentes e nenhum órfão ao fechar', async () => {
  test.setTimeout(180_000);

  const execucao = process.env.MIMIC_EXECUCAO_TESTE ?? `avulsa-${process.pid}`;
  const area = pastaTemporaria(`mimic-teste-${execucao}-ca-17-23-`);
  const programas = join(area, 'programas');
  cpSync(resolve('testes', 'programas'), programas, { recursive: true });

  const montados: WorkspaceMontado[] = PROJETOS.map((projetos, i) => ({ id: `w${i + 1}`, nome: `Carga ${i + 1}`, tema: TEMAS[i]!, projetos }));
  const dados = await abrirComWorkspaces(montados, 'w1-p1');
  const { janela, mimic } = dados;
  const pidDoMimic = mimic.app.process().pid!;
  let arvore: ProcessoConferido[] = [];
  try {
    await esperarPronto(janela);
    await esperarPonte(janela);

    // Um workspace por vez: o projeto ativo dele ganha 3 terminais (5 projetos no total, nos 5 primeiros workspaces).
    const total = PROJETOS.reduce((a, b) => a + b, 0);
    expect(total).toBe(25);
    for (let i = 0; i < 5; i++) {
      if (i > 0) await botaoDoWorkspace(janela, `w${i + 1}`).click();
      await expect.poll(async () => (await ativosNoPrincipal(janela)).workspace).toBe(`w${i + 1}`);
      await opcaoDaVisao(janela, 'Terminal').click();
      const antes = await janela.getByRole('tablist', { name: 'Terminais' }).getByRole('tab').count();
      await Promise.all(Array.from({ length: TERMINAIS_POR_PROJETO }, () => criarTerminal(janela, argumentosParaPrograma(programas, 'linhas.mjs', 20_000, 20))));
      await expect.poll(() => janela.getByRole('tablist', { name: 'Terminais' }).getByRole('tab').count(), { timeout: 30_000 }).toBe(antes + TERMINAIS_POR_PROJETO);
    }

    // Volta ao primeiro e troca 20 vezes, em ciclo (cada passo muda o tema): mede da ação ao tema de destino mais dois quadros.
    await botaoDoWorkspace(janela, 'w1').click();
    await expect.poll(async () => (await ativosNoPrincipal(janela)).workspace).toBe('w1');
    const tempos: number[] = [];
    let atual = 0;
    for (let n = 0; n < TROCAS; n++) {
      const destino = (atual + 1) % 6;
      atual = destino;
      const ms = await janela.evaluate(
        async ({ id, tema }) => {
          const botao = document.querySelector<HTMLButtonElement>(`nav[aria-label="Workspaces"] button[data-workspace-id="${id}"]`)!;
          const raiz = document.documentElement;
          const inicio = performance.now();
          botao.click();
          while ((raiz.dataset['tema'] ?? 'padrao') !== tema) {
            if (performance.now() - inicio > 5_000) throw new Error(`o tema ${tema} não chegou`);
            await new Promise<void>((r) => requestAnimationFrame(() => r()));
          }
          await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
          return performance.now() - inicio;
        },
        { id: `w${destino + 1}`, tema: TEMAS[destino]! },
      );
      tempos.push(ms);
      await expect.poll(async () => (await ativosNoPrincipal(janela)).workspace).toBe(`w${destino + 1}`);
      await janela.waitForTimeout(200);
    }

    const foto = fotografar();
    const raiz = foto.find((p) => p.pid === pidDoMimic)!;
    arvore = [{ pid: raiz.pid, criado: raiz.criado }, ...descendentes(foto, { pid: raiz.pid, criado: raiz.criado }).map((p) => ({ pid: p.pid, criado: p.criado }))];

    const resultado = {
      workspaces: PROJETOS.length,
      projetos: total,
      terminais: 5 * TERMINAIS_POR_PROJETO,
      processosDaArvore: arvore.length,
      trocas: { quantas: tempos.length, p50: percentil(tempos, 50), p95: percentil(tempos, 95), max: Math.max(...tempos) },
    };
    mkdirSync(resolve('saida', 'relatorios'), { recursive: true });
    writeFileSync(resolve('saida', 'relatorios', 'CA-17.23.json'), `${JSON.stringify(resultado, null, 2)}\n`);
    console.log(`CA-17.23 ${JSON.stringify(resultado)}`);

    expect(tempos).toHaveLength(TROCAS);
    expect(resultado.trocas.p95, 'troca de workspace entre temas diferentes, percentil 95 (ms)').toBeLessThanOrEqual(LIMITE_TROCA_MS);
    expect(arvore.length, 'processos do Mimic (com os 15 terminais)').toBeGreaterThan(15);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await dados.limpar();
    const sobras = await esperarSumirOuMatar(arvore, 15_000);
    rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    expect(sobras, 'processos da árvore do Mimic que sobraram').toEqual([]);
  }
});
