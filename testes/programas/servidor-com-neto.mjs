// Servidor de teste da árvore de processos. Uso: node servidor-com-neto.mjs <arquivo-de-informacoes> <porta>
// Abre a porta, cria um neto e um neto desanexado (ambos dormem) e grava um JSON com o PID próprio, o do neto, o do
// desanexado e a porta. Quem espera o arquivo sabe que tudo está de pé. Fica vivo até alguém encerrar a árvore.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [arquivo, portaTexto] = process.argv.slice(2);
const porta = Number(portaTexto);
const dorme = join(dirname(fileURLToPath(import.meta.url)), 'dorme.mjs');

const neto = spawn(process.execPath, [dorme], { stdio: 'ignore', windowsHide: true });
// Desanexado: sem ligação de console nem de processo com o servidor (é o limite declarado de R-05.10 e D-046).
const desanexado = spawn(process.execPath, [dorme], { stdio: 'ignore', windowsHide: true, detached: true });
desanexado.unref();

const servidor = createServer();
servidor.listen(porta, '127.0.0.1', () => {
  writeFileSync(arquivo, JSON.stringify({ pid: process.pid, neto: neto.pid, desanexado: desanexado.pid, porta }));
});
