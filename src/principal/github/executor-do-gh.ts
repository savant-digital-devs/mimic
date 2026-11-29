// Executor do `gh` do painel de contexto (R-16.7, D-086), no padrão do executor do git: o único lugar que roda o `gh.exe`.
// Por caminho absoluto (resolvido fora das pastas de projeto), sem shell, com pasta de trabalho neutra (a pasta do Windows,
// nunca a do projeto: nenhum `.git/config` é lido pelo `gh`), ambiente limpo, repositório sempre explícito e só as
// operações da lista fechada abaixo — quem chama escolhe a operação e os valores já validados, nunca os argumentos. Tempo
// limite de 10 s (mata o processo e os filhos), teto de saída de 5 MiB. O Mimic não guarda credencial do GitHub:
// `GH_TOKEN`, `GITHUB_TOKEN`, `GH_ENTERPRISE_TOKEN`, `GH_HOST` e `GH_CONFIG_DIR` do ambiente do Mimic não passam. F-17:
// cada pedido diz a pasta do `gh` da conta (`GH_CONFIG_DIR`; nula = a pasta padrão) e a fila; nunca há troca global de conta
// (`gh auth switch`) nem leitura de token (`gh auth token`). Três filas independentes, cada uma com um `gh` por vez: a
// interativa (painel de PR, contas), a de fundo (verificação da atualização) e a do download. Nunca rejeita, e o log leva só
// códigos.
import { execFile, type ChildProcess } from 'node:child_process';
import { dirname, join } from 'node:path';
import { branchAceita } from '../../compartilhado/contexto/contrato';
import { registrar } from '../log/log';

export const LIMITE_DO_GH_MS = 10_000;
export const TETO_DA_SAIDA_DO_GH_BYTES = 5 * 1_048_576;
const HOST = 'github.com';

/** A lista fechada do que o Mimic pede ao `gh`. Todas leem. */
export type PedidoAoGh =
  /** As PRs cuja branch de origem é `branch`, em qualquer estado. */
  | { operacao: 'listar-prs'; dono: string; nome: string; branch: string }
  | { operacao: 'ver-pr'; dono: string; nome: string; numero: number }
  /** As conversas de revisão (arquivo, linha, resolvida), que `gh pr view` não traz: uma consulta fixa de leitura. */
  | { operacao: 'conversas'; dono: string; nome: string; numero: number }
  /** D-278: os lançamentos do próprio Mimic (repositório fixo), para a atualização automática. */
  | { operacao: 'lancamentos-do-mimic' }
  /** D-278: baixa um arquivo de um lançamento do Mimic para uma pasta dos dados do Mimic. */
  | { operacao: 'baixar-do-mimic'; etiqueta: string; arquivo: string; pasta: string }
  /** D-281: as contas logadas na pasta do `gh` do pedido (login, ativa, estado), sem token. */
  | { operacao: 'contas-do-gh' }
  /** D-281: tira a conta da pasta do `gh` do pedido (e do cofre do Windows). */
  | { operacao: 'sair-da-conta-do-gh'; login: string }
  /** F-18 (D-316, decisão 2): os avisos das PRs da conta da pasta do pedido, numa consulta fixa só de leitura. */
  | { operacao: 'avisos-da-conta' };

/** D-278: o repositório dos lançamentos do Mimic. Fixo no código; não vem de dado nem de configuração. */
export const REPOSITORIO_DO_MIMIC = 'savant-digital-devs/mimic';
/** Baixar a versão (cerca de 200 MB) leva bem mais que uma leitura. */
export const LIMITE_DO_DOWNLOAD_MS = 60 * 60_000;
export const ETIQUETA_DE_VERSAO = /^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.]{1,30})?$/;
export const ARQUIVO_DA_VERSAO = /^Mimic-[0-9A-Za-z.]{1,30}-[0-9a-f]{7,40}-windows-x64\.zip$/;

export type RespostaDoGh =
  | { tipo: 'saiu'; codigo: number; saida: string; erro: string }
  | { tipo: 'tempo-esgotado' }
  | { tipo: 'nao-encontrado' }
  | { tipo: 'falhou' };

/** As filas do executor: cada uma roda um `gh` por vez, sem esperar as outras. */
export type FilaDoGh = 'interativa' | 'fundo' | 'download';

/** A pasta do `gh` da conta (`GH_CONFIG_DIR`; nula = a pasta padrão do `gh`) e a fila do pedido. */
export interface ContextoDoGh {
  pasta: string | null;
  fila: FilaDoGh;
}

export type ExecutorDoGh = (gh: ResolvidoDoGh, pedido: PedidoAoGh, contexto: ContextoDoGh) => Promise<RespostaDoGh>;

