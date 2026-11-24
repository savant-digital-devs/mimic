// Executor do git da leitura de branch (D-051, R-10.5): o único lugar que roda o `git.exe`. Sem shell, por caminho
// absoluto, com a pasta do projeto como pasta de trabalho, tempo limite de 3 s (mata o processo), teto de saída e ambiente
// mínimo. Todo comando sai com os mesmos argumentos fixos, que desligam o que o repositório poderia mandar executar (monitor
// de arquivos, ganchos, paginador) e as travas opcionais, e só com subcomando de leitura de uma lista fechada: nunca
// `status`, nunca `fetch`, nada que escreva. Nenhum argumento vem da interface. Nunca rejeita, e o log leva só códigos.
import { execFile, type ChildProcess } from 'node:child_process';
import { dirname, join } from 'node:path';
import { registrar } from '../log/log';

/**
 * Os subcomandos que o executor aceita: todos só leem referências e configuração. `config` (fatia 11, o remoto da PR) só
 * passa na forma `config --get remote.<nome>.url`, conferida no executor: nenhuma outra chave e nenhuma forma que escreva.
 */
export const SUBCOMANDOS_DO_GIT = ['rev-parse', 'symbolic-ref', 'for-each-ref', 'config', 'status'] as const;
export type SubcomandoDoGit = (typeof SUBCOMANDOS_DO_GIT)[number];

export const LIMITE_DO_GIT_MS = 3_000;
export const TETO_DA_SAIDA_BYTES = 64 * 1_024;

/** Vão antes do subcomando, em toda execução. `core.hooksPath=NUL` e `core.pager=` vencem o que o `.git/config` disser. */
export const ARGUMENTOS_FIXOS: readonly string[] = ['--no-pager', '--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=NUL', '-c', 'core.pager='];

export type RespostaDoGit =
  | { tipo: 'saiu'; codigo: number; saida: string; erro: string }
  | { tipo: 'tempo-esgotado' }
  /** O executável sumiu entre a resolução e a execução. */
  | { tipo: 'nao-encontrado' }
  /** Não deu para rodar, a saída passou do teto, o pedido foi recusado ou a leitura foi cancelada. */
  | { tipo: 'falhou' };

export interface PedidoAoGit {
  /** Caminho absoluto do `git.exe` (de `resolverGit`). */
  git: string;
  /** Pasta de trabalho: a pasta do projeto. */
  pasta: string;
  /** O subcomando e os argumentos dele; os fixos entram sozinhos. */
  args: readonly [SubcomandoDoGit, ...string[]];
  /** Abortado, o processo é morto e a resposta é `falhou`. */
  sinal?: AbortSignal;
}

export type ExecutorDoGit = (pedido: PedidoAoGit) => Promise<RespostaDoGit>;

/**
 * Variáveis do processo do Mimic que o git recebe: o que o Windows e o git precisam para achar a configuração do usuário
 * (onde fica o `safe.directory`), mais as que isolam a configuração (repositórios de teste, CA-10.1). Nada do Electron, do
 * Node nem outra `GIT_*` (`GIT_DIR`, `GIT_SSH`…) passa. A comparação ignora a caixa, como o Windows.
 */
const VARIAVEIS_QUE_PASSAM: ReadonlySet<string> = new Set([
  'SYSTEMROOT',
  'SYSTEMDRIVE',
  'WINDIR',
  'TEMP',
  'TMP',
  'USERPROFILE',
  'HOMEDRIVE',
  'HOMEPATH',
  'HOME',
  'APPDATA',
  'LOCALAPPDATA',
  'PROGRAMDATA',
  'PROGRAMFILES',
  'USERNAME',
  'XDG_CONFIG_HOME',
  'GIT_CONFIG_GLOBAL',
  'GIT_CONFIG_SYSTEM',
  'GIT_CONFIG_NOSYSTEM',
]);

/**
 * O ambiente mínimo do git. O PATH é só a pasta do próprio `git.exe` e as do Windows: nada do PATH do usuário, que pode ter
 * entrada relativa ou dentro de projeto. `LC_ALL=C` deixa as mensagens em inglês, que é o que o leitor reconhece.
 */
export function ambienteDoGit(base: NodeJS.ProcessEnv, git: string): Record<string, string> {
  const ambiente: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(base)) {
    if (valor !== undefined && VARIAVEIS_QUE_PASSAM.has(nome.toUpperCase())) ambiente[nome] = valor;
  }
  const raizDoSistema = base.SystemRoot ?? 'C:\\Windows';
  return {
    ...ambiente,
    PATH: [dirname(git), join(raizDoSistema, 'System32'), raizDoSistema].join(';'),
    GIT_OPTIONAL_LOCKS: '0',
    GIT_TERMINAL_PROMPT: '0',
    LC_ALL: 'C',
    LANG: 'C',
  };
}

/** Sobe o processo; o padrão é o `execFile` do Node. Os testes trocam esta borda. */
export type SubirProcesso = (
  arquivo: string,
  args: string[],
  opcoes: { cwd: string; env: Record<string, string> },
  aoTerminar: (erro: (Error & { code?: unknown }) | null, saida: string, erro2: string) => void,
) => Pick<ChildProcess, 'pid' | 'kill'>;

