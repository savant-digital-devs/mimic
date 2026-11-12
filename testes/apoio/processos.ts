import { spawnSync } from 'node:child_process';

/** Um processo da tabela do Windows. `criado` é a data de criação em ms desde 1970. */
export interface InfoProcesso {
  pid: number;
  ppid: number;
  criado: number;
  nome: string;
  linha: string;
}

/** Um processo que o teste criou: o PID só vale junto com a data de criação (o Windows reaproveita PIDs). */
export interface ProcessoConferido {
  pid: number;
  criado: number;
}

const COMANDO =
  "[Console]::OutputEncoding = [Text.Encoding]::UTF8; @(Get-CimInstance -ClassName Win32_Process | Where-Object { $_.CreationDate } | ForEach-Object { [pscustomobject]@{ p = $_.ProcessId; pp = $_.ParentProcessId; c = ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds(); n = $_.Name; l = [string]$_.CommandLine } }) | ConvertTo-Json -Compress";

/** Fotografia da tabela de processos agora (PID, pai, data de criação, nome e linha de comando). */
export function fotografar(): InfoProcesso[] {
  const resultado = spawnSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', COMANDO], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (resultado.status !== 0) throw new Error(`não foi possível fotografar os processos: ${resultado.stderr}`);
  const bruto = JSON.parse(resultado.stdout) as { p: number; pp: number; c: number; n: string; l: string }[];
  return bruto.map((item) => ({ pid: item.p, ppid: item.pp, criado: item.c, nome: item.n, linha: item.l }));
}

/** Descendentes de `raiz` pela cadeia de PID pai, só com filhos criados depois do pai (descarta PID reaproveitado). */
export function descendentes(foto: InfoProcesso[], raiz: ProcessoConferido): InfoProcesso[] {
  const achados: InfoProcesso[] = [];
  const pais = new Map<number, number>([[raiz.pid, raiz.criado]]);
  let cresceu = true;
  while (cresceu) {
    cresceu = false;
    for (const processo of foto) {
      const criadoDoPai = pais.get(processo.ppid);
      if (criadoDoPai === undefined || processo.criado < criadoDoPai || pais.has(processo.pid)) continue;
      pais.set(processo.pid, processo.criado);
      achados.push(processo);
      cresceu = true;
    }
  }
  return achados;
}

/** O processo ainda existe com esse PID? Barato (sem PowerShell); não distingue PID reaproveitado. */
export function pidVivo(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (erro) {
    return (erro as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Dos processos dados, os que existem de fato: mesmo PID e mesma data de criação. */
export function aindaExistem(alvos: ProcessoConferido[], foto: InfoProcesso[] = fotografar()): ProcessoConferido[] {
  return alvos.filter((alvo) => foto.some((p) => p.pid === alvo.pid && p.criado === alvo.criado));
}

/** Mata só os processos que ainda são os mesmos (PID e data de criação). Devolve quantos matou. */
export function matarConferidos(alvos: ProcessoConferido[]): number {
  let mortos = 0;
  for (const alvo of aindaExistem(alvos)) {
    try {
      process.kill(alvo.pid);
      mortos++;
    } catch {
      // Já saiu entre a conferência e o kill.
    }
  }
  return mortos;
}

/** Processos cuja linha de comando contém um dos marcadores (para achar sobras do arnês). */
export function comLinhaDeComando(marcadores: string[], foto: InfoProcesso[] = fotografar()): InfoProcesso[] {
  const minusculos = marcadores.map((m) => m.toLowerCase());
  return foto.filter((p) => p.pid !== process.pid && minusculos.some((m) => p.linha.toLowerCase().includes(m)));
}

export function dormir(ms: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

/** Espera os processos sumirem (conferindo PID e data de criação); no prazo, mata os que restarem. Devolve os que sobraram vivos. */
export async function esperarSumirOuMatar(alvos: ProcessoConferido[], prazoMs: number): Promise<ProcessoConferido[]> {
  const limite = Date.now() + prazoMs;
  let restantes = aindaExistem(alvos);
  while (restantes.length > 0 && Date.now() < limite) {
    await dormir(1000);
    restantes = aindaExistem(restantes);
  }
  matarConferidos(restantes);
  return restantes;
}
