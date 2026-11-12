// RG-5: iniciado como administrador, o Mimic mostra "Administrador" na barra de título. A detecção pergunta ao Windows o nível
// de integridade do processo: `whoami.exe /groups` (caminho absoluto, sem shell) lista o rótulo obrigatório, e o nível alto
// (S-1-16-12288) só existe com o token elevado. Pertencer ao grupo Administradores sem elevação (UAC) não conta. Limite de 2 s;
// qualquer falha é `false`. No artefato de teste, `MIMIC_TESTE_ADMINISTRADOR=1` força `true` (fora dele a variável nem existe
// no código).
import { execFile } from 'node:child_process';
import { join } from 'node:path';

/** SID do rótulo de integridade alta (token elevado). */
export const GRUPO_DE_ADMINISTRADOR = 'S-1-16-12288';
export const LIMITE_DA_CONSULTA_MS = 2_000;

/** Roda um programa sem shell e devolve a saída padrão; rejeita em falha. `sinal` abortado encerra o processo. */
export type ExecutorDoWhoami = (arquivo: string, args: string[], sinal: AbortSignal) => Promise<string>;

const WHOAMI = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'whoami.exe');

const executarDeVerdade: ExecutorDoWhoami = (arquivo, args, sinal) =>
  new Promise((resolver, rejeitar) => {
    execFile(arquivo, args, { shell: false, windowsHide: true, signal: sinal, encoding: 'utf8', maxBuffer: 256 * 1024 }, (erro, saida) => (erro ? rejeitar(erro) : resolver(saida)));
  });

/** O SID tem de aparecer inteiro (não como começo de outro, como S-1-16-122880). */
const ROTULO_ALTO = new RegExp(`(^|\\s)${GRUPO_DE_ADMINISTRADOR.replace(/-/g, '\\-')}(\\s|$)`);

export async function ehAdministrador(executar: ExecutorDoWhoami = executarDeVerdade, limiteMs: number = LIMITE_DA_CONSULTA_MS): Promise<boolean> {
  if (__MIMIC_TESTE__) {
    if (process.env.MIMIC_TESTE_ADMINISTRADOR === '1') return true;
  }
  const controle = new AbortController();
  let relogio: ReturnType<typeof setTimeout> | undefined;
  const prazo = new Promise<boolean>((resolver) => {
    relogio = setTimeout(() => {
      controle.abort();
      resolver(false);
    }, limiteMs);
  });
  const consulta = Promise.resolve()
    .then(() => executar(WHOAMI, ['/groups'], controle.signal))
    .then(
      (saida) => ROTULO_ALTO.test(saida),
      () => false,
    );
  try {
    return await Promise.race([consulta, prazo]);
  } finally {
    clearTimeout(relogio);
  }
}
