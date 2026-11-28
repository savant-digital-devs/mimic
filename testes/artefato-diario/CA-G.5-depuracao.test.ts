import { spawn, spawnSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { abrirCopia, arvoreDeProcessos, NOME_CONFIGURACAO_DE_TESTE, tituloDaJanela } from '../../scripts/apoio/abrir-copia.mjs';
import { artefatoEmpacotado } from '../apoio/artefato-empacotado';
import { algumaEscutaNaPorta, portasEmEscuta } from '../apoio/portas';
import { pastaTemporaria } from '../apoio/temporaria';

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
  const pasta = pastaTemporaria('mimic-depuracao-');
  pastas.push(pasta);
  return pasta;
}

describe('CA-G.5: a cópia de uso diário não abre porta de depuração', () => {
  // O aquecimento do Smart App Control (primeira abertura de cada executável, 20 a 50 s) é feito uma vez por
  // testes/apoio/aquecimento-sac.ts (globalSetup do projeto), então o limite de 5 s abaixo vale só para a recusa.

  it('controle positivo: a cópia de uso diário abre normalmente sem a opção de depuração', async () => {
    const diario = artefatoEmpacotado('diario');
    const copia = await abrirCopia({ executavel: diario.executavel, argumentos: diario.argumentos, pastaDados: pastaDeDados() });
    try {
      expect(copia.abriu).toBe(true);
      expect(copia.titulo).toBe('Mimic Labs');
    } finally {
      await copia.fechar();
    }
  });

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

  // Formas que o Electron 45 honra e que uma comparação exata deixaria passar (maiúsculas, traço simples, barra, --inspect-brk).
  // Limite conhecido: o Chromium pode abrir --remote-debugging-port antes de qualquer JavaScript do principal; a recusa
  // do código encerra o processo logo depois, e é isso que se mede (saída própria, código 3, nenhum código do aplicativo rodou).
  it.each([
    '--remote-debugging-port',
    '--REMOTE-DEBUGGING-PORT',
    '-remote-debugging-port',
    '/remote-debugging-port',
    '--inspect',
    '--INSPECT',
    '-inspect',
  ])(
    'com %s=<porta livre> o processo sai sozinho em até 5 s com código 3, sem criar janela nem rodar o aplicativo',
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
      // Argumentos em vetor, sem shell: o texto chega ao processo exatamente como escrito.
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
          titulo ??= tituloDaJanela(filho.pid as number) === 'Mimic Labs' ? 'Mimic Labs' : undefined;
        }
        resultado = terminou ? await saida : undefined;
      } finally {
        if (!resultado) spawnSync('taskkill', ['/PID', String(filho.pid), '/T', '/F']);
        rmSync(configuracao, { force: true });
      }
      expect(resultado, 'o processo precisa ter terminado sozinho em até 15 s').toBeDefined();
      expect(resultado?.apos).toBeLessThanOrEqual(5_000);
      expect(resultado?.codigo).toBe(3);
      // Nenhuma janela "Mimic" apareceu durante a vida do processo e o aplicativo não chegou a rodar: sem pasta de logs
      // (o teste de fumaça dos nativos, primeiro passo do aplicativo, grava `nativos.carregados` nela).
      expect(titulo).toBeUndefined();
      expect(existsSync(join(dados, 'logs'))).toBe(false);
    },
  );

  // Limitação conhecida (sem as travas do executável, D-098): com --inspect-brk o Node pausa na primeira linha do
  // principal, ANTES de qualquer código do aplicativo, então a recusa em código não chega a rodar e o processo espera
  // um depurador em vez de sair com 3. Medido: o aplicativo não executa (sem janela, sem log) enquanto espera. Só o
  // fuse EnableNodeCliInspectArguments fecharia isso, e a variante C mantém os bytes do executável. Este teste fixa o
  // que é verdade hoje; se a pausa deixar de existir (e o processo sair com 3), ele falha e o caso volta para a lista acima.
  it('limitação conhecida: com --inspect-brk o processo pausa antes do aplicativo; nada do aplicativo roda (sem janela, sem log)', async () => {
    const diario = artefatoEmpacotado('diario');
    const dados = pastaDeDados();
    const configuracao = join(dirname(diario.executavel), NOME_CONFIGURACAO_DE_TESTE);
    writeFileSync(configuracao, JSON.stringify({ pastaDados: dados }));
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const filho = spawn(diario.executavel, [...diario.argumentos, `--inspect-brk=${await portaLivre()}`], { env, stdio: 'ignore' });
    let saiu = false;
    filho.on('exit', () => {
      saiu = true;
    });
    let titulo: string | undefined;
    try {
      const inicio = Date.now();
      while (!saiu && Date.now() - inicio < 6_000) {
        await new Promise((ok) => setTimeout(ok, 200));
        titulo ??= tituloDaJanela(filho.pid as number) === 'Mimic Labs' ? 'Mimic Labs' : undefined;
      }
      expect(saiu, 'o processo ficou pausado esperando o depurador').toBe(false);
      expect(titulo).toBeUndefined();
      expect(existsSync(join(dados, 'logs'))).toBe(false);
    } finally {
      spawnSync('taskkill', ['/PID', String(filho.pid), '/T', '/F']);
      rmSync(configuracao, { force: true });
    }
  });
});
