// Os sinais que a leitura de branch (F-10) tira do disco, sem rodar o git: rebase ou merge em andamento é a existência de
// `rebase-merge`, `rebase-apply` ou `MERGE_HEAD` na pasta do git do worktree, e a branch em rebase está em `head-name`.
// Fica aqui porque só `arquivos/`, `dados/` e `log/` importam `fs` (D-050). Só lê, com prazo (D-105), e nunca lança: o que
// não der para ler conta como ausente.
import { lstat, open } from 'node:fs/promises';
import { join } from 'node:path';
import { ok, type Resultado } from '../../compartilhado/erros';
import { comPrazo, PRAZO_PADRAO_MS } from './prazo';

export interface SinaisDoGit {
  rebase: boolean;
  merge: boolean;
  /** O conteúdo de `head-name` do rebase (`refs/heads/<branch>`), sem a quebra de linha; `null` sem rebase ou sem o arquivo. */
  cabecaDoRebase: string | null;
}

/** Teto da leitura de `head-name`: um nome de referência cabe com folga; o resto do arquivo não interessa. */
const LIMITE_DA_CABECA_BYTES = 4_096;

const PASTAS_DE_REBASE = ['rebase-merge', 'rebase-apply'] as const;

async function existe(caminho: string): Promise<boolean> {
  try {
    await lstat(caminho);
    return true;
  } catch {
    return false;
  }
}

async function lerComeco(caminho: string): Promise<string | null> {
  let arquivo;
  try {
    arquivo = await open(caminho, 'r');
    const { bytesRead, buffer } = await arquivo.read(Buffer.alloc(LIMITE_DA_CABECA_BYTES), 0, LIMITE_DA_CABECA_BYTES, 0);
    const texto = buffer.subarray(0, bytesRead).toString('utf8').split('\n')[0]?.trim() ?? '';
    return texto === '' ? null : texto;
  } catch {
    return null;
  } finally {
    await arquivo?.close().catch(() => undefined);
  }
}

/** Lê os sinais em `pastaDoGit` (a pasta do git do worktree, absoluta). Falha só por prazo (`TEMPO_ESGOTADO`). */
export function lerSinaisDoGit(pastaDoGit: string, limiteMs: number = PRAZO_PADRAO_MS): Promise<Resultado<SinaisDoGit>> {
  return comPrazo(async () => {
    const [rebases, merge] = await Promise.all([Promise.all(PASTAS_DE_REBASE.map((nome) => existe(join(pastaDoGit, nome)))), existe(join(pastaDoGit, 'MERGE_HEAD'))]);
    const pastaDoRebase = PASTAS_DE_REBASE.find((_nome, i) => rebases[i]);
    const cabecaDoRebase = pastaDoRebase ? await lerComeco(join(pastaDoGit, pastaDoRebase, 'head-name')) : null;
    return ok({ rebase: pastaDoRebase !== undefined, merge, cabecaDoRebase });
  }, limiteMs);
}

/**
 * Há um `.git` (pasta ou arquivo) direto em `raiz`? Com o git dizendo "não é repositório", é o que separa "sem git" de
 * repositório corrompido (CA-C.14). Prazo estourado conta como não haver.
 */
export async function temEntradaDoGit(raiz: string, limiteMs: number = PRAZO_PADRAO_MS): Promise<boolean> {
  const resultado = await comPrazo(async () => ok(await existe(join(raiz, '.git'))), limiteMs);
  return resultado.ok && resultado.valor;
}
