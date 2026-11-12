/** Um processo da fotografia da tabela de processos do Windows. `criado` é a data de criação em milissegundos. */
export interface Processo {
  pid: number;
  ppid: number;
  criado: number;
}

/** Um processo registrado no vigia. Sem `criado` ainda não houve fotografia que o confirmasse. */
export interface Raiz {
  pid: number;
  criado: number | undefined;
}

/**
 * Escolhe de onde partir o `taskkill /T /F`. O PID sozinho não basta (o Windows reaproveita PIDs), então cada
 * raiz só vale com a data de criação registrada:
 * - raiz viva (mesmo PID e mesma data): a própria raiz, e o /T leva a árvore;
 * - raiz morta: os filhos órfãos, isto é, quem aponta para o PID dela como pai, foi criado depois dela e,
 *   se o PID já foi reaproveitado por outro processo, foi criado antes desse novo dono.
 * Raiz morta sem data conhecida não tem como ser distinguida de um PID reaproveitado e fica de fora.
 */
export function topoDasArvores(foto: Processo[], raizes: Raiz[]): number[] {
  const porPid = new Map(foto.map((processo) => [processo.pid, processo]));
  const topo = new Set<number>();
  for (const raiz of raizes) {
    const atual = porPid.get(raiz.pid);
    if (atual && (raiz.criado === undefined || atual.criado === raiz.criado)) {
      topo.add(raiz.pid);
      continue;
    }
    if (raiz.criado === undefined) continue;
    for (const processo of foto) {
      if (processo.ppid !== raiz.pid || processo.criado < raiz.criado) continue;
      if (atual && processo.criado >= atual.criado) continue;
      topo.add(processo.pid);
    }
  }
  return [...topo];
}

/** Lê a saída "pid ppid criado" (uma linha por processo) da fotografia. Linhas fora do formato são ignoradas. */
export function lerFotografia(saida: string): Processo[] {
  const processos: Processo[] = [];
  for (const linha of saida.split(/\r?\n/)) {
    const partes = linha.trim().split(' ');
    if (partes.length !== 3) continue;
    const [pid, ppid, criado] = partes.map(Number) as [number, number, number];
    if (Number.isInteger(pid) && Number.isInteger(ppid) && Number.isFinite(criado)) processos.push({ pid, ppid, criado });
  }
  return processos;
}
