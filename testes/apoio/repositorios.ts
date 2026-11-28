// Repositórios git de teste: criados com o ambiente da pasta pessoal temporária, nunca com o `.gitconfig` real.
import { execFile } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { promisify } from 'node:util';
import { VARIAVEIS_REAIS_QUE_SAEM } from './pasta-pessoal';

const executar = promisify(execFile);

export interface OpcoesDoRepositorio {
  /** Endereço do remoto `origin` (nenhum, se omitido). Nada é buscado: só o `.git/config` o guarda. */
  origin?: string;
  /** `user.email` local do repositório (nenhum, se omitido: vale o `.gitconfig` da pasta pessoal temporária). */
  email?: string;
}

/** O ambiente de um git de teste: o do processo sem o que aponta para a configuração real, mais o `env` da pasta pessoal. */
export function ambienteDeGitDeTeste(env: Record<string, string>): Record<string, string> {
  const base: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(process.env)) {
    if (valor === undefined) continue;
    if (/^(GIT_|GH_|XDG_)/i.test(nome) || VARIAVEIS_REAIS_QUE_SAEM.includes(nome.toUpperCase())) continue;
    base[nome] = valor;
  }
  return { ...base, ...env, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' };
}

/** Roda o git de teste em `pasta` com o ambiente da pasta pessoal; devolve a saída. */
export async function gitDeTeste(pasta: string, env: Record<string, string>, ...argumentos: string[]): Promise<string> {
  const { stdout } = await executar('git', argumentos, { cwd: pasta, env: ambienteDeGitDeTeste(env), windowsHide: true, encoding: 'utf8' });
  return stdout;
}

/** Cria o repositório em `pasta` (a pasta é criada se não existe), com um primeiro commit vazio e, se pedido, `origin` e e-mail local. */
export async function criarRepositorio(pasta: string, env: Record<string, string>, opcoes: OpcoesDoRepositorio = {}): Promise<void> {
  await mkdir(pasta, { recursive: true });
  await gitDeTeste(pasta, env, 'init', '--quiet');
  if (opcoes.origin !== undefined) await gitDeTeste(pasta, env, 'remote', 'add', 'origin', opcoes.origin);
  if (opcoes.email !== undefined) await gitDeTeste(pasta, env, 'config', '--local', 'user.email', opcoes.email);
  // Sem identidade gravada em lugar nenhum: o commit leva a dele por `-c`, que não toca o `.git/config`.
  await gitDeTeste(pasta, env, '-c', 'user.name=Teste', '-c', 'user.email=teste@exemplo.invalid', 'commit', '--quiet', '--allow-empty', '-m', 'inicio');
}
