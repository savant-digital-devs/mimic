// Leitura da sessão do Claude Code de um processo (D-308, D-311): `%USERPROFILE%\.claude\sessions\<pid>.json`, que o
// próprio Claude Code mantém por processo. Só `pid`, `sessionId`, `procStart` e `status` são lidos; nada mais do arquivo é
// guardado (`waitingFor` é texto livre e nunca é lido, D-316).
// O arquivo só vale se `pid` bate e `procStart` (criação do processo em FILETIME UTC) é a criação do PID que o vigia viu:
// um arquivo de um Claude morto cujo PID foi reaproveitado por outro processo não vira sessão.
import { open } from 'node:fs/promises';
import { join } from 'node:path';

/** O `status` que o próprio Claude Code grava (D-316): turno rodando, à espera da próxima instrução, ou esperando a pessoa. */
export type EstadoDoAgente = 'busy' | 'idle' | 'waiting';

/** `status` fora da lista (ou ausente) é `null`, com a sessão válida. */
export type SessaoLida = { sessionId: string; status: EstadoDoAgente | null } | 'ausente' | 'ilegivel';

const ESTADOS: readonly unknown[] = ['busy', 'idle', 'waiting'] satisfies EstadoDoAgente[];

const LIMITE_DO_ARQUIVO = 64 * 1024;
const UUID_MINUSCULO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Diferença entre 1601-01-01 (FILETIME) e 1970-01-01 (Unix), em ms. */
const MS_ENTRE_1601_E_1970 = 11_644_473_600_000n;
const TICKS_POR_MS = 10_000n;

/** `criado` está em ms (como o vigia o fotografa); `procStart` tem 100 ns: compara na precisão de milissegundo. */
function mesmaCriacao(procStart: string, criado: number): boolean {
  if (!/^\d{1,20}$/.test(procStart) || !Number.isSafeInteger(criado)) return false;
  return BigInt(procStart) / TICKS_POR_MS === BigInt(criado) + MS_ENTRE_1601_E_1970;
}

export async function lerSessaoDoClaude(pastaPessoal: string, pid: number, criado: number): Promise<SessaoLida> {
  let texto: string;
  try {
    const arquivo = await open(join(pastaPessoal, '.claude', 'sessions', `${pid}.json`), 'r');
    try {
      const buffer = Buffer.alloc(LIMITE_DO_ARQUIVO + 1);
      const { bytesRead } = await arquivo.read(buffer, 0, buffer.length, 0);
      if (bytesRead > LIMITE_DO_ARQUIVO) return 'ilegivel';
      texto = buffer.subarray(0, bytesRead).toString('utf8');
    } finally {
      await arquivo.close();
    }
  } catch (erro) {
    return (erro as NodeJS.ErrnoException).code === 'ENOENT' ? 'ausente' : 'ilegivel';
  }
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    return 'ilegivel';
  }
  if (typeof dados !== 'object' || dados === null) return 'ilegivel';
  const { pid: pidDoArquivo, sessionId, procStart, status } = dados as Record<string, unknown>;
  if (pidDoArquivo !== pid) return 'ilegivel';
  if (typeof sessionId !== 'string' || !UUID_MINUSCULO.test(sessionId)) return 'ilegivel';
  if (typeof procStart !== 'string' || !mesmaCriacao(procStart, criado)) return 'ilegivel';
  return { sessionId, status: ESTADOS.includes(status) ? (status as EstadoDoAgente) : null };
}
