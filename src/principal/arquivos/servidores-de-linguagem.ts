// Os arquivos dos servidores de linguagem que acompanham o Mimic (R-15.4, D-214): a pasta `linguagem/` ao lado do build, com
// o `node.exe` oficial embutido, os servidores e o `inventario.json` que `scripts/build-servidores.mjs` grava com o hash de
// cada um. Antes de qualquer servidor iniciar, o hash de cada arquivo é conferido contra o inventário: arquivo que falta é
// `ausente`, arquivo diferente é `integridade`, e nos dois casos nada é executado. Fica em `arquivos/` porque lê o disco.
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import type { MotivoDeIndisponivel } from '../../compartilhado/linguagem/contrato';

export interface ArquivosDaLinguagem {
  /** A pasta `linguagem/`: também é a pasta de trabalho neutra dos servidores (nunca a pasta de um projeto). */
  pasta: string;
  /** Caminho absoluto do `node.exe` embutido. */
  node: string;
  /** Caminho absoluto do arquivo de cada servidor próprio, pelo id do inventário. */
  servidores: Readonly<Record<string, string>>;
  /** Caminho absoluto da pasta de cada servidor de terceiros (`ts`, por exemplo), pelo id do inventário (D-226). */
  terceiros: Readonly<Record<string, string>>;
}

export type VerificacaoDaLinguagem = { ok: true; arquivos: ArquivosDaLinguagem } | { ok: false; motivo: MotivoDeIndisponivel };

/**
 * A pasta `linguagem/` a partir da pasta do principal (`<build>/principal`). No pacote o principal fica dentro do
 * `app.asar` e a pasta dos servidores fica fora, em `app.asar.unpacked`: um `node.exe` de fora não lê de dentro do asar.
 */
export function pastaDaLinguagem(pastaDoPrincipal: string): string {
  return join(pastaDoPrincipal, '..', 'linguagem').replace(`${sep}app.asar${sep}`, `${sep}app.asar.unpacked${sep}`);
}

function sha256(arquivo: string): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const hash = createHash('sha256');
    createReadStream(arquivo)
      .on('data', (pedaco) => hash.update(pedaco))
      .on('error', rejeitar)
      .on('end', () => resolver(hash.digest('hex')));
  });
}

const HASH = /^[0-9a-f]{64}$/;
const NOME_SIMPLES = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

interface Entrada {
  arquivo: string;
  sha256: string;
}

const ehEntrada = (valor: unknown): valor is Entrada => {
  const { arquivo, sha256: hash } = (valor ?? {}) as { arquivo?: unknown; sha256?: unknown };
  // O nome do arquivo vem do inventário e vira caminho: só nome simples, sem pasta nem `..`.
  return typeof arquivo === 'string' && NOME_SIMPLES.test(arquivo) && typeof hash === 'string' && HASH.test(hash);
};

/**
 * Um trecho de caminho de arquivo de servidor de terceiros: nome simples (o `_tsserver.js` do TypeScript começa por
 * sublinhado), nunca `.` nem `..`, porque o primeiro caractere não pode ser ponto.
 */
const TRECHO = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/;
const MAXIMO_DE_ARQUIVOS_POR_TERCEIRO = 1_000;

/**
 * Um servidor de terceiros no inventário (D-226): a pasta dele dentro de `linguagem/` e o hash de cada arquivo, pelo caminho
 * relativo com `/`. Cada trecho é conferido antes de virar caminho: nada sai da pasta do servidor.
 */
function entradasDoTerceiro(valor: unknown): { pasta: string; arquivos: Entrada[] } | null {
  const { pasta, arquivos } = (valor ?? {}) as { pasta?: unknown; arquivos?: unknown };
  if (typeof pasta !== 'string' || !NOME_SIMPLES.test(pasta) || arquivos === null || typeof arquivos !== 'object') return null;
  const lista = Object.entries(arquivos as Record<string, unknown>);
  if (lista.length === 0 || lista.length > MAXIMO_DE_ARQUIVOS_POR_TERCEIRO) return null;
  const entradas: Entrada[] = [];
  for (const [relativo, hash] of lista) {
    const trechos = relativo.split('/');
    if (trechos.length > 8 || trechos.some((trecho) => !TRECHO.test(trecho)) || typeof hash !== 'string' || !HASH.test(hash)) return null;
    entradas.push({ arquivo: join(pasta, ...trechos), sha256: hash });
  }
  return { pasta, arquivos: entradas };
}

/** Lê o inventário e confere o hash do `node.exe`, de cada servidor próprio e de cada arquivo dos de terceiros. Nunca rejeita. */
export async function verificarArquivosDaLinguagem(pasta: string): Promise<VerificacaoDaLinguagem> {
  let inventario: { node?: unknown; servidores?: unknown; terceiros?: unknown };
  try {
    inventario = JSON.parse(await readFile(join(pasta, 'inventario.json'), 'utf8')) as typeof inventario;
  } catch (erro) {
    return { ok: false, motivo: (erro as NodeJS.ErrnoException).code === 'ENOENT' ? 'ausente' : 'integridade' };
  }
  const servidores = Object.entries((inventario.servidores ?? {}) as Record<string, unknown>);
  if (!ehEntrada(inventario.node) || servidores.some(([id, entrada]) => !NOME_SIMPLES.test(id) || !ehEntrada(entrada))) return { ok: false, motivo: 'integridade' };
  const terceiros: [string, { pasta: string; arquivos: Entrada[] }][] = [];
  for (const [id, valor] of Object.entries((inventario.terceiros ?? {}) as Record<string, unknown>)) {
    const entradas = entradasDoTerceiro(valor);
    if (!NOME_SIMPLES.test(id) || entradas === null) return { ok: false, motivo: 'integridade' };
    terceiros.push([id, entradas]);
  }
  const conferir = async (entrada: Entrada): Promise<MotivoDeIndisponivel | null> => {
    try {
      return (await sha256(join(pasta, entrada.arquivo))) === entrada.sha256 ? null : 'integridade';
    } catch (erro) {
      return (erro as NodeJS.ErrnoException).code === 'ENOENT' ? 'ausente' : 'integridade';
    }
  };
  const caminhos: Record<string, string> = {};
  for (const entrada of [inventario.node, ...servidores.map(([, e]) => e as Entrada), ...terceiros.flatMap(([, t]) => t.arquivos)]) {
    const motivo = await conferir(entrada);
    if (motivo !== null) return { ok: false, motivo };
  }
  for (const [id, entrada] of servidores) caminhos[id] = join(pasta, (entrada as Entrada).arquivo);
  const pastas = Object.fromEntries(terceiros.map(([id, t]) => [id, join(pasta, t.pasta)]));
  return { ok: true, arquivos: { pasta, node: join(pasta, inventario.node.arquivo), servidores: caminhos, terceiros: pastas } };
}
