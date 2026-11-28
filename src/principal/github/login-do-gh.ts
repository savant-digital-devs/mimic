// D-281: "Conectar conta do GitHub" é o `gh auth login --web` do próprio `gh`, sem terminal: o `gh` escreve o código de uso
// único e o endereço (github.com/login/device), o Mimic mostra os dois e abre o navegador, e o `gh` espera a pessoa
// autorizar e grava o login no cofre do Windows. O Mimic nunca vê o token. Mesmo ambiente limpo e pasta neutra do executor.
// F-17: o login vai à pasta do `gh` do perfil (`GH_CONFIG_DIR`; nula = a pasta padrão), com `GH_BROWSER` e `BROWSER` neutros
// (quem abre o navegador é o Mimic).
import { spawn } from 'node:child_process';
import type { EventEmitter } from 'node:events';
import { ambienteDaChamada, chamadaDoGh, type ProgramaDoGh } from './executor-do-gh';

export const LIMITE_DO_LOGIN_MS = 15 * 60_000;
export const ENDERECO_DO_LOGIN = 'https://github.com/login/device';

export interface LoginEmAndamento {
  /** Cancela: mata o `gh` (o login não termina). */
  cancelar(): void;
}

export interface AoLogin {
  aoCodigo(codigo: string): void;
  aoTerminar(resultado: 'conectado' | 'cancelado' | 'falhou'): void;
}

/** O código que o `gh` escreve ("one-time code: ABCD-1234" ou "(ABCD-1234) copied"). */
export function codigoDoLogin(texto: string): string | null {
  return /\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/.exec(texto)?.[1] ?? null;
}

/** O processo do login, no que o Mimic usa dele. */
export type ProcessoDoLogin = EventEmitter & { stdout: EventEmitter | null; stderr: EventEmitter | null; kill(): boolean };

export type SubirLogin = (arquivo: string, args: readonly string[], opcoes: { cwd: string; env: Record<string, string> }) => ProcessoDoLogin;

const subirDeVerdade: SubirLogin = (arquivo, args, opcoes) => spawn(arquivo, args, { ...opcoes, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

export function iniciarLoginDoGh(gh: ProgramaDoGh, pasta: string | null, avisos: AoLogin, opcoes: { subir?: SubirLogin; ambiente?: NodeJS.ProcessEnv } = {}): LoginEmAndamento {
  // Sem pergunta (GH_PROMPT_DISABLED): com --web o `gh` só escreve o código e espera a autorização no navegador.
  const chamada = chamadaDoGh(gh, ['auth', 'login', '--hostname', 'github.com', '--web', '--git-protocol', 'https', '--skip-ssh-key']);
  const env = ambienteDaChamada(opcoes.ambiente ?? process.env, chamada, pasta);
  const cwd = env.SystemRoot ?? env.SYSTEMROOT ?? 'C:\\Windows';
  let filho: ProcessoDoLogin | null = (opcoes.subir ?? subirDeVerdade)(chamada.arquivo, chamada.args, { cwd, env });
  let terminou = false;
  let codigoVisto = false;
  let cancelado = false;
  const terminar = (resultado: 'conectado' | 'cancelado' | 'falhou') => {
    if (terminou) return;
    terminou = true;
    clearTimeout(relogio);
    avisos.aoTerminar(resultado);
  };
  const ler = (pedaco: Buffer) => {
    if (codigoVisto) return;
    const codigo = codigoDoLogin(pedaco.toString('utf8'));
    if (codigo === null) return;
    codigoVisto = true;
    avisos.aoCodigo(codigo);
  };
  filho.stdout?.on('data', ler);
  filho.stderr?.on('data', ler);
  filho.on('error', () => terminar('falhou'));
  filho.on('exit', (codigo: number | null) => {
    filho = null;
    terminar(cancelado ? 'cancelado' : codigo === 0 ? 'conectado' : 'falhou');
  });
  const relogio = setTimeout(() => {
    cancelado = true;
    filho?.kill();
  }, LIMITE_DO_LOGIN_MS);
  return {
    cancelar() {
      cancelado = true;
      filho?.kill();
    },
  };
}
