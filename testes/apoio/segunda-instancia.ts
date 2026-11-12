import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import type { MimicAberto } from './abrir-mimic';
import { algumaEscutaNaPorta } from './portas';

export interface SegundaInstancia {
  pid: number;
  /** Resolve com o código de saída quando o processo termina. */
  saiu: Promise<number | null>;
}

/** Uma porta TCP livre de agora (fecha o servidor que a reservou antes de devolver). */
export async function portaLivre(): Promise<number> {
  return new Promise((resolver, rejeitar) => {
    const servidor = createServer();
    servidor.once('error', rejeitar);
    servidor.listen(0, '127.0.0.1', () => {
      const { port } = servidor.address() as { port: number };
      servidor.close(() => resolver(port));
    });
  });
}

/**
 * Inicia outro processo do mesmo artefato de teste sobre a mesma pasta de dados do `mimic` aberto, com os argumentos dados.
 * Reproduz o usuário abrindo o Mimic uma segunda vez.
 */
export async function iniciarSegundaInstancia(mimic: MimicAberto, argumentos: string[]): Promise<SegundaInstancia> {
  const executavel = await mimic.app.evaluate(() => process.execPath);
  const principal = resolve('saida', 'build-teste', 'principal', 'index.cjs');
  const env: NodeJS.ProcessEnv = {};
  for (const [chave, valor] of Object.entries(process.env)) if (valor !== undefined && chave !== 'ELECTRON_RUN_AS_NODE') env[chave] = valor;
  env.MIMIC_PASTA_DADOS = mimic.pastaDados;
  const filho = spawn(executavel, [principal, `--user-data-dir=${mimic.pastaDados}`, ...argumentos], { env, stdio: 'ignore', windowsHide: true });
  if (filho.pid === undefined) throw new Error('não foi possível iniciar a segunda instância');
  const saiu = new Promise<number | null>((resolver) => filho.once('exit', (codigo) => resolver(codigo)));
  return { pid: filho.pid, saiu };
}

/** Linhas do log do Mimic (`<dados>\logs\mimic.log`) cujo `codigo` é `evento`. */
export function eventosDoLog(pastaDados: string, evento: string): Record<string, unknown>[] {
  const arquivo = join(pastaDados, 'logs', 'mimic.log');
  if (!existsSync(arquivo)) return [];
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => JSON.parse(linha) as Record<string, unknown>)
    .filter((linha) => linha.codigo === evento);
}

/** Amostra a porta enquanto a segunda instância vive. Verdadeiro se em algum momento houve escuta nela. */
export async function portaApareceuAteSair(segunda: SegundaInstancia, porta: number): Promise<boolean> {
  let terminou = false;
  void segunda.saiu.then(() => (terminou = true));
  let apareceu = false;
  while (!terminou) {
    apareceu ||= algumaEscutaNaPorta(porta);
    // Cede o laço de eventos para o fim do processo ser notado.
    await new Promise((resolver) => setTimeout(resolver, 20));
  }
  return apareceu;
}
