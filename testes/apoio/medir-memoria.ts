// Mede a memória privada da árvore de processos de uma raiz (o Mimic), uma amostra por segundo, com um PowerShell
// de longa duração (amostrador-memoria.ps1). Serve às provas de carga: o teto de memória é o pico medido × 1,5.
import { spawn, type ChildProcess } from 'node:child_process';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';

interface Amostra {
  t: number;
  total: number;
  itens: { p: number; n: string; b: number }[];
}

export interface ResumoDeMemoria {
  amostras: number;
  /** Maior soma de memória privada da árvore inteira numa amostra, em bytes. */
  picoTotal: number;
  /** Por nome de processo: maior soma entre os processos desse nome numa amostra, e maior processo individual. */
  picoPorProcesso: Record<string, { soma: number; individual: number; maxProcessos: number }>;
}

export interface Medicao {
  /** Para a medição e devolve o resumo. */
  parar(): ResumoDeMemoria;
}

export function iniciarMedicaoDeMemoria(pidRaiz: number): Medicao {
  const amostras: Amostra[] = [];
  const filho: ChildProcess = spawn('pwsh', ['-NoLogo', '-NoProfile', '-File', resolve('testes', 'apoio', 'amostrador-memoria.ps1'), '-Raiz', String(pidRaiz)], {
    stdio: ['ignore', 'pipe', 'ignore'],
    windowsHide: true,
  });
  const leitor = createInterface({ input: filho.stdout! });
  leitor.on('line', (linha) => {
    try {
      amostras.push(JSON.parse(linha) as Amostra);
    } catch {
      // Linha que não é JSON: ignorada.
    }
  });
  filho.on('error', () => undefined);

  return {
    parar() {
      filho.kill();
      leitor.close();
      const picoPorProcesso: ResumoDeMemoria['picoPorProcesso'] = {};
      let picoTotal = 0;
      for (const amostra of amostras) {
        picoTotal = Math.max(picoTotal, amostra.total);
        const somas = new Map<string, { soma: number; individual: number; quantos: number }>();
        for (const { n, b } of amostra.itens) {
          const atual = somas.get(n) ?? { soma: 0, individual: 0, quantos: 0 };
          somas.set(n, { soma: atual.soma + b, individual: Math.max(atual.individual, b), quantos: atual.quantos + 1 });
        }
        for (const [nome, { soma, individual, quantos }] of somas) {
          const anterior = picoPorProcesso[nome] ?? { soma: 0, individual: 0, maxProcessos: 0 };
          picoPorProcesso[nome] = { soma: Math.max(anterior.soma, soma), individual: Math.max(anterior.individual, individual), maxProcessos: Math.max(anterior.maxProcessos, quantos) };
        }
      }
      return { amostras: amostras.length, picoTotal, picoPorProcesso };
    },
  };
}