/**
 * O `gh` a rodar: o caminho do `gh.exe` ou, no artefato de teste, o programa que o substitui (o node dos testes com o script do
 * substituto em `prefixo`, que vem antes dos argumentos, e as variáveis de ambiente a mais em `env`).
 */
export type ProgramaDoGh = string | { arquivo: string; prefixo?: readonly string[]; env?: Readonly<Record<string, string>> };
/** O `gh` como o localizador o resolveu. */
export type ResolvidoDoGh = ProgramaDoGh;

/** O arquivo, os argumentos (com o prefixo à frente) e as variáveis a mais de uma chamada ao programa. */
export function chamadaDoGh(programa: ProgramaDoGh, args: readonly string[]): { arquivo: string; args: string[]; env: Record<string, string> } {
  if (typeof programa === 'string') return { arquivo: programa, args: [...args], env: {} };
  return { arquivo: programa.arquivo, args: [...(programa.prefixo ?? []), ...args], env: { ...programa.env } };
}

const CAMPOS_DA_LISTA = 'number,createdAt,state,isDraft,headRefName';
const CAMPOS_DA_PR =
  'number,title,state,isDraft,baseRefName,headRefName,author,additions,deletions,changedFiles,files,latestReviews,reviewRequests,reviewDecision,statusCheckRollup,comments,reviews';

/** Consulta fixa: nada dela vem de fora; dono, nome e número entram como variáveis. */
const CONSULTA_DAS_CONVERSAS =
  'query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){reviewThreads(first:100){nodes{isResolved path line originalLine comments(first:20){nodes{author{login} body createdAt}}}}}}}';

/**
 * F-18 (D-316, decisões 2 e 3): os avisos das PRs da conta, numa consulta GraphQL de texto fixo (nenhum valor de fora entra),
 * com o nome de operação `MimicAvisos` e quatro buscas que somam no máximo 50 PRs. Nunca pede título, corpo nem nome de
 * pessoa: o login de quem revisou ou comentou só é comparado com o da conta.
 */
const PR_DO_AVISO = 'id number repository { name owner { login } }';
const THREADS_DO_AVISO = 'reviewThreads(last: 20) { nodes { comments(last: 10) { nodes { id createdAt author { login } } } } }';
const busca = (alias: string, primeiros: number, filtro: string, campos: string): string =>
  `${alias}: search(type: ISSUE, first: ${primeiros}, query: "${filtro} archived:false sort:updated-desc") { nodes { ... on PullRequest { ${PR_DO_AVISO} ${campos} } } }`;
export const CONSULTA_DOS_AVISOS = [
  'query MimicAvisos { viewer { login }',
  busca('pedidos', 10, 'is:pr is:open review-requested:@me', 'timelineItems(last: 5, itemTypes: [REVIEW_REQUESTED_EVENT]) { nodes { ... on ReviewRequestedEvent { id createdAt requestedReviewer { ... on User { login } ... on Team { __typename } } } } }'),
  busca(
    'minhas',
    20,
    'is:pr is:open author:@me',
    `headRefName reviews(last: 20) { nodes { id state submittedAt author { login } } } ${THREADS_DO_AVISO} commits(last: 1) { nodes { commit { oid statusCheckRollup { state } } } }`,
  ),
  busca('revisadas', 10, 'is:pr is:open reviewed-by:@me -author:@me', `headRefName ${THREADS_DO_AVISO}`),
  busca('fechadas', 10, 'is:pr is:closed author:@me', 'state mergedAt closedAt'),
  '}',
].join(' ');

export const DONO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
export const REPOSITORIO = /^[A-Za-z0-9._-]{1,100}$/;
/** Login do GitHub: letras, números e hífen, sem começar por hífen. */
export const LOGIN = DONO;

