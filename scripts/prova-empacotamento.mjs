// Prova do empacotamento sob o Smart App Control (tarefa 3). Uso: node scripts/prova-empacotamento.mjs <A|B|C|D> [--aberturas 5]
// Para a variante: empacota os dois artefatos, empacota de novo com outro conteúdo (hash do executável), abre o artefato de
// uso diário N vezes, abre o artefato de teste pelo Playwright e lê o log de integridade. Grava saida/prova/<V>/resultado.json.
// Nada aqui desliga, contorna nem cria exceção no Smart App Control.
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron as electron } from '@playwright/test';
import { abrirCopia } from './apoio/abrir-copia.mjs';
import { estadoSmartAppControl, eventosDeBloqueioDesde, eventosParaPasta } from './apoio/integridade.mjs';
import { empacotarVariante as empacotar } from './apoio/variantes-da-prova.mjs';

const variante = process.argv[2];
const posicao = process.argv.indexOf('--aberturas');
const aberturas = posicao >= 0 ? Number(process.argv[posicao + 1]) : 5;
// O Playwright pode rejeitar a mesma promessa de lançamento duas vezes; a falha já é registrada no try/catch abaixo.
process.on('unhandledRejection', () => undefined);
if (!['A', 'B', 'C', 'D'].includes(variante ?? '')) {
  console.error('uso: node scripts/prova-empacotamento.mjs <A|B|C|D> [--aberturas N]');
  process.exit(1);
}

const raiz = resolve('saida', 'prova', variante);
const pastaA = join(raiz, 'empacotamento-1');
const pastaB = join(raiz, 'empacotamento-2');
rmSync(raiz, { recursive: true, force: true });
mkdirSync(raiz, { recursive: true });
const registro = (texto) => {
  console.log(texto);
  appendFileSync(join(raiz, 'prova.log'), `${texto}\n`);
};

const resultado = {
  variante,
  maquina: 'notebook i5-1334U, 15,7 GB, antivírus ligados',
  smartAppControl: estadoSmartAppControl(),
  inicio: new Date().toISOString(),
};
const desde = new Date();

/** Empacotamento 1: com os builds do commit atual. Empacotamento 2: o build com uma linha a mais (outro conteúdo, mesmo executável-base). */
async function empacotarDuasVezes() {
  const t0 = Date.now();
  const primeiro = await empacotar({ variante, saida: pastaA, raizBuilds: resolve('saida') });
  resultado.empacotamentoMs = Date.now() - t0;
  const copia = join(raiz, 'builds-alterados');
  for (const nome of ['build-teste', 'build-diario']) {
    cpSync(resolve('saida', nome), join(copia, nome), { recursive: true });
    appendFileSync(join(copia, nome, 'principal', 'index.cjs'), `\n// segundo empacotamento da prova (${variante})\n`);
  }
  const segundo = await empacotar({ variante, saida: pastaB, raizBuilds: copia });
  rmSync(copia, { recursive: true, force: true });
  resultado.hashExecutavel = {
    diario: { primeiro: primeiro.diario.hashExecutavel, segundo: segundo.diario.hashExecutavel, iguais: primeiro.diario.hashExecutavel === segundo.diario.hashExecutavel },
    teste: { primeiro: primeiro.teste.hashExecutavel, segundo: segundo.teste.hashExecutavel, iguais: primeiro.teste.hashExecutavel === segundo.teste.hashExecutavel },
  };
  resultado.travas = primeiro.diario.travas;
  return primeiro;
}

const gerados = await empacotarDuasVezes();
registro(`empacotado em ${resultado.empacotamentoMs} ms; hash iguais: diário ${resultado.hashExecutavel.diario.iguais}, teste ${resultado.hashExecutavel.teste.iguais}`);

resultado.aberturasDiario = [];
for (let i = 1; i <= aberturas; i += 1) {
  const pastaDados = mkdtempSync(join(tmpdir(), `mimic-prova-${variante}-`));
  const alvo = gerados.diario;
  const copia = await abrirCopia({ executavel: alvo.executavel, argumentos: alvo.argumentos, pastaDados });
  const { codigoDeSaida } = await copia.fechar();
  const nativos = copia.nativos ? { nodePty: copia.nativos.nodePty, parcelWatcher: copia.nativos.parcelWatcher } : null;
  resultado.aberturasDiario.push({
    n: i,
    abriu: copia.abriu,
    titulo: copia.titulo ?? null,
    tempoMs: copia.tempoMs,
    nativos,
    saiuAntes: copia.saiu ?? null,
    erroDeInicio: copia.erroDeInicio ?? null,
    codigoDeSaida,
  });
  registro(`abertura ${i}: ${copia.abriu ? 'ABRIU' : 'NAO ABRIU'} em ${copia.tempoMs} ms ${copia.erroDeInicio ?? ''}`);
  rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

// Playwright abre o artefato de teste.
{
  const alvo = gerados.teste;
  const pastaDados = mkdtempSync(join(tmpdir(), `mimic-prova-pw-${variante}-`));
  const env = { ...process.env, MIMIC_PASTA_DADOS: pastaDados };
  delete env.ELECTRON_RUN_AS_NODE;
  let app;
  try {
    app = await electron.launch({ executablePath: alvo.executavel, args: alvo.argumentos, env, timeout: 40_000 });
    const janela = await app.firstWindow({ timeout: 30_000 });
    await janela.waitForLoadState('load');
    resultado.playwright = { abre: true, titulo: await janela.title(), url: janela.url() };
  } catch (erro) {
    resultado.playwright = { abre: false, erro: (erro instanceof Error ? erro.message : String(erro)).split('\n')[0] };
  } finally {
    await app?.close().catch(() => undefined);
    try {
      rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    } catch {
      // pasta temporária ainda em uso por um processo que está saindo: sobra no %TEMP%, sem efeito na medição
    }
  }
  registro(`Playwright: ${JSON.stringify(resultado.playwright)}`);
}

// Log de integridade: tudo o que o Windows bloqueou ou auditou desde o início, só para caminhos da prova.
await new Promise((ok) => setTimeout(ok, 4000));
const eventos = eventosDeBloqueioDesde(desde);
const daPasta = eventosParaPasta(eventos, raiz);
const resumo = new Map();
for (const evento of daPasta) {
  const alvo = /load (.+?) that did not/.exec(evento.mensagem)?.[1] ?? evento.mensagem.slice(0, 160);
  const chave = `${evento.id} ${alvo}`;
  resumo.set(chave, (resumo.get(chave) ?? 0) + 1);
}
resultado.integridade = {
  eventosNoPeriodo: eventos.length,
  eventosDaPasta: daPasta.length,
  porTipoEArquivo: Object.fromEntries(resumo),
};
resultado.fim = new Date().toISOString();
resultado.aprovada =
  resultado.aberturasDiario.every((a) => a.abriu && a.titulo === 'Mimic' && a.nativos) &&
  resultado.playwright.abre === true &&
  daPasta.length === 0 &&
  resultado.hashExecutavel.diario.iguais;
writeFileSync(join(raiz, 'resultado.json'), `${JSON.stringify(resultado, null, 2)}\n`);
registro(`variante ${variante}: ${resultado.aprovada ? 'PASSOU' : 'NAO PASSOU'}; eventos da pasta: ${daPasta.length}`);
if (!existsSync(join(raiz, 'resultado.json'))) process.exit(1);
