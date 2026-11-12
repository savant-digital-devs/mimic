// Processo principal mínimo para testes que precisam do Electron de verdade (utilityProcess, MessageChannelMain,
// node-pty dentro do Electron). Aberto pelo electron.exe por testes/apoio/electron-arnes.ts. Não cria janela.
// Carrega o módulo sob teste (MIMIC_MODULO_TESTE) e atende, pelo canal do Vitest (MIMIC_CANAL_TESTE), o pedido
// "chamar a função exportada X com estes argumentos". Só existe no artefato de teste: nunca entra nos builds.
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { app } from 'electron';

const pastaDados = process.env.MIMIC_PASTA_DADOS;
const canal = process.env.MIMIC_CANAL_TESTE;
const modulo = process.env.MIMIC_MODULO_TESTE;
if (!pastaDados || !canal || !modulo) {
  console.error('principal-de-teste: faltam MIMIC_PASTA_DADOS, MIMIC_CANAL_TESTE ou MIMIC_MODULO_TESTE.');
  app.exit(2);
} else {
  // Nada do teste toca %APPDATA%\Mimic nem %APPDATA%\Mimic-dev.
  app.setPath('userData', pastaDados);
  app.setPath('sessionData', join(pastaDados, 'sessao'));
  app.setPath('crashDumps', join(pastaDados, 'quedas'));

  void app.whenReady().then(() => {
    const exportadas = createRequire(__filename)(modulo) as Record<string, unknown>;
    const socket = connect(canal);
    socket.setEncoding('utf8');
    const responder = (resposta: Record<string, unknown>) => socket.write(`${JSON.stringify(resposta)}\n`);

    createInterface({ input: socket }).on('line', (linha) => {
      const { id, nome, args } = JSON.parse(linha) as { id: number; nome: string; args: unknown[] };
      void (async () => {
        try {
          const funcao = exportadas[nome];
          if (typeof funcao !== 'function') throw new Error(`o módulo sob teste não exporta a função "${nome}"`);
          const valor: unknown = await (funcao as (...argumentos: unknown[]) => unknown)(...args);
          responder({ id, ok: true, valor: valor === undefined ? null : valor });
        } catch (erro) {
          responder({ id, ok: false, erro: erro instanceof Error ? erro.message : String(erro) });
        }
      })();
    });
    // O Vitest foi embora (ou fechou o canal): o Electron não fica órfão.
    socket.on('close', () => app.exit(0));
    socket.on('error', () => app.exit(3));
    responder({ pronto: true, pid: process.pid });
  });
}