/** Os argumentos da operação, ou `null` se algum valor não passa na lista fechada (nada é executado). */
export function argumentosDoGh(pedido: PedidoAoGh): string[] | null {
  if (pedido.operacao === 'contas-do-gh') return ['auth', 'status', '--hostname', HOST, '--json', 'hosts'];
  if (pedido.operacao === 'sair-da-conta-do-gh') return LOGIN.test(pedido.login) ? ['auth', 'logout', '--hostname', HOST, `--user=${pedido.login}`] : null;
  // A consulta é texto fixo e vai como texto (`-f`); `--include` traz o status e os cabeçalhos (limite, `Date`).
  if (pedido.operacao === 'avisos-da-conta') return ['api', 'graphql', '--hostname', HOST, '--include', '-f', `query=${CONSULTA_DOS_AVISOS}`];
  if (pedido.operacao === 'lancamentos-do-mimic') return ['api', '--hostname', HOST, `repos/${REPOSITORIO_DO_MIMIC}/releases?per_page=20`];
  if (pedido.operacao === 'baixar-do-mimic') {
    // A pasta é absoluta (vem do principal, dentro dos dados do Mimic) e vai colada à opção, como a branch (CA-16.11).
    if (!ETIQUETA_DE_VERSAO.test(pedido.etiqueta) || !ARQUIVO_DA_VERSAO.test(pedido.arquivo) || !/^[A-Za-z]:\\[^-]/.test(pedido.pasta)) return null;
    return ['release', 'download', pedido.etiqueta, '--repo', `${HOST}/${REPOSITORIO_DO_MIMIC}`, `--pattern=${pedido.arquivo}`, `--dir=${pedido.pasta}`, '--clobber'];
  }
  if (pedido.operacao !== 'listar-prs' && pedido.operacao !== 'ver-pr' && pedido.operacao !== 'conversas') return null;
  if (!DONO.test(pedido.dono) || !REPOSITORIO.test(pedido.nome)) return null;
  const repositorio = `${HOST}/${pedido.dono}/${pedido.nome}`;
  if (pedido.operacao === 'listar-prs') {
    // O nome da branch vai colado à opção (`--head=nome`) e nunca começa por hífen: não pode virar outra opção (CA-16.11).
    if (!branchAceita(pedido.branch)) return null;
    return ['pr', 'list', '--repo', repositorio, `--head=${pedido.branch}`, '--state', 'all', '--limit', '30', '--json', CAMPOS_DA_LISTA];
  }
  if (!Number.isSafeInteger(pedido.numero) || pedido.numero <= 0) return null;
  if (pedido.operacao === 'ver-pr') return ['pr', 'view', String(pedido.numero), '--repo', repositorio, '--json', CAMPOS_DA_PR];
  // `-f` manda o valor como texto (sem ler arquivo com `@`, sem converter); `-F` só no número.
  return ['api', 'graphql', '--hostname', HOST, '-f', `query=${CONSULTA_DAS_CONVERSAS}`, '-f', `owner=${pedido.dono}`, '-f', `name=${pedido.nome}`, '-F', `number=${pedido.numero}`];
}

