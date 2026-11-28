// A pasta pessoal temporária dos testes: o que o Mimic, os terminais, o `git` e o substituto do `gh` veem como pasta do usuário.
// Nenhum teste usa a pasta pessoal real (HOME, USERPROFILE, AppData, ~/.config, ~/.gitconfig, perfis.conf, contas do `gh`).
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pastaTemporaria } from './temporaria';

export interface ContaGhDeTeste {
  login: string;
  logado: boolean;
  /** `true`: a conta enxerga o repositório dos lançamentos do próprio Mimic (savant-digital-devs/mimic). */
  acessoAoMimic?: boolean;
  /**
   * A resposta do substituto à consulta GraphQL `MimicAvisos` (`gh api graphql --include`): `status` (padrão 200), `cabecalhos`
   * (o `Date` padrão é a hora atual em RFC 7231), `corpo` (JSON) e `codigo` de saída (padrão 0 para 2xx e 1 para os outros).
   */
  avisos?: { status?: number; cabecalhos?: Record<string, string>; corpo?: unknown; codigo?: number };
}

export interface OpcoesDaPastaPessoal {
  /** Conteúdo do `perfis.conf` (MIMIC_TESTE_PERFIS aponta para ele); sem ele o arquivo não existe. */
  perfis?: string;
  /** Conteúdo do `~/.gitconfig` temporário; o padrão só fixa `init.defaultBranch = main`. */
  gitconfig?: string;
  /**
   * Uma pasta do `gh` por conta: a chave `padrao` é a pasta padrão (`AppData\Roaming\GitHub CLI`); as demais ficam em
   * `.config\gh-<chave>` (o GH_CONFIG_DIR do pedido). Cada pasta leva o cenário do substituto em `substituto.json`.
   */
  contasGh?: Record<string, ContaGhDeTeste>;
}

export interface PastaPessoal {
  raiz: string;
  /** O que o Mimic e os programas dele veem; `abrirMimic` e `criarRepositorio` usam por cima do ambiente do teste. */
  env: Record<string, string>;
}

/** Caminho do `GH_CONFIG_DIR` da conta `nome` (a chave `padrao` é a pasta padrão do `gh`). */
export function pastaDoGh(raiz: string, nome: string): string {
  return nome === 'padrao' ? join(raiz, 'AppData', 'Roaming', 'GitHub CLI') : join(raiz, '.config', `gh-${nome}`);
}

/** O ambiente que aponta tudo para `raiz`. Só caminhos e chaves de teste: não cria nada em disco. */
export function ambienteDaPastaPessoal(raiz: string): Record<string, string> {
  return {
    HOME: raiz,
    USERPROFILE: raiz,
    XDG_CONFIG_HOME: join(raiz, '.config'),
    APPDATA: join(raiz, 'AppData', 'Roaming'),
    LOCALAPPDATA: join(raiz, 'AppData', 'Local'),
    MIMIC_TESTE_PERFIS: join(raiz, 'perfis.conf'),
    MIMIC_TESTE_GH: '1',
    MIMIC_TESTE_GH_REGISTRO: join(raiz, 'gh-registro.jsonl'),
    // Todo git de teste lê só o `.gitconfig` desta pasta: nem o do sistema nem o do usuário real.
    GIT_CONFIG_GLOBAL: join(raiz, '.gitconfig'),
    GIT_CONFIG_NOSYSTEM: '1',
  };
}

/** As variáveis do ambiente real que mudariam o que um teste lê ou grava fora da pasta pessoal temporária. */
export const VARIAVEIS_REAIS_QUE_SAEM = ['GH_CONFIG_DIR', 'GH_TOKEN', 'GITHUB_TOKEN', 'GH_HOST', 'GIT_CONFIG_SYSTEM', 'GIT_CONFIG_COUNT', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_EXEC_PATH'];

/** Cria a pasta pessoal temporária (quem a criou a apaga) e os arquivos que as opções pedem. */
export async function criarPastaPessoal(opcoes: OpcoesDaPastaPessoal = {}): Promise<PastaPessoal> {
  const raiz = pastaTemporaria(`mimic-pessoal-${process.env.MIMIC_EXECUCAO_TESTE ?? `avulsa-${process.pid}`}-`);
  // As pastas conhecidas do Windows são expandidas de %USERPROFILE%: sem elas o Electron não acha o `appData` e o Mimic não abre.
  for (const pasta of [join('AppData', 'Roaming'), join('AppData', 'Local'), '.config']) await mkdir(join(raiz, pasta), { recursive: true });
  await writeFile(join(raiz, '.gitconfig'), opcoes.gitconfig ?? '[init]\n\tdefaultBranch = main\n');
  if (opcoes.perfis !== undefined) await writeFile(join(raiz, 'perfis.conf'), opcoes.perfis);
  // A pasta padrão do `gh` existe sempre (sem conta logada, se o teste não a descreve).
  const contas: Record<string, ContaGhDeTeste> = { padrao: { login: '', logado: false }, ...opcoes.contasGh };
  for (const [nome, conta] of Object.entries(contas)) {
    const pasta = pastaDoGh(raiz, nome);
    await mkdir(pasta, { recursive: true });
    await writeFile(join(pasta, 'substituto.json'), `${JSON.stringify(conta)}\n`);
  }
  return { raiz, env: ambienteDaPastaPessoal(raiz) };
}

/** Troca o cenário da conta `nome` com o Mimic aberto: o substituto lê o `substituto.json` a cada chamada (gravação por renomeação). */
export async function escreverCenarioDoGh(raiz: string, nome: string, cenario: ContaGhDeTeste): Promise<void> {
  const arquivo = join(pastaDoGh(raiz, nome), 'substituto.json');
  const temporario = `${arquivo}.novo`;
  await writeFile(temporario, `${JSON.stringify(cenario)}
`);
  await rename(temporario, arquivo);
}
