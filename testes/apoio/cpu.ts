import { spawnSync } from 'node:child_process';

/** Tempo de CPU acumulado de cada processo, lido dos contadores de desempenho do Windows (não exigem administrador). */
export interface LeituraDeCpu {
  /** Relógio do contador, em unidades de 100 ns. */
  instante: number;
  /** PID -> { nome, cpu acumulada em unidades de 100 ns }. */
  processos: Map<number, { nome: string; cpu: number }>;
}

const COMANDO =
  "@(Get-CimInstance -ClassName Win32_PerfRawData_PerfProc_Process | ForEach-Object { [pscustomobject]@{ p = $_.IDProcess; n = $_.Name; c = $_.PercentProcessorTime; t = $_.Timestamp_Sys100NS } }) | ConvertTo-Json -Compress";

export function lerCpu(): LeituraDeCpu {
  const resultado = spawnSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', COMANDO], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (resultado.status !== 0) throw new Error(`não foi possível ler a CPU dos processos: ${resultado.stderr}`);
  const bruto = JSON.parse(resultado.stdout) as { p: number; n: string; c: number; t: number }[];
  const processos = new Map<number, { nome: string; cpu: number }>();
  for (const item of bruto) processos.set(item.p, { nome: item.n, cpu: Number(item.c) });
  return { instante: Number(bruto[0]?.t ?? 0), processos };
}

/** CPU gasta (ms) por um processo entre duas leituras; processo que nasceu no intervalo conta inteiro. */
export function cpuGastaMs(antes: LeituraDeCpu, depois: LeituraDeCpu, pid: number): number {
  const fim = depois.processos.get(pid);
  if (!fim) return 0;
  return (fim.cpu - (antes.processos.get(pid)?.cpu ?? 0)) / 10_000;
}

/** CPU gasta (ms) por todas as instâncias de um nome de imagem (WmiPrvSE, por exemplo) entre duas leituras. */
export function cpuGastaPorNomeMs(antes: LeituraDeCpu, depois: LeituraDeCpu, nome: string): number {
  let total = 0;
  for (const [pid, info] of depois.processos) if (info.nome === nome || info.nome.startsWith(`${nome}#`)) total += cpuGastaMs(antes, depois, pid);
  return total;
}

export function duracaoMs(antes: LeituraDeCpu, depois: LeituraDeCpu): number {
  return (depois.instante - antes.instante) / 10_000;
}
