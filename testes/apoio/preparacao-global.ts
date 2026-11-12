import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ARQUIVO_BARRADAS, ARQUIVO_PROCESSOS, ARQUIVO_VIOLACOES } from './abrir-mimic';
import { fotografarProtegidas } from './fotografia-appdata';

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

  const conferirPastasProtegidas = fotografarProtegidas();

  return async () => {
    const falhas: string[] = [];

    falhas.push(...conferirPastasProtegidas());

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
