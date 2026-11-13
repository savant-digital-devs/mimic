// Prova de carga dos terminais (D-015). Máquina de referência: o notebook, na tomada. Cenário: 15 terminais com
// linhas.mjs a 100 linhas por segundo; 60 s alternando o terminal visível 20 vezes (com teclas numa caixa de texto de
// teste), depois 60 s com a janela minimizada. Critérios: troca em até 200 ms (p95), atraso de tecla até 50 ms (p95),
// numeração sem lacuna em nenhum terminal (inclusive minimizado) e nenhum processo sobrando no fim.
// Registra o pico de memória privada da árvore (a cada segundo): o teto dos terminais é esse pico × 1,5.
import { mkdirSync, writeFileSync, cpSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirComDados, opcaoDaVisao } from '../apoio/visoes';
import { percentil } from '../apoio/estatistica';
import { iniciarMedicaoDeMemoria } from '../apoio/medir-memoria';
import { descendentes, esperarSumirOuMatar, fotografar, type ProcessoConferido } from '../apoio/processos';
import { argumentosParaPrograma, criarTerminal, esperarPonte, mostrar } from '../apoio/terminais-na-interface';
import { pastaTemporaria } from '../apoio/temporaria';

const TERMINAIS = 15;
const LINHAS_POR_SEGUNDO = 100;
const TROCAS = 20;
const FASE_VISIVEL_MS = 60_000;
const FASE_MINIMIZADA_MS = 60_000;
const LIMITE_TROCA_MS = 200;
const LIMITE_TECLA_MS = 50;
const MIB = 1024 * 1024;
/** Prazo para uma rajada de ~3 MiB (acima do limite de 1 MiB da contrapressão) ser confirmada com a janela minimizada. */
const PRAZO_DA_RAJADA_MINIMIZADA_MS = 15_000;