/** O que o `gh` precisa do Windows para achar a própria configuração e o cofre de credenciais do usuário. Nada mais passa. */
const VARIAVEIS_QUE_PASSAM: ReadonlySet<string> = new Set(['SYSTEMROOT', 'SYSTEMDRIVE', 'WINDIR', 'TEMP', 'TMP', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA', 'USERNAME', 'USERDOMAIN']);

/** Nunca vêm do ambiente do Mimic: a conta é só a da pasta pedida (R-17.12). */
const VARIAVEIS_QUE_NUNCA_PASSAM: ReadonlySet<string> = new Set(['GH_CONFIG_DIR', 'GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GH_HOST']);
/** O `gh` nunca abre o navegador sozinho: quando é preciso, quem abre é o Mimic. */
const NAVEGADOR_NEUTRO = 'cmd /c exit';

/** O ambiente do `gh`: o mínimo do Windows, sem credencial herdada, e `GH_CONFIG_DIR` só quando há pasta. */
export function ambienteDoGh(base: NodeJS.ProcessEnv, gh: string, pasta: string | null): Record<string, string> {
  const ambiente: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(base)) {
    const chave = nome.toUpperCase();
    if (valor !== undefined && VARIAVEIS_QUE_PASSAM.has(chave) && !VARIAVEIS_QUE_NUNCA_PASSAM.has(chave)) ambiente[nome] = valor;
  }
  const raizDoSistema = base.SystemRoot ?? 'C:\\Windows';
  return {
    ...ambiente,
    PATH: [dirname(gh), join(raizDoSistema, 'System32'), raizDoSistema].join(';'),
    // Só `github.com` (R-16.7), sem pergunta, sem aviso de versão nova, sem cor e sem paginador.
    GH_HOST: HOST,
    GH_PROMPT_DISABLED: '1',
    GH_NO_UPDATE_NOTIFIER: '1',
    GH_NO_EXTENSION_UPDATE_NOTIFIER: '1',
    GH_PAGER: '',
    NO_COLOR: '1',
    GH_BROWSER: NAVEGADOR_NEUTRO,
    BROWSER: NAVEGADOR_NEUTRO,
    ...(pasta === null ? {} : { GH_CONFIG_DIR: pasta }),
  };
}

/** O ambiente da chamada: o do `gh` com as variáveis a mais do programa, sem que elas tragam conta ou credencial por cima. */
export function ambienteDaChamada(base: NodeJS.ProcessEnv, chamada: { arquivo: string; env: Record<string, string> }, pasta: string | null): Record<string, string> {
  const extras = Object.fromEntries(Object.entries(chamada.env).filter(([nome]) => !VARIAVEIS_QUE_NUNCA_PASSAM.has(nome.toUpperCase())));
  return { ...ambienteDoGh(base, chamada.arquivo, pasta), ...extras };
}

export type SubirGh = (
  arquivo: string,
  args: string[],
  opcoes: { cwd: string; env: Record<string, string> },
  aoTerminar: (erro: (Error & { code?: unknown }) | null, saida: string, erro2: string) => void,
) => Pick<ChildProcess, 'pid' | 'kill'>;

const subirDeVerdade: SubirGh = (arquivo, args, opcoes, aoTerminar) =>
  execFile(arquivo, args, { ...opcoes, shell: false, windowsHide: true, encoding: 'utf8', maxBuffer: TETO_DA_SAIDA_DO_GH_BYTES }, aoTerminar);

const matarDeVerdade = (filho: Pick<ChildProcess, 'pid' | 'kill'>): void => {
  if (filho.pid === undefined) return;
  const taskkill = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');
  execFile(taskkill, ['/PID', String(filho.pid), '/T', '/F'], { shell: false, windowsHide: true, timeout: 3_000 }, (erro) => {
    if (erro) filho.kill();
  });
};

export interface OpcoesDoExecutorDoGh {
  limiteMs?: number;
  ambiente?: () => NodeJS.ProcessEnv;
  subir?: SubirGh;
  matar?: (filho: Pick<ChildProcess, 'pid' | 'kill'>) => void;
}

export function criarExecutorDoGh(opcoes: OpcoesDoExecutorDoGh = {}): ExecutorDoGh {
  const limiteMs = opcoes.limiteMs ?? LIMITE_DO_GH_MS;
  const ambiente = opcoes.ambiente ?? (() => process.env);
  const subir = opcoes.subir ?? subirDeVerdade;
  const matar = opcoes.matar ?? matarDeVerdade;
  /** Um `gh` por vez em cada fila (o limitador de R-16.5 do lado do GitHub); uma fila não espera a outra. */
  const filas: Record<FilaDoGh, Promise<unknown>> = { interativa: Promise.resolve(), fundo: Promise.resolve(), download: Promise.resolve() };

  const executar = (programa: ProgramaDoGh, pedido: PedidoAoGh, pasta: string | null): Promise<RespostaDoGh> =>
    new Promise<RespostaDoGh>((resolver) => {
      const args = argumentosDoGh(pedido);
      if (args === null) {
        registrar({ nivel: 'erro', origem: 'gh', codigo: 'gh.pedido_recusado', dados: { operacao: pedido.operacao } });
        resolver({ tipo: 'falhou' });
        return;
      }
      let respondido = false;
      let filho: Pick<ChildProcess, 'pid' | 'kill'> | undefined;
      const limite = pedido.operacao === 'baixar-do-mimic' ? Math.max(limiteMs, LIMITE_DO_DOWNLOAD_MS) : limiteMs;
      const relogio = setTimeout(() => {
        registrar({ nivel: 'aviso', origem: 'gh', codigo: 'gh.tempo_esgotado', dados: { operacao: pedido.operacao, duracaoMs: limite } });
        responder({ tipo: 'tempo-esgotado' });
        if (filho) matar(filho);
      }, limite);
      function responder(resposta: RespostaDoGh): void {
        if (respondido) return;
        respondido = true;
        clearTimeout(relogio);
        resolver(resposta);
      }
      try {
        const chamada = chamadaDoGh(programa, args);
        const env = ambienteDaChamada(ambiente(), chamada, pasta);
        // Pasta de trabalho neutra: a do Windows, que nunca é repositório nem pasta de projeto (CA-16.15).
        const cwd = env.SystemRoot ?? env.SYSTEMROOT ?? 'C:\\Windows';
        filho = subir(chamada.arquivo, chamada.args, { cwd, env }, (erro, saida, saidaDeErro) => {
          if (!erro) return responder({ tipo: 'saiu', codigo: 0, saida, erro: saidaDeErro });
          if (typeof erro.code === 'number') return responder({ tipo: 'saiu', codigo: erro.code, saida, erro: saidaDeErro });
          if (erro.code === 'ENOENT') return responder({ tipo: 'nao-encontrado' });
          if (!respondido) registrar({ nivel: 'aviso', origem: 'gh', codigo: 'gh.execucao_falhou', dados: { operacao: pedido.operacao, estado: typeof erro.code === 'string' ? erro.code : 'desconhecido' } });
          responder({ tipo: 'falhou' });
        });
      } catch {
        registrar({ nivel: 'aviso', origem: 'gh', codigo: 'gh.execucao_falhou', dados: { operacao: pedido.operacao, estado: 'nao-subiu' } });
        responder({ tipo: 'falhou' });
      }
    });

  return (gh, pedido, contexto) => {
    const vez = filas[contexto.fila].then(() => executar(gh, pedido, contexto.pasta));
    filas[contexto.fila] = vez.catch(() => undefined);
    return vez;
  };
}
