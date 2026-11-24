// A linguagem de cada arquivo pela extensão (R-03.2): as 12 da spec, Dockerfile, Prisma e GraphQL (D-265) e "Texto simples" para o resto. Puro (sem CodeMirror):
// a extensão do editor para cada linguagem fica em `extensoes.ts`; o nome que a barra de status mostra, em `textos.ts`.
import { ehNomeDeDockerfile } from '../../compartilhado/linguagem/contrato';
import { NOMES_DAS_LINGUAGENS } from '../../compartilhado/textos';

export type IdDeLinguagem = keyof typeof NOMES_DAS_LINGUAGENS;

const POR_EXTENSAO: Readonly<Record<string, IdDeLinguagem>> = {
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  tsx: 'tsx',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'jsx',
  json: 'json',
  jsonc: 'json',
  html: 'html',
  htm: 'html',
  css: 'css',
  md: 'markdown',
  markdown: 'markdown',
  sql: 'sql',
  yml: 'yaml',
  yaml: 'yaml',
  py: 'python',
  sh: 'shell',
  bash: 'shell',
  ps1: 'powershell',
  psm1: 'powershell',
  dockerfile: 'dockerfile',
  prisma: 'prisma',
  graphql: 'graphql',
  gql: 'graphql',
  graphqls: 'graphql',
};

/** A linguagem pelo nome do arquivo; sem extensão conhecida, `texto`. */
export function linguagemDoArquivo(nome: string): IdDeLinguagem {
  if (ehNomeDeDockerfile(nome)) return 'dockerfile';
  const ponto = nome.lastIndexOf('.');
  if (ponto < 0) return 'texto';
  return POR_EXTENSAO[nome.slice(ponto + 1).toLowerCase()] ?? 'texto';
}

export function nomeDaLinguagem(id: IdDeLinguagem): string {
  return NOMES_DAS_LINGUAGENS[id];
}