test('15 terminais a 100 linhas por segundo: troca, teclas, numeração, minimizado e memória', async () => {
  test.setTimeout(600_000);

  // Cópia própria dos programas: a linha de comando dos processos fica única e achável, mesmo se algo sobrar.
  const execucao = process.env.MIMIC_EXECUCAO_TESTE ?? `avulsa-${process.pid}`;
  const area = pastaTemporaria(`mimic-teste-${execucao}-carga-`);
  const programas = join(area, 'programas');
  cpSync(resolve('testes', 'programas'), programas, { recursive: true });

  // Os terminais ficam na visão Terminal de um projeto (D-074, plano 03, tarefa 12): o Mimic abre com projetos e a visão
  // vai a Terminal antes de criar os terminais; as trocas só trocam o terminal visível.
  const dados = await abrirComDados('3-projetos');
  const { mimic } = dados;
  const { janela } = mimic;
  const pidDoMimic = mimic.app.process().pid!;
  const memoria = iniciarMedicaoDeMemoria(pidDoMimic);
  let arvore: ProcessoConferido[] = [];
  try {
    await esperarPonte(janela);
    // A visão Terminal pelo seletor (não por `mostrar`, que abriria uma medição de troca a mais).
    await opcaoDaVisao(janela, 'Terminal').click();

    // 15 terminais, todos com a mesma numeração. 20000 linhas passam do que a prova consome (cerca de 130 s).
    const ids = await Promise.all(
      Array.from({ length: TERMINAIS }, () => criarTerminal(janela, argumentosParaPrograma(programas, 'linhas.mjs', 20_000, LINHAS_POR_SEGUNDO))),
    );
    await expect.poll(() => janela.getByRole('navigation', { name: 'Terminais' }).getByRole('button').count(), { timeout: 60_000 }).toBe(TERMINAIS);
    await expect
      .poll(async () => (await Promise.all(ids.map((id) => janela.evaluate((i) => window.mimicTeste!.lacunasDoTerminal(i).linhas, id)))).filter((n) => n > 0).length, { timeout: 60_000 })
      .toBe(TERMINAIS);

    // Fase 1: 60 s alternando o terminal visível; teclas na caixa de texto de teste enquanto isso.
    await janela.locator('textarea.caixa-de-teste').focus();
    const fimDaFase = Date.now() + FASE_VISIVEL_MS;
    const teclas = (async () => {
      while (Date.now() < fimDaFase) {
        await janela.keyboard.press('a');
        await janela.waitForTimeout(250);
      }
    })();
    const intervaloDeTroca = FASE_VISIVEL_MS / TROCAS;
    for (let i = 0; i < TROCAS; i++) {
      const inicio = Date.now();
      await mostrar(janela, ids[i % TERMINAIS]!);
      await janela.waitForTimeout(Math.max(0, intervaloDeTroca - (Date.now() - inicio)));
    }
    await teclas;

    // Fase 2: 60 s com a janela minimizada. A saída continua chegando e sendo conferida.
    await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.minimize());
    expect(await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isMinimized())).toBe(true);
    const linhasAntes = await Promise.all(ids.map((id) => janela.evaluate((i) => window.mimicTeste!.lacunasDoTerminal(i).ultima, id)));
    // Rajada acima de 1 MiB num terminal, com a janela minimizada: a contrapressão pausa o pty e só retoma quando o xterm
    // confirma a leitura (`consumido`). Com a limitação de segundo plano ligada, os temporizadores do xterm atrasam e isto estoura o prazo.
    const caracteresAntes = await janela.evaluate((i) => window.mimicTeste!.lacunasDoTerminal(i).caracteres, ids[0]!);
    const inicioDaRajada = Date.now();
    await janela.evaluate((i) => window.mimicTeste!.escreverNoTerminal(i, 'd\r'), ids[0]!);
    await expect
      .poll(async () => (await janela.evaluate((i) => window.mimicTeste!.lacunasDoTerminal(i).caracteres, ids[0]!)) - caracteresAntes, { timeout: PRAZO_DA_RAJADA_MINIMIZADA_MS, intervals: [250] })
      .toBeGreaterThanOrEqual(3 * MIB);
    const rajadaMinimizadaMs = Date.now() - inicioDaRajada;
    await janela.waitForTimeout(Math.max(0, FASE_MINIMIZADA_MS - rajadaMinimizadaMs));
    await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.restore());
    await janela.waitForTimeout(2000);

    // Resultados.
    const marcas = await janela.evaluate(() => window.mimicTeste!.marcas());
    const trocas = marcas.filter((m) => m.nome === 'troca').map((m) => m.ms);
    const teclasMs = marcas.filter((m) => m.nome === 'atraso-tecla').map((m) => m.ms);
    const teclasPinturaMs = marcas.filter((m) => m.nome === 'atraso-tecla-pintura').map((m) => m.ms);
    const numeracao = await Promise.all(ids.map((id) => janela.evaluate((i) => window.mimicTeste!.lacunasDoTerminal(i), id)));

    // Árvore de processos do Mimic, para conferir no fim que nada sobra.
    const foto = fotografar();
    const raiz = foto.find((p) => p.pid === pidDoMimic)!;
    arvore = [{ pid: raiz.pid, criado: raiz.criado }, ...descendentes(foto, { pid: raiz.pid, criado: raiz.criado }).map((p) => ({ pid: p.pid, criado: p.criado }))];

    const resumoDeMemoria = memoria.parar();
    const resultado = {
      terminais: TERMINAIS,
      trocas: { quantas: trocas.length, p50: percentil(trocas, 50), p95: percentil(trocas, 95), max: Math.max(...trocas) },
      atrasoDeTecla: { quantas: teclasMs.length, p50: percentil(teclasMs, 50), p95: percentil(teclasMs, 95), max: Math.max(...teclasMs) },
      atrasoDeTeclaAtePintura: { quantas: teclasPinturaMs.length, p50: percentil(teclasPinturaMs, 50), p95: percentil(teclasPinturaMs, 95), max: Math.max(...teclasPinturaMs) },
      rajadaMinimizadaMs,
      lacunas: numeracao.map((n) => n.lacunas),
      repetidas: numeracao.map((n) => n.repetidas),
      ultimaLinha: numeracao.map((n) => n.ultima),
      linhasNoPeriodoMinimizado: numeracao.map((n, i) => n.ultima - linhasAntes[i]!),
      memoria: {
        amostras: resumoDeMemoria.amostras,
        picoTotalMiB: +(resumoDeMemoria.picoTotal / MIB).toFixed(1),
        tetoSugeridoMiB: +((resumoDeMemoria.picoTotal * 1.5) / MIB).toFixed(1),
        porProcesso: Object.fromEntries(
          Object.entries(resumoDeMemoria.picoPorProcesso).map(([nome, v]) => [nome, { picoSomaMiB: +(v.soma / MIB).toFixed(1), picoIndividualMiB: +(v.individual / MIB).toFixed(1), maxProcessos: v.maxProcessos }]),
        ),
      },
    };
    mkdirSync(resolve('saida', 'relatorios'), { recursive: true });
    writeFileSync(resolve('saida', 'relatorios', 'carga-terminais.json'), `${JSON.stringify(resultado, null, 2)}\n`);
    console.log(`CARGA ${JSON.stringify(resultado)}`);

    // Critérios de aprovação (D-015). Nada aqui é afrouxado: se algum falhar, a prova falhou.
    expect(trocas).toHaveLength(TROCAS);
    expect(resultado.trocas.p95, 'troca de terminal, percentil 95 (ms)').toBeLessThanOrEqual(LIMITE_TROCA_MS);
    expect(teclasMs.length, 'teclas medidas').toBeGreaterThanOrEqual(100);
    expect(resultado.atrasoDeTecla.p95, 'atraso de tecla, percentil 95 (ms)').toBeLessThanOrEqual(LIMITE_TECLA_MS);
    expect(resultado.atrasoDeTeclaAtePintura.p95, 'atraso de tecla até a pintura, percentil 95 (ms)').toBeLessThanOrEqual(LIMITE_TECLA_MS);
    expect(resultado.lacunas, 'lacunas na numeração de cada terminal').toEqual(Array(TERMINAIS).fill(0));
    // A saída chegou de fato durante o minimizado (60 s a 100/s = 6000, com folga) e a numeração seguiu inteira.
    for (const quantas of resultado.linhasNoPeriodoMinimizado) expect(quantas).toBeGreaterThanOrEqual(5000);
    expect(resultado.memoria.amostras).toBeGreaterThan(100);

    // Encerra tudo pelo caminho normal e confere que nada sobra.
    for (const id of ids) await janela.evaluate((i) => window.mimicTeste!.encerrarTerminal(i), id);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    memoria.parar();
    await dados.limpar();
    const sobras = await esperarSumirOuMatar(arvore, 15_000);
    rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    expect(sobras, 'processos da árvore do Mimic que sobraram').toEqual([]);
  }
});
