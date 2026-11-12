import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { abrirCopia, arvoreDeProcessos } from '../../scripts/apoio/abrir-copia.mjs';
import { artefatoEmpacotado } from '../apoio/artefato-empacotado';
import { portasEmEscuta } from '../apoio/portas';

async function portaLivre(): Promise<number> {
  return new Promise((resolver, rejeitar) => {
    const servidor = createServer();
    servidor.once('error', rejeitar);
    servidor.listen(0, '127.0.0.1', () => {
      const { port } = servidor.address() as { port: number };
      servidor.close(() => resolver(port));
    });
  });
}

const pastas: string[] = [];
afterEach(() => {
  while (pastas.length > 0) rmSync(pastas.pop() as string, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});
function pastaDeDados(): string {
  const pasta = mkdtempSync(join(tmpdir(), 'mimic-depuracao-'));
  pastas.push(pasta);
  return pasta;
}

describe('CA-G.5: a cópia de uso diário não abre porta de depuração', () => {
  it('controle positivo: a medição enxerga uma porta aberta de propósito', async () => {
    const porta = await portaLivre();
    const dono = spawn(process.execPath, ['-e', `require('node:net').createServer().listen(${porta}, '127.0.0.1'); setTimeout(() => {}, 60000)`], { stdio: 'ignore' });
    try {
      const inicio = Date.now();
      let achadas: number[] = [];
      while (Date.now() - inicio < 15_000 && !achadas.includes(porta)) {
        achadas = portasEmEscuta(arvoreDeProcessos(dono.pid as number));
      }
      expect(achadas).toContain(porta);
    } finally {
      dono.kill();
    }
  });

  it('controle positivo no próprio Mimic: o artefato de teste (sem a trava) abre a porta pedida', async () => {
    const teste = artefatoEmpacotado('teste');
    const porta = await portaLivre();
    const copia = await abrirCopia({
      executavel: teste.executavel,
      argumentos: [...teste.argumentos, `--remote-debugging-port=${porta}`],
      pastaDados: pastaDeDados(),
    });
    try {
      expect(copia.abriu).toBe(true);
      expect(portasEmEscuta(arvoreDeProcessos(copia.pid as number))).toContain(porta);
    } finally {
      await copia.fechar();
    }
  });

  it.each([
    ['--remote-debugging-port'],
    ['--inspect'],
  ])('com %s=<porta livre> nenhuma porta fica em escuta na árvore do processo', async (opcao) => {
    const diario = artefatoEmpacotado('diario');
    const porta = await portaLivre();
    const copia = await abrirCopia({
      executavel: diario.executavel,
      argumentos: [...diario.argumentos, `${opcao}=${porta}`],
      pastaDados: pastaDeDados(),
    });
    try {
      expect(copia.abriu, 'a cópia de uso diário precisa abrir para a medição valer').toBe(true);
      const arvore = arvoreDeProcessos(copia.pid as number);
      expect(arvore.length).toBeGreaterThan(1);
      expect(portasEmEscuta(arvore)).toEqual([]);
    } finally {
      await copia.fechar();
    }
  });
});
