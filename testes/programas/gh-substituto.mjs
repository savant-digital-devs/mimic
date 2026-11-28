// Substituto do GitHub CLI (gh) nos testes. Roda no lugar do `gh` do executor do artefato de teste (o node embutido com este
// script à frente dos argumentos) e nos terminais (testes/programas/gh.cmd). Lê o cenário de
// `<GH_CONFIG_DIR, ou %APPDATA%\GitHub CLI>\substituto.json` e responde, só com o que o cenário diz:
//   { login, logado, acessoAoMimic?, prs?: { "dono/nome": [pr...] }, pr?: { "dono/nome#n": pr }, conversas?: {...},
//     lancamentos?: [{ tagName, ... }], token?: string, avisos?: { status?, cabecalhos?, corpo?, codigo? } }
// (`avisos` responde à consulta GraphQL `MimicAvisos`: primeira linha HTTP, cabeçalhos com Date, linha vazia e corpo)
// Cada chamada (argv, cwd, GH_CONFIG_DIR, hora) é acrescentada a MIMIC_TESTE_GH_REGISTRO (ou, sem a variável, a
// <USERPROFILE>\gh-registro.jsonl). Nunca fala com a rede nem com o gh de verdade e recusa rodar na pasta pessoal real.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const pessoal = process.env.USERPROFILE;
if (!pessoal) {
  console.error('gh-substituto: sem USERPROFILE');
  process.exit(2);
}
if (resolve(pessoal).toLowerCase() === resolve(userInfo().homedir).toLowerCase()) {
  console.error('gh-substituto: USERPROFILE é a pasta pessoal real; os testes usam uma temporária');
  process.exit(3);
}

const argv = process.argv.slice(2);
const pastaDoGh = process.env.GH_CONFIG_DIR ?? join(process.env.APPDATA ?? join(pessoal, 'AppData', 'Roaming'), 'GitHub CLI');
const registro = process.env.MIMIC_TESTE_GH_REGISTRO ?? join(pessoal, 'gh-registro.jsonl');
mkdirSync(dirname(registro), { recursive: true });
appendFileSync(registro, `${JSON.stringify({ argv, cwd: process.cwd(), GH_CONFIG_DIR: process.env.GH_CONFIG_DIR ?? null, hora: new Date().toISOString() })}\n`);

let cenario = {};
const arquivoDoCenario = join(pastaDoGh, 'substituto.json');
if (existsSync(arquivoDoCenario)) cenario = JSON.parse(readFileSync(arquivoDoCenario, 'utf8'));
const logado = cenario.logado === true && typeof cenario.login === 'string';

const sair = (codigo, saida = '', erro = '') => {
  if (saida) process.stdout.write(saida.endsWith('\n') ? saida : `${saida}\n`);
  if (erro) process.stderr.write(erro.endsWith('\n') ? erro : `${erro}\n`);
  process.exit(codigo);
};
const json = (valor) => `${JSON.stringify(valor)}`;
const semLogin = () => sair(4, '', 'To get started with GitHub CLI, please run:  gh auth login');
const valorDe = (nome) => {
  const colado = argv.find((a) => a.startsWith(`${nome}=`));
  if (colado) return colado.slice(nome.length + 1);
  const i = argv.indexOf(nome);
  return i >= 0 ? argv[i + 1] : undefined;
};
const repositorio = () => (valorDe('--repo') ?? '').replace(/^github\.com\//, '');

const [grupo, verbo] = argv;
if (grupo === 'auth' && verbo === 'status') {
  if (!logado) sair(1, argv.includes('--json') ? json({ hosts: {} }) : '', 'You are not logged into any GitHub hosts. To log in, run: gh auth login');
  const conta = { state: 'success', active: true, host: 'github.com', login: cenario.login, tokenSource: 'keyring', scopes: 'repo', gitProtocol: 'https' };
  sair(0, argv.includes('--json') ? json({ hosts: { 'github.com': [conta] } }) : `github.com\n  Logged in to github.com account ${cenario.login} (keyring)`);
}
// O Mimic nunca chama estes dois (RG: sem troca global de conta, sem token); o registro é a prova.
if (grupo === 'auth' && verbo === 'switch') sair(0, `Switched active account for github.com to ${valorDe('--user') ?? ''}`);
if (grupo === 'auth' && verbo === 'token') {
  if (!logado) semLogin();
  sair(0, cenario.token ?? `gho_substituto${'x'.repeat(24)}`);
}
if (grupo === 'api' && argv.includes('user') && !argv.some((a) => a.startsWith('repos/'))) {
  if (!logado) semLogin();
  sair(0, json({ login: cenario.login }));
}
if (grupo === 'api') {
  if (!logado) semLogin();
  const consulta = argv.find((a) => a.startsWith('query=')) ?? '';
  if (argv.includes('graphql') && consulta.includes('MimicAvisos')) {
    const { status = 200, cabecalhos = {}, corpo = {}, codigo } = cenario.avisos ?? {};
    const frases = { 200: 'OK', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 429: 'Too Many Requests', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable' };
    const ok = status >= 200 && status < 300;
    const linhas = argv.includes('--include') ? [`HTTP/2.0 ${status} ${frases[status] ?? 'Status'}`, ...Object.entries({ Date: new Date().toUTCString(), ...cabecalhos }).map(([nome, valor]) => `${nome}: ${valor}`), ''] : [];
    sair(codigo ?? (ok ? 0 : 1), [...linhas, JSON.stringify(corpo)].join('\n'), ok ? '' : `gh: ${frases[status] ?? 'Erro'} (HTTP ${status})`);
  }
  if (argv.includes('graphql')) sair(0, json(cenario.conversas ?? { data: { repository: { pullRequest: { reviewThreads: { nodes: [] } } } } }));
  const caminho = argv.find((a) => a.startsWith('repos/')) ?? '';
  if (caminho.startsWith('repos/savant-digital-devs/mimic') && cenario.acessoAoMimic === true) sair(0, json(cenario.lancamentos ?? []));
  sair(1, '', 'gh: Not Found (HTTP 404)');
}
if (grupo === 'pr' && verbo === 'list') {
  if (!logado) semLogin();
  const cabeca = valorDe('--head');
  sair(0, json((cenario.prs?.[repositorio()] ?? []).filter((pr) => cabeca === undefined || pr.headRefName === cabeca)));
}
if (grupo === 'pr' && verbo === 'view') {
  if (!logado) semLogin();
  const pr = cenario.pr?.[`${repositorio()}#${argv[2]}`];
  if (pr === undefined) sair(1, '', 'GraphQL: Could not resolve to a PullRequest');
  sair(0, json(pr));
}
if (grupo === 'release' && verbo === 'list') {
  if (!logado || cenario.acessoAoMimic !== true) sair(1, '', 'gh: Not Found (HTTP 404)');
  sair(0, (cenario.lancamentos ?? []).map((l) => `${l.tagName}\t${l.tagName}\tLatest`).join('\n'));
}
if (grupo === 'release' && verbo === 'download') {
  if (!logado || cenario.acessoAoMimic !== true) sair(1, '', 'gh: Not Found (HTTP 404)');
  const arquivo = valorDe('--pattern');
  const pasta = valorDe('--dir') ?? process.cwd();
  if (!arquivo || /[\\/]/.test(arquivo)) sair(1, '', 'no assets match the file pattern');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(join(pasta, arquivo), `substituto de ${argv[2]}`);
  sair(0);
}
sair(1, '', `gh-substituto: comando não previsto: ${argv.join(' ')}`);
