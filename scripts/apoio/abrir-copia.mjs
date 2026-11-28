// Abre uma cópia empacotada do Mimic como processo comum (sem Playwright) e mede: título da janela lido pelo
// sistema (tasklist), evento `nativos.carregados` no log e encerramento. Serve à prova do empacotamento e aos testes
// do grupo artefato-diario.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const NOME_CONFIGURACAO_DE_TESTE = 'mimic.teste.json';

/** Título da janela principal do processo, como o sistema informa (tasklist /v); undefined se não há janela. */
export function tituloDaJanela(pid) {
  const resultado = spawnSync('tasklist', ['/v', '/fi', `PID eq ${pid}`, '/fo', 'csv', '/nh'], { encoding: 'utf8' });
  const linha = resultado.stdout.split(/\r?\n/).find((l) => l.startsWith('"'));
  if (!linha) return undefined;
  const campos = linha.slice(1, -1).split('","');
  const titulo = campos[campos.length - 1];
  return titulo === 'N/D' || titulo === 'N/A' ? undefined : titulo;
}

/** Linhas JSON do log do aplicativo na pasta de dados; vazio se ainda não existe. */
export function lerLog(pastaDados) {
  const arquivo = join(pastaDados, 'logs', 'mimic.log');
  if (!existsSync(arquivo)) return [];
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => JSON.parse(linha));
}

/** PIDs do processo e de toda a sua árvore de descendentes. */
export function arvoreDeProcessos(pidRaiz) {
  const saida = spawnSync(
    'pwsh',
    ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_Process | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId)" }'],
    { encoding: 'utf8' },
  ).stdout;
  const filhos = new Map();
  for (const linha of saida.split(/\r?\n/)) {
    const [pid, pai] = linha.trim().split(' ').map(Number);
    if (!pid) continue;
    filhos.set(pai, [...(filhos.get(pai) ?? []), pid]);
  }
  const todos = [pidRaiz];
  for (let i = 0; i < todos.length; i += 1) todos.push(...(filhos.get(todos[i]) ?? []));
  return todos;
}

function vivo(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

/**
 * Abre `executavel` com a pasta de dados de teste passada pelo arquivo ao lado dele (`configuracao: true`) e espera a
 * janela "Mimic" e o evento `nativos.carregados`. Devolve { pid, abriu, titulo, tempoMs, nativos, saiu, fechar() }.
 * `fechar()` encerra a árvore (primeiro o pedido educado, depois a força), apaga o arquivo de configuração e
 * devolve { codigoDeSaida }.
 */
export async function abrirCopia({ executavel, argumentos = [], pastaDados, configuracao = true, env = {}, limiteMs = 60_000 }) {
  const arquivoConfiguracao = join(dirname(executavel), NOME_CONFIGURACAO_DE_TESTE);
  if (configuracao) writeFileSync(arquivoConfiguracao, JSON.stringify({ pastaDados }));
  const ambiente = { ...process.env, ...env };
  delete ambiente.ELECTRON_RUN_AS_NODE;
  const inicio = Date.now();
  let saiu;
  let erroDeInicio;
  let filho;
  try {
    filho = spawn(executavel, argumentos, { env: ambiente, stdio: 'ignore', detached: false });
    filho.on('exit', (codigo) => {
      saiu = { codigo };
    });
    filho.on('error', (erro) => {
      erroDeInicio = erro.message;
    });
  } catch (erro) {
    // O Windows recusou carregar o executável (spawn UNKNOWN): é um resultado, não uma falha do harness.
    erroDeInicio = erro instanceof Error ? erro.message : String(erro);
  }

  let titulo;
  let nativos;
  while (Date.now() - inicio < limiteMs && !saiu && !erroDeInicio) {
    await esperar(300);
    titulo ??= filho?.pid === undefined ? undefined : tituloDaJanela(filho.pid) === 'Mimic Labs' ? 'Mimic Labs' : undefined;
    nativos ??= lerLog(pastaDados).find((linha) => linha.codigo === 'nativos.carregados');
    if (titulo && nativos) break;
  }
  const tempoMs = Date.now() - inicio;

  return {
    pid: filho?.pid,
    abriu: Boolean(titulo && nativos),
    titulo,
    nativos,
    tempoMs,
    saiu,
    erroDeInicio,
    async fechar() {
      if (filho?.pid !== undefined && vivo(filho.pid)) {
        spawnSync('taskkill', ['/PID', String(filho.pid), '/T']);
        for (let i = 0; i < 20 && vivo(filho.pid); i += 1) await esperar(250);
        if (vivo(filho.pid)) spawnSync('taskkill', ['/PID', String(filho.pid), '/T', '/F']);
        for (let i = 0; i < 20 && vivo(filho.pid); i += 1) await esperar(250);
      }
      if (configuracao) rmSync(arquivoConfiguracao, { force: true });
      return { codigoDeSaida: saiu?.codigo ?? null };
    },
  };
}
