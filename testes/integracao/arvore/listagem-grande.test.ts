// Custo da pasta grande no processo principal (CA-02.4, parte do principal; D-146, emenda 2 da auditoria do plano): ler a pasta
// do disco (`listarNoProjeto`) e montar a resposta compacta (`montarListagem`: filtro, chave de ordenação e corte), e, à parte,
// o que segura a linha de execução do principal sem esperar o disco: montar e validar a saída pelo esquema do canal. Cada medida
// vai para saida/relatorios/listagem-medicoes.jsonl, como evidência da meta (itens 3 da execução do C4, CHECKPOINTS.md).
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LIMITE_DA_PASTA } from '../../../src/compartilhado/arvore/contrato';
import { EsquemaListagemDaPasta } from '../../../src/compartilhado/canais-arvore';
import { listarNoProjeto, type EntradaDeListagem } from '../../../src/principal/arquivos/operacoes';
import { PRAZO_PADRAO_MS } from '../../../src/principal/arquivos/prazo';
import { montarListagem } from '../../../src/principal/arvore/listagem';
import { percentil } from '../../apoio/estatistica';
import { pastaTemporaria } from '../../apoio/temporaria';

const EXECUCOES = 5;
const RELATORIO = resolve('saida', 'relatorios', 'listagem-medicoes.jsonl');

const area = pastaTemporaria('mimic-listagem-grande-');
// Apagar 70.000 arquivos no Windows passa do prazo padrão dos ganchos.
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }), 240_000);

/** Pasta com `quantos` arquivos de nomes variados (números, caixa e acento, para a ordenação trabalhar de verdade). */
function pastaCom(quantos: number): string {
  const raiz = join(area, `p${quantos}`);
  const pasta = join(raiz, 'grande');
  mkdirSync(pasta, { recursive: true });
  const prefixos = ['arquivo', 'Arquivo', 'ação', 'Índice', 'modulo-', 'z_'];
  for (let i = 0; i < quantos; i++) writeFileSync(join(pasta, `${prefixos[i % prefixos.length]}${i}.ts`), '');
  return raiz;
}

interface Medida {
  total: number;
  sincrono: number;
}

/** Uma execução: lê e monta (o tempo da resposta); e mede à parte a parte síncrona (montar e validar a saída). */
async function medir(raiz: string, quantos: number): Promise<Medida> {
  const inicio = performance.now();
  const lido = await listarNoProjeto(raiz, 'grande');
  if (!lido.ok) throw new Error(`a listagem falhou: ${lido.erro.codigo}`);
  const listagem = montarListagem(lido.valor);
  const total = performance.now() - inicio;
  expect(listagem.total).toBe(quantos);
  expect(listagem.nomes).toHaveLength(Math.min(quantos, LIMITE_DA_PASTA));

  const entradas: readonly EntradaDeListagem[] = lido.valor;
  const inicioSincrono = performance.now();
  const validado = EsquemaListagemDaPasta.safeParse(montarListagem(entradas));
  const sincrono = performance.now() - inicioSincrono;
  expect(validado.success).toBe(true);
  return { total, sincrono };
}

async function medirVarias(raiz: string, quantos: number, rotulo: string): Promise<{ p95: number; p95Sincrono: number }> {
  // Uma leitura de aquecimento (cache de diretório do sistema e compilação do JIT), fora da conta, como na interface aberta.
  await medir(raiz, quantos);
  const medidas: Medida[] = [];
  for (let i = 0; i < EXECUCOES; i++) medidas.push(await medir(raiz, quantos));
  const p95 = percentil(medidas.map((m) => m.total), 95);
  const p95Sincrono = percentil(medidas.map((m) => m.sincrono), 95);
  const registro = { teste: rotulo, itens: quantos, execucoes: EXECUCOES, msLidaEMontada: medidas.map((m) => Math.round(m.total)), msMontarEValidar: medidas.map((m) => Math.round(m.sincrono)), p95: Math.round(p95), p95Sincrono: Math.round(p95Sincrono) };
  mkdirSync(resolve('saida', 'relatorios'), { recursive: true });
  appendFileSync(RELATORIO, `${JSON.stringify({ ...registro, quando: new Date().toISOString() })}\n`);
  console.log(`[listagem-grande] ${JSON.stringify(registro)}`);
  return { p95, p95Sincrono };
}

describe('pasta grande no processo principal', () => {
  let raiz20 = '';
  let raiz50 = '';

  beforeAll(() => {
    raiz20 = pastaCom(20_000);
    raiz50 = pastaCom(LIMITE_DA_PASTA);
  }, 240_000);

  it('CA-02.4: @tempo pasta de 20.000 arquivos lida e montada em até 300 ms no percentil 95 de 5 execuções', async () => {
    const { p95 } = await medirVarias(raiz20, 20_000, 'CA-02.4 20.000');
    expect(p95).toBeLessThanOrEqual(300);
  });

  it('@tempo pasta no teto (50.000 arquivos) lida e montada dentro do prazo da listagem, e montar e validar seguram o principal por até 300 ms no percentil 95', async () => {
    const { p95, p95Sincrono } = await medirVarias(raiz50, LIMITE_DA_PASTA, 'teto 50.000');
    // A leitura inteira cabe no prazo do canal (D-105): passar dele seria TEMPO_ESGOTADO numa pasta que existe.
    expect(p95).toBeLessThan(PRAZO_PADRAO_MS);
    // A parte síncrona (sem esperar disco) é a que para os outros canais e a partida enquanto roda.
    expect(p95Sincrono).toBeLessThanOrEqual(300);
  });
});
