// Memória da árvore de processos de cada servidor de linguagem (R-15.5): a soma da memória privada do processo do servidor e
// de todos os descendentes dele, lida da tabela de processos do Windows. Uma fotografia serve para todos os servidores.
// O `powershell.exe` do Windows roda por caminho absoluto, sem shell e sem perfil, como a fotografia do vigia (D-100).
import { execFile } from 'node:child_process';
import { join } from 'node:path';

interface Linha {
  pid: number;
  pai: number;
  bytes: number;
}

/** Lê a saída "pid pai bytes" (uma linha por processo); linha fora do formato é ignorada. */
export function lerTabelaDeProcessos(saida: string): Linha[] {
  const linhas: Linha[] = [];
  for (const linha of saida.split(/\r?\n/)) {
    const partes = linha.trim().split(' ');
    if (partes.length !== 3) continue;
    const [pid, pai, bytes] = partes.map(Number) as [number, number, number];
    if (Number.isInteger(pid) && Number.isInteger(pai) && Number.isFinite(bytes)) linhas.push({ pid, pai, bytes });
  }
  return linhas;
}

/** A soma da memória de cada raiz com os descendentes dela. Raiz que não está na tabela fica de fora do resultado. */
export function somarArvores(tabela: readonly Linha[], raizes: readonly number[]): Map<number, number> {
  const filhos = new Map<number, Linha[]>();
  for (const linha of tabela) filhos.set(linha.pai, [...(filhos.get(linha.pai) ?? []), linha]);
  const porPid = new Map(tabela.map((linha) => [linha.pid, linha]));
  const somas = new Map<number, number>();
  for (const raiz of raizes) {
    const inicio = porPid.get(raiz);
    if (!inicio) continue;
    let soma = 0;
    const vistos = new Set<number>();
    const fila = [inicio];
    while (fila.length > 0) {
      const atual = fila.pop()!;
      // PID reaproveitado pode fechar um ciclo na tabela: cada processo conta uma vez.
      if (vistos.has(atual.pid)) continue;
      vistos.add(atual.pid);
      soma += atual.bytes;
      fila.push(...(filhos.get(atual.pid) ?? []));
    }
    somas.set(raiz, soma);
  }
  return somas;
}

export type MedidorDeMemoria = (raizes: readonly number[]) => Promise<Map<number, number>>;

const COMANDO = "Get-CimInstance -ClassName Win32_Process | ForEach-Object { '{0} {1} {2}' -f $_.ProcessId, $_.ParentProcessId, $_.PrivatePageCount }";
const PRAZO_MS = 15_000;

/** O medidor de verdade. Falha em rodar ou em ler devolve o mapa vazio: sem medida, nenhum servidor é reiniciado. */
export const medirMemoriaDasArvores: MedidorDeMemoria = (raizes) =>
  new Promise((resolver) => {
    const powershell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    execFile(
      powershell,
      ['-NoProfile', '-NonInteractive', '-NoLogo', '-Command', COMANDO],
      { shell: false, windowsHide: true, timeout: PRAZO_MS, maxBuffer: 8 * 1_048_576, encoding: 'utf8' },
      (erro, saida) => resolver(erro ? new Map() : somarArvores(lerTabelaDeProcessos(saida), raizes)),
    );
  });
