// D-281: "Conectar conta do GitHub" é o `gh auth login --web` do próprio `gh`, sem terminal: o `gh` escreve o código de uso
// único e o endereço (github.com/login/device), o Mimic mostra os dois e abre o navegador, e o `gh` espera a pessoa
// autorizar e grava o login no cofre do Windows. O Mimic nunca vê o token. Mesmo ambiente limpo e pasta neutra do executor.
import { spawn, type ChildProcess } from 'node:child_process';
import { ambienteDoGh, chamadaDoGh, type ProgramaDoGh } from './executor-do-gh';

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

export function iniciarLoginDoGh(gh: ProgramaDoGh, avisos: AoLogin): LoginEmAndamento {
  // Sem pergunta (GH_PROMPT_DISABLED): com --web o `gh` só escreve o código e espera a autorização no navegador.
  const chamada = chamadaDoGh(gh, ['auth', 'login', '--hostname', 'github.com', '--web', '--git-protocol', 'https', '--skip-ssh-key']);
  const env = { ...ambienteDoGh(process.env, chamada.arquivo), ...chamada.env };
  const cwd = env.SystemRoot ?? env.SYSTEMROOT ?? 'C:\\Windows';
  let filho: ChildProcess | null = spawn(chamada.arquivo, chamada.args, { cwd, env, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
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
  filho.on('exit', (codigo) => {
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
