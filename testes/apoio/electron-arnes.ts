import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { createServer, type Socket } from 'node:net';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { build } from 'vite';
import { comLinhaDeComando, dormir, fotografar, matarConferidos } from './processos';
import { pastaTemporaria } from './temporaria';

/** O que o teste enxerga do Electron aberto pelo arnês. */
export interface Ponte {
  /** Chama a função exportada `nome` do módulo sob teste, dentro do processo principal do Electron. */
  chamar(nome: string, ...args: unknown[]): Promise<unknown>;
  pidPrincipal: number;
  /** Encerra o processo principal à força (TerminateProcess), sem passar por before-quit nem por nada do aplicativo. */
  matarPrincipal(): Promise<void>;
}

const ELECTRON = resolve('node_modules', 'electron', 'dist', 'electron.exe');
const RAIZ_DOS_PACOTES = resolve('saida', 'arnes', `${process.pid}`);
const PRAZO_DE_ABERTURA_MS = 120_000;
const PRAZO_DE_FECHAMENTO_MS = 20_000;

const pacotes = new Map<string, Promise<Pacote>>();
let proximo = 0;
process.once('exit', () => rmSync(RAIZ_DOS_PACOTES, { recursive: true, force: true }));

export interface Pacote {
  pasta: string;
  principalDeTeste: string;
  modulo: string;
  terminais: string;
  vigia: string;
  sonda: string;
}

/**
 * Empacota (Vite, CommonJS) o principal de teste, o módulo sob teste, o processo de terminais, o vigia e a sonda de pastas a partir do
 * código-fonte, numa pasta dentro do repositório (para os pacotes externos, como node-pty, serem achados).
 * Um pacote por módulo, guardado enquanto o processo do Vitest viver.
 */
export function empacotar(modulo: string): Promise<Pacote> {
  const absoluto = resolve(modulo);
  let pacote = pacotes.get(absoluto);
  if (!pacote) {
    const pasta = join(RAIZ_DOS_PACOTES, String(proximo++));
    pacote = build({
      configFile: false,
      logLevel: 'silent',
      define: { __MIMIC_TESTE__: 'true', __MIMIC_DEV__: 'false' },
      build: {
        ssr: true,
        target: 'node24',
        outDir: pasta,
        emptyOutDir: true,
        minify: false,
        rollupOptions: {
          input: {
            'principal-de-teste': resolve('testes', 'apoio', 'principal-de-teste.ts'),
            modulo: absoluto,
            terminais: resolve('src', 'terminais', 'index.ts'),
            vigia: resolve('src', 'vigia', 'index.ts'),
            sonda: resolve('src', 'sonda', 'index.ts'),
          },
          output: { format: 'cjs', entryFileNames: '[name].cjs' },
        },
      },
    }).then(() => ({
      pasta,
      principalDeTeste: join(pasta, 'principal-de-teste.cjs'),
      modulo: join(pasta, 'modulo.cjs'),
      terminais: join(pasta, 'terminais.cjs'),
      vigia: join(pasta, 'vigia.cjs'),
      sonda: join(pasta, 'sonda.cjs'),
    }));
    pacotes.set(absoluto, pacote);
  }
  return pacote;
}

/**
 * Abre o Electron de verdade (electron.exe de node_modules) com o principal de teste, carrega `modulo` e entrega a
 * `fn` a ponte para chamar as funções exportadas dele. Pasta de dados temporária; ao fim, fecha o Electron e mata
 * (conferindo PID e data de criação) o que o teste tenha deixado para trás.
 *
 * `opcoes.marcadores`: pedaços de linha de comando que só os processos deste teste têm (a pasta de programas copiada para a
 * área temporária dele, por exemplo); o que sobrar com eles é recolhido ao fim. Nunca um marcador compartilhado entre testes.
 *
 * O módulo sob teste lê MIMIC_TERMINAIS_CJS, MIMIC_VIGIA_CJS e MIMIC_SONDA_CJS para saber onde estão o processo de terminais,
 * o vigia e a sonda de pastas.
 */
