/** Um processo da fotografia da tabela de processos do Windows. `criado` é a data de criação em milissegundos. */
export interface Processo {
  pid: number;
  ppid: number;
  criado: number;
}

/**
 * Um processo registrado no vigia. `criado` é a data de criação lida na primeira fotografia depois do registro;
 * continua indefinida se o processo já tinha morrido nessa hora. `desde` é um limite inferior da criação (ms): o
 * instante, antes do registro, a partir do qual o processo pode ter nascido. `filhosAte`, quando se sabe que a raiz já
 * estava morta num instante (reenvio de uma queda a um vigia religado), é o limite superior da criação dos filhos: um
 * processo que aponta para o PID dela e nasceu depois é filho de um dono posterior do PID.
 */
export interface Raiz {
  pid: number;
  criado: number | undefined;
  desde: number;
  filhosAte?: number;
}

/**
 * Escolhe de onde partir o `taskkill /T /F`. O PID sozinho não basta (o Windows reaproveita PIDs): nunca se mata por
 * PID sem data de criação conferida.
 * - raiz com data e viva (mesmo PID e mesma data): a própria raiz, e o /T leva a árvore;
 * - raiz com data e morta: os filhos órfãos, isto é, quem aponta para o PID dela como pai, foi criado depois dela e,
 *   se o PID já foi reaproveitado por outro processo, foi criado antes desse novo dono;
 * - raiz sem data (morreu antes de a data chegar): só se nenhum processo vivo ocupa o PID; então valem os filhos
 *   órfãos criados depois de `desde`. Se o PID está ocupado por alguém sem data conferida, não se mata nada.
 * Nos dois casos de raiz morta, com `filhosAte`, filho criado depois dele fica de fora.
 */
export function topoDasArvores(foto: Processo[], raizes: Raiz[]): number[] {
  const porPid = new Map(foto.map((processo) => [processo.pid, processo]));
  const topo = new Set<number>();
  for (const raiz of raizes) {
    const atual = porPid.get(raiz.pid);
    const ate = raiz.filhosAte ?? Number.POSITIVE_INFINITY;
    if (raiz.criado === undefined) {
      if (atual) continue;
      for (const processo of foto) if (processo.ppid === raiz.pid && processo.criado >= raiz.desde && processo.criado <= ate) topo.add(processo.pid);
      continue;
    }
    if (atual && atual.criado === raiz.criado) {
      topo.add(raiz.pid);
      continue;
    }
    for (const processo of foto) {
      if (processo.ppid !== raiz.pid || processo.criado < raiz.criado || processo.criado > ate) continue;
      if (atual && processo.criado >= atual.criado) continue;
      topo.add(processo.pid);
    }
  }
  return [...topo];
}

/**
 * A data de criação do processo achado na fotografia só vale como a do registrado se nasceu entre `desde` e `ate` (o instante
 * do registro): um PID reaproveitado depois do registro tem data posterior a `ate` e não é o nosso processo.
 */
export function identificar(achado: Processo | undefined, desde: number, ate: number): number | undefined {
  return achado && achado.criado >= desde && achado.criado <= ate ? achado.criado : undefined;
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
