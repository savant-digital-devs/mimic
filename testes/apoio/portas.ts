import { spawnSync } from 'node:child_process';

/** Portas TCP em escuta cujo dono é um dos PIDs dados (Get-NetTCPConnection, legível sem administrador). */
export function portasEmEscuta(pids: number[]): number[] {
  if (pids.length === 0) return [];
  const comando = `@(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { @(${pids.join(',')}) -contains $_.OwningProcess } | ForEach-Object { $_.LocalPort }) -join ','`;
  const saida = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', comando], { encoding: 'utf8' }).stdout.trim();
  return saida === '' ? [] : [...new Set(saida.split(',').map(Number))];
}

/** Verdadeiro se alguma porta TCP local `porta` está em escuta, de qualquer processo. */
export function algumaEscutaNaPorta(porta: number): boolean {
  const comando = `@(Get-NetTCPConnection -State Listen -LocalPort ${porta} -ErrorAction SilentlyContinue).Count`;
  const saida = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', comando], { encoding: 'utf8' }).stdout.trim();
  return Number(saida) > 0;
}
