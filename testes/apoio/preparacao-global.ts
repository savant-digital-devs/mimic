import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ARQUIVO_BARRADAS, ARQUIVO_PROCESSOS, ARQUIVO_VIOLACOES } from './abrir-mimic';

type Fotografia = Record<string, string>;

function pastasProtegidas(): string[] {
  const appdata = process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming');
  return ['Mimic', 'Mimic-dev', 'Electron'].map((nome) => join(appdata, nome));
}

/** Nome, tamanho e data de cada arquivo e pasta (recursivo); pasta ausente vira fotografia vazia. */
function fotografar(raiz: string, base = raiz, resultado: Fotografia = {}): Fotografia {
  if (!existsSync(raiz)) return resultado;
  for (const nome of readdirSync(raiz)) {
    const caminho = join(raiz, nome);
    const info = statSync(caminho);
    resultado[caminho.slice(base.length)] = `${info.isDirectory() ? 'pasta' : info.size}|${info.mtimeMs}`;
    if (info.isDirectory()) fotografar(caminho, base, resultado);
  }
  return resultado;
}

function diferencas(antes: Fotografia, depois: Fotografia): string[] {
  const achadas: string[] = [];
  for (const chave of new Set([...Object.keys(antes), ...Object.keys(depois)])) {
    if (antes[chave] !== depois[chave]) achadas.push(chave);
  }
  return achadas;
}

function processoVivo(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Processos cuja linha de comando leva a pasta de dados temporária desta execução. */
function sobrasPorLinhaDeComando(execucao: string): string[] {
  const filtro = `$_.ProcessId -ne $PID -and $_.CommandLine -like '*mimic-teste-${execucao}-*'`;
  const saida = execFileSync(
    'pwsh',
    ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { ${filtro} } | ForEach-Object { "$($_.ProcessId) $($_.Name)" }`],
    { encoding: 'utf8' },
  );
  return saida.split(/\r?\n/).filter((linha) => linha.trim() !== '');
}

function lerLinhas(arquivo: string): unknown[] {
  if (!existsSync(arquivo)) return [];
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => JSON.parse(linha) as unknown);
}

/**
 * Antes da suíte: fotografa as pastas de dados reais. Depois: falha se algo mudou nelas, se algum teste
 * teve requisição barrada ou se sobrou processo da execução.
 */
export default async function preparacaoGlobal(): Promise<() => Promise<void>> {
  const execucao = randomUUID().slice(0, 8);
  process.env.MIMIC_EXECUCAO_TESTE = execucao;
  mkdirSync(join('saida', 'relatorios'), { recursive: true });
  rmSync(ARQUIVO_BARRADAS, { force: true });
  rmSync(ARQUIVO_PROCESSOS, { force: true });
  rmSync(ARQUIVO_VIOLACOES, { force: true });

  const antes = new Map(pastasProtegidas().map((pasta) => [pasta, fotografar(pasta)]));

  return async () => {
    const falhas: string[] = [];

    for (const [pasta, fotoAntes] of antes) {
      const mudou = diferencas(fotoAntes, fotografar(pasta));
      if (mudou.length > 0) falhas.push(`A pasta ${pasta} mudou durante a suíte: ${mudou.slice(0, 10).join(', ')}`);
    }

    const barradas = lerLinhas(ARQUIVO_BARRADAS);
    if (barradas.length > 0) falhas.push(`Houve requisições barradas: ${JSON.stringify(barradas)}`);

    const violacoes = lerLinhas(ARQUIVO_VIOLACOES);
    if (violacoes.length > 0) falhas.push(`Houve violações da política de conteúdo: ${JSON.stringify(violacoes)}`);

    const vivos = (lerLinhas(ARQUIVO_PROCESSOS) as { pid: number }[]).filter(({ pid }) => processoVivo(pid));
    if (vivos.length > 0) falhas.push(`Sobraram processos principais do Mimic: ${vivos.map(({ pid }) => pid).join(', ')}`);

    const sobras = sobrasPorLinhaDeComando(execucao);
    if (sobras.length > 0) falhas.push(`Sobraram processos da execução ${execucao}: ${sobras.join('; ')}`);

    if (falhas.length > 0) throw new Error(falhas.join('\n'));
  };
}