const subirDeVerdade: SubirProcesso = (arquivo, args, opcoes, aoTerminar) =>
  execFile(arquivo, args, { ...opcoes, shell: false, windowsHide: true, encoding: 'utf8', maxBuffer: TETO_DA_SAIDA_BYTES }, aoTerminar);

/**
 * Mata o processo e os filhos: o `git.exe` do PATH costuma ser um lançador que sobe o git de verdade, e matar só o lançador
 * deixaria o filho preso. `taskkill` por caminho absoluto; se ele falhar, sobra o `kill` do Node.
 */
const matarDeVerdade = (filho: Pick<ChildProcess, 'pid' | 'kill'>): void => {
  if (filho.pid === undefined) return;
  const taskkill = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');
  execFile(taskkill, ['/PID', String(filho.pid), '/T', '/F'], { shell: false, windowsHide: true, timeout: LIMITE_DO_GIT_MS }, (erro) => {
    if (erro) filho.kill();
  });
};

export interface OpcoesDoExecutor {
  limiteMs?: number;
  /** O ambiente base (padrão: o do processo do Mimic). */
  ambiente?: () => NodeJS.ProcessEnv;
  subir?: SubirProcesso;
  matar?: (filho: Pick<ChildProcess, 'pid' | 'kill'>) => void;
}

const CHAVE_DO_REMOTO = /^remote\.[A-Za-z0-9_][A-Za-z0-9._-]{0,63}\.url$/;

/** O subcomando é da lista e, sendo `config`, tem exatamente a forma de leitura do endereço de um remoto. */
/**
 * `status` (D-258, a lista de arquivos alterados) só na forma de leitura por máquina: com `--no-optional-locks` (nos fixos)
 * ele não regrava o índice, e com o monitor de arquivos desligado não sobe processo nenhum.
 */
export const FORMA_DO_STATUS: readonly string[] = ['status', '--porcelain=v1', '-z', '--untracked-files=all'];
const ehSubcomando = (valor: unknown, args: readonly string[] = []): valor is SubcomandoDoGit =>
  (SUBCOMANDOS_DO_GIT as readonly unknown[]).includes(valor) &&
  (valor !== 'config' || (args.length === 3 && args[1] === '--get' && CHAVE_DO_REMOTO.test(args[2] ?? ''))) &&
  (valor !== 'status' || (args.length === FORMA_DO_STATUS.length && args.every((a, i) => a === FORMA_DO_STATUS[i])));

export function criarExecutorDoGit(opcoes: OpcoesDoExecutor = {}): ExecutorDoGit {
  const limiteMs = opcoes.limiteMs ?? LIMITE_DO_GIT_MS;
  const ambiente = opcoes.ambiente ?? (() => process.env);
  const subir = opcoes.subir ?? subirDeVerdade;
  const matar = opcoes.matar ?? matarDeVerdade;

  return ({ git, pasta, args, sinal }) =>
    new Promise<RespostaDoGit>((resolver) => {
      const subcomando: unknown = args[0];
      // A lista fechada é conferida aqui, e não só pelo tipo: um chamador novo não consegue rodar outra coisa.
      if (!ehSubcomando(subcomando, args) || sinal?.aborted) {
        if (!ehSubcomando(subcomando, args)) registrar({ nivel: 'erro', origem: 'git', codigo: 'git.subcomando_recusado' });
        resolver({ tipo: 'falhou' });
        return;
      }
      let respondido = false;
      let filho: Pick<ChildProcess, 'pid' | 'kill'> | undefined;
      const matarFilho = (): void => {
        if (filho) matar(filho);
      };
      const aoAbortar = (): void => {
        responder({ tipo: 'falhou' });
        matarFilho();
      };
      const relogio = setTimeout(() => {
        registrar({ nivel: 'aviso', origem: 'git', codigo: 'git.tempo_esgotado', dados: { operacao: subcomando, duracaoMs: limiteMs } });
        responder({ tipo: 'tempo-esgotado' });
        matarFilho();
      }, limiteMs);
      function responder(resposta: RespostaDoGit): void {
        if (respondido) return;
        respondido = true;
        clearTimeout(relogio);
        sinal?.removeEventListener('abort', aoAbortar);
        resolver(resposta);
      }
      sinal?.addEventListener('abort', aoAbortar, { once: true });
      try {
        filho = subir(git, [...ARGUMENTOS_FIXOS, ...args], { cwd: pasta, env: ambienteDoGit(ambiente(), git) }, (erro, saida, saidaDeErro) => {
          if (!erro) return responder({ tipo: 'saiu', codigo: 0, saida, erro: saidaDeErro });
          // Saída diferente de zero chega como erro com o código numérico; o resto é falha em subir ou teto estourado.
          if (typeof erro.code === 'number') return responder({ tipo: 'saiu', codigo: erro.code, saida, erro: saidaDeErro });
          if (erro.code === 'ENOENT') return responder({ tipo: 'nao-encontrado' });
          if (!respondido) registrar({ nivel: 'aviso', origem: 'git', codigo: 'git.execucao_falhou', dados: { operacao: subcomando, estado: typeof erro.code === 'string' ? erro.code : 'desconhecido' } });
          responder({ tipo: 'falhou' });
        });
      } catch {
        registrar({ nivel: 'aviso', origem: 'git', codigo: 'git.execucao_falhou', dados: { operacao: subcomando, estado: 'nao-subiu' } });
        responder({ tipo: 'falhou' });
      }
    });
}
