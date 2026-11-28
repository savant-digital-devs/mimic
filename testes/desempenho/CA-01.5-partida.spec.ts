// Partida com um projeto que não responde (CA-01.5, "utilizável dentro do tempo"), pelo método do CA-G.4: do início do
// processo principal (`process.getCreationTime()`) à marca `pronto` da interface, 10 partidas quentes, percentil 90 abaixo de
// 3 s. A primeira partida (fria: cache de disco, Smart App Control) é medida e registrada à parte, fora do percentil.
// Cenário de CA-01.5: três projetos, o primeiro é o ativo gravado com a pasta apagada, o segundo disponível e o terceiro numa
// pasta que nunca responde (`MIMIC_TESTE_PASTAS_MUDAS`). Os dados são regravados antes de cada partida, para todas começarem
// iguais (a partida grava o segundo como ativo, R-01.7). Sem a recarga que `abrirMimic` faz por padrão: a marca vale para o
// primeiro documento.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { percentil } from '../apoio/estatistica';
import { abrirMimic } from '../apoio/abrir-mimic';
import { criarProjeto } from '../apoio/projeto-de-teste';
import { gravarProjetos, marcaPronto, projetosDaBarra } from '../apoio/projetos-na-interface';
import { pastaTemporaria } from '../apoio/temporaria';

const PARTIDAS_QUENTES = 10;
/** CA-G.4: percentil 90 da partida quente abaixo de 3 s. Não se afrouxa. */
const LIMITE_P90_MS = 3_000;

test('CA-01.5: @tempo com um projeto em caminho que não responde, o p90 da partida até "pronto" fica abaixo de 3.000 ms', async () => {
  test.setTimeout(600_000);
  const pastaDados = pastaTemporaria('mimic-partida-');
  const base = pastaTemporaria('mimic-partida-pastas-');
  const apagada = join(base, 'apagada');
  const segundo = await criarProjeto('basico');
  const muda = await criarProjeto('basico');
  const projetos = [
    { id: 'p1', nomeExibicao: 'Loja', cor: 'c1', pasta: apagada },
    { id: 'p2', nomeExibicao: 'Blog', cor: 'c2', pasta: segundo.pasta },
    { id: 'p3', nomeExibicao: 'Rede', cor: 'c3', pasta: muda.pasta },
  ];
  const env = { MIMIC_TESTE_PASTAS_MUDAS: JSON.stringify([muda.pasta]) };

  /**
   * Uma partida: regrava os dados, abre, espera `pronto` e devolve o tempo desde a criação do processo principal e o ativo na
   * tela na hora da marca.
   */
  async function partir(): Promise<{ ms: number; ativo: string | null }> {
    mkdirSync(apagada, { recursive: true });
    await gravarProjetos(pastaDados, projetos, 'p1');
    rmSync(apagada, { recursive: true, force: true });
    const mimic = await abrirMimic({ pastaDados, env, recarregar: false });
    try {
      const pronto = await marcaPronto(mimic.janela);
      const criacao = await mimic.app.evaluate(() => process.getCreationTime());
      expect(criacao, 'process.getCreationTime() do principal').not.toBeNull();
      // Utilizável de fato: o seletor de projetos (R-17.4) tem os três (nenhum some, R-01.11).
      expect(await projetosDaBarra(mimic.janela)).toHaveLength(3);
      return { ms: pronto.ms - criacao!, ativo: pronto.ativo };
    } finally {
      await mimic.fechar();
    }
  }

  try {
    const partidas = [await partir()];
    for (let i = 0; i < PARTIDAS_QUENTES; i++) partidas.push(await partir());
    const fria = partidas[0]!.ms;
    const quentes = partidas.slice(1).map((p) => p.ms);

    const resultado = {
      friaMs: Math.round(fria),
      quentesMs: quentes.map(Math.round),
      p50: Math.round(percentil(quentes, 50)),
      p90: Math.round(percentil(quentes, 90)),
      max: Math.round(Math.max(...quentes)),
      ativoNoPronto: partidas.map((p) => p.ativo),
    };
    mkdirSync(resolve('saida', 'relatorios'), { recursive: true });
    writeFileSync(resolve('saida', 'relatorios', 'partida-CA-01.5.json'), `${JSON.stringify(resultado, null, 2)}\n`);
    console.log(`PARTIDA ${JSON.stringify(resultado)}`);

    expect(quentes).toHaveLength(PARTIDAS_QUENTES);
    // A marca vem do segundo, disponível (R-01.7): nunca do ativo gravado indisponível, que ia ser trocado (D-137), nem da
    // tela inicial. Uma marca dessas pararia a medição cedo demais.
    expect(partidas.map((p) => p.ativo), 'o ativo na tela na hora de "pronto"').toEqual(partidas.map(() => 'p2 disponivel'));
    for (const ms of quentes) expect(ms, 'a marca vem depois da criação do processo').toBeGreaterThan(0);
    expect(resultado.p90, 'partida quente até "pronto", percentil 90 (ms)').toBeLessThan(LIMITE_P90_MS);
  } finally {
    for (const pasta of [pastaDados, base]) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await segundo.limpar();
    await muda.limpar();
  }
});
