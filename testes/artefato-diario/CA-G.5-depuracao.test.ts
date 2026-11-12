import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { abrirCopia, arvoreDeProcessos, NOME_CONFIGURACAO_DE_TESTE, tituloDaJanela } from '../../scripts/apoio/abrir-copia.mjs';
import { artefatoEmpacotado } from '../apoio/artefato-empacotado';
import { algumaEscutaNaPorta, portasEmEscuta } from '../apoio/portas';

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
  // A primeira abertura de um executável em pasta nova passa pela avaliação do Smart App Control (20 a 50 s nesta máquina).
  // O limite de 5 s vale para a recusa em si, então a avaliação é absorvida antes, com uma abertura normal.
  beforeAll(async () => {
    for (const artefato of ['diario', 'teste'] as const) {
      const alvo = artefatoEmpacotado(artefato);
      const copia = await abrirCopia({ executavel: alvo.executavel, argumentos: alvo.argumentos, pastaDados: pastaDeDados() });
      await copia.fechar();
    }
  }, 240_000);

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
      expect(algumaEscutaNaPorta(porta)).toBe(true);
    } finally {
      await copia.fechar();
    }
  });

  it.each(['--remote-debugging-port', '--inspect'])(
    'com %s=<porta livre> o processo termina em até 5 s com código diferente de zero, sem janela e sem porta em escuta',
    async (opcao) => {
      const diario = artefatoEmpacotado('diario');
      const dados = pastaDeDados();
      // Mesmo com a recusa funcionando, a pasta de dados vai para o temporário (nunca para a real).
      const configuracao = join(dirname(diario.executavel), NOME_CONFIGURACAO_DE_TESTE);
      writeFileSync(configuracao, JSON.stringify({ pastaDados: dados }));
      const porta = await portaLivre();
      const env = { ...process.env };
      delete env.ELECTRON_RUN_AS_NODE;
      const inicio = Date.now();
      const filho = spawn(diario.executavel, [...diario.argumentos, `${opcao}=${porta}`], { env, stdio: 'ignore' });
      const saida = new Promise<{ codigo: number | null; apos: number }>((resolver) => {
        filho.on('exit', (codigo) => resolver({ codigo, apos: Date.now() - inicio }));
      });
      let titulo: string | undefined;
      let resultado: { codigo: number | null; apos: number } | undefined;
      try {
        // Espera sem bloquear o laço de eventos (o tempo da saída é o do evento, não o de uma consulta lenta).
        let terminou = false;
        void saida.then(() => {
          terminou = true;
        });
        while (!terminou && Date.now() - inicio < 15_000) {
          await new Promise((ok) => setTimeout(ok, 100));
          titulo ??= tituloDaJanela(filho.pid as number) === 'Mimic' ? 'Mimic' : undefined;
        }
        resultado = terminou ? await saida : undefined;
      } finally {
        if (!resultado) spawnSync('taskkill', ['/PID', String(filho.pid), '/T', '/F']);
        rmSync(configuracao, { force: true });
      }
      expect(resultado, 'o processo precisa ter terminado sozinho').toBeDefined();
      expect(resultado?.apos).toBeLessThanOrEqual(5_000);
      expect(resultado?.codigo).not.toBe(0);
      expect(titulo).toBeUndefined();
      // Depois da saída: nenhuma porta em escuta, nem a pedida nem outra da árvore.
      expect(algumaEscutaNaPorta(porta)).toBe(false);
      expect(portasEmEscuta([filho.pid as number])).toEqual([]);
      expect(existsSync(join(dados, 'logs'))).toBe(false);
    },
  );
});