export async function comElectron<T>(modulo: string, fn: (ponte: Ponte) => Promise<T>, opcoes: { marcadores?: string[] } = {}): Promise<T> {
  const pacote = await empacotar(modulo);
  const pastaDados = pastaTemporaria(`mimic-teste-${process.env.MIMIC_EXECUCAO_TESTE ?? `avulsa-${process.pid}`}-`);
  mkdirSync(pastaDados, { recursive: true });
  const nomeDoCanal = `\\\\.\\pipe\\mimic-teste-${randomUUID()}`;

  const servidor = createServer();
  const conectado = new Promise<Socket>((resolver, rejeitar) => {
    const limite = setTimeout(() => rejeitar(new Error('o Electron não conectou ao arnês a tempo')), PRAZO_DE_ABERTURA_MS);
    servidor.once('connection', (socket) => {
      // Erro de escrita num canal que o Electron já fechou (EPIPE) não pode virar exceção não tratada.
      socket.on('error', () => undefined);
      clearTimeout(limite);
      resolver(socket);
    });
  });
  await new Promise<void>((resolver) => servidor.listen(nomeDoCanal, resolver));

  const env: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(process.env)) {
    if (valor !== undefined && chave !== 'ELECTRON_RUN_AS_NODE') env[chave] = valor;
  }
  Object.assign(env, {
    MIMIC_PASTA_DADOS: pastaDados,
    MIMIC_CANAL_TESTE: nomeDoCanal,
    MIMIC_MODULO_TESTE: pacote.modulo,
    MIMIC_TERMINAIS_CJS: pacote.terminais,
    MIMIC_VIGIA_CJS: pacote.vigia,
    MIMIC_SONDA_CJS: pacote.sonda,
  });
  const filho = spawn(ELECTRON, [pacote.principalDeTeste, `--user-data-dir=${pastaDados}`], { env, stdio: 'ignore', windowsHide: true });
  const saiu = new Promise<void>((resolver) => filho.once('exit', () => resolver()));
  let falhaDeAbertura: Error | undefined;
  filho.once('error', (erro) => (falhaDeAbertura = erro));

  const pendentes = new Map<number, { resolver: (valor: unknown) => void; rejeitar: (erro: Error) => void }>();
  let proximoPedido = 0;
  let socket: Socket | undefined;
  const fecharPendentes = (motivo: string) => {
    for (const { rejeitar } of pendentes.values()) rejeitar(new Error(motivo));
    pendentes.clear();
  };

  try {
    socket = await Promise.race([conectado, saiu.then(() => Promise.reject(falhaDeAbertura ?? new Error('o Electron saiu antes de conectar')))]);
    socket.setEncoding('utf8');
    socket.on('error', () => undefined);
    socket.on('close', () => fecharPendentes('o canal com o Electron fechou'));
    const aberto = socket;
    const primeira = new Promise<number>((resolver) => {
      const leitor = createInterface({ input: aberto });
      // O readline repassa o erro do canal (EPIPE, quando o Electron fecha); sem ouvinte viraria exceção não tratada.
      leitor.on('error', () => undefined);
      leitor.on('line', (linha) => {
        const mensagem = JSON.parse(linha) as { pronto?: boolean; pid?: number; id?: number; ok?: boolean; valor?: unknown; erro?: string };
        if (mensagem.pronto) {
          resolver(mensagem.pid ?? 0);
        } else if (mensagem.id !== undefined) {
          const pedido = pendentes.get(mensagem.id);
          pendentes.delete(mensagem.id);
          if (mensagem.ok) pedido?.resolver(mensagem.valor);
          else pedido?.rejeitar(new Error(mensagem.erro ?? 'erro sem mensagem'));
        }
      });
    });
    const pidPrincipal = await primeira;

    const ponte: Ponte = {
      pidPrincipal,
      chamar(nome, ...args) {
        return new Promise((resolver, rejeitar) => {
          const id = proximoPedido++;
          pendentes.set(id, { resolver, rejeitar });
          aberto.write(`${JSON.stringify({ id, nome, args })}\n`, (erro) => {
            if (erro) {
              pendentes.delete(id);
              rejeitar(erro);
            }
          });
        });
      },
      async matarPrincipal() {
        filho.kill();
        await saiu;
      },
    };
    return await fn(ponte);
  } finally {
    // Limpeza opcional do módulo sob teste; se ele não exporta `limpar`, tudo bem.
    if (socket && filho.exitCode === null && !socket.destroyed) {
      const aberto = socket;
      await new Promise<void>((resolver) => {
        const id = -1;
        const limite = setTimeout(resolver, 15_000);
        pendentes.set(id, { resolver: () => (clearTimeout(limite), resolver()), rejeitar: () => (clearTimeout(limite), resolver()) });
        aberto.write(`${JSON.stringify({ id, nome: 'limpar', args: [] })}\n`, (erro) => erro && resolver());
      });
      aberto.end();
    }
    const prazo = new Promise<'prazo'>((resolver) => setTimeout(() => resolver('prazo'), PRAZO_DE_FECHAMENTO_MS));
    if ((await Promise.race([saiu.then(() => 'saiu' as const), prazo])) === 'prazo') filho.kill();
    await saiu;
    servidor.close();
    await recolherSobras([pastaDados, RAIZ_DOS_PACOTES, ...(opcoes.marcadores ?? [])]);
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

/**
 * O que sobrar com a pasta de dados, o pacote do arnês ou os marcadores do teste na
 * linha de comando é do teste: espera um pouco e mata, sempre conferindo PID e data de criação, nunca por nome de imagem.
 */
async function recolherSobras(marcadores: string[]): Promise<void> {
  let sobras = comLinhaDeComando(marcadores);
  if (sobras.length === 0) return;
  await dormir(2500);
  sobras = comLinhaDeComando(marcadores, fotografar());
  if (sobras.length === 0) return;
  const mortos = matarConferidos(sobras.map((p) => ({ pid: p.pid, criado: p.criado })));
  console.warn(`arnês: ${mortos} processo(s) do teste ainda estavam vivos ao fim e foram encerrados.`);
}

/**
 * Copia testes/programas para `area`/programas e devolve a pasta. Cada teste usa a própria cópia: a linha de comando dos
 * processos dele fica única, e um teste nunca recolhe (nem confunde com os seus) os processos de outro.
 */
export function copiarProgramas(area: string): string {
  const destino = join(area, 'programas');
  cpSync(resolve('testes', 'programas'), destino, { recursive: true });
  return destino;
}
