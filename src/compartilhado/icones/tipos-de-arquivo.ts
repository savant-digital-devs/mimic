// Que tipo de ícone cada arquivo tem (R-02.7). Regra pura, sem DOM e sem Node: o nome só escolhe um tipo de uma lista
// fechada; o endereço do ícone nunca é montado com texto vindo do disco.

/** Os tipos de arquivo de R-02.7, na ordem da spec. `scripts/verificar-icones.mjs` lê esta lista pelo texto. */
export const TIPOS_DE_ARQUIVO = [
  'react',
  'react-ts',
  'typescript',
  'javascript',
  'json',
  'html',
  'css',
  'markdown',
  'sql',
  'yaml',
  'python',
  'shell',
  'powershell',
  'npm',
  'vite',
  'tsconfig',
  'git',
  'env',
  'docker',
  'leia-me',
  'imagem',
  'generico',
] as const;

export type TipoDeArquivo = (typeof TIPOS_DE_ARQUIVO)[number];

/** Os tipos de arquivo mais os dois de pasta (fechada e aberta). */
export const TIPOS_DE_ICONE = [...TIPOS_DE_ARQUIVO, 'pasta', 'pasta-aberta'] as const;

export type TipoDeIcone = (typeof TIPOS_DE_ICONE)[number];

const POR_NOME_EXATO: ReadonlyMap<string, TipoDeArquivo> = new Map([
  ['package.json', 'npm'],
  ['package-lock.json', 'npm'],
  ['readme.md', 'leia-me'],
  ['dockerfile', 'docker'],
  ['.gitignore', 'git'],
  ['.gitattributes', 'git'],
  ['.env', 'env'],
]);

const POR_PADRAO_DE_NOME: readonly (readonly [RegExp, TipoDeArquivo])[] = [
  [/^vite\.config\..+$/, 'vite'],
  [/^tsconfig.*\.json$/, 'tsconfig'],
  [/^docker-compose\..+$/, 'docker'],
  [/^\.env\..+$/, 'env'],
];

const POR_EXTENSAO: ReadonlyMap<string, TipoDeArquivo> = new Map([
  ['jsx', 'react'],
  ['tsx', 'react-ts'],
  ['ts', 'typescript'],
  ['mts', 'typescript'],
  ['cts', 'typescript'],
  ['js', 'javascript'],
  ['mjs', 'javascript'],
  ['cjs', 'javascript'],
  ['json', 'json'],
  ['jsonc', 'json'],
  ['html', 'html'],
  ['htm', 'html'],
  ['css', 'css'],
  ['scss', 'css'],
  ['md', 'markdown'],
  ['markdown', 'markdown'],
  ['sql', 'sql'],
  ['yml', 'yaml'],
  ['yaml', 'yaml'],
  ['py', 'python'],
  ['sh', 'shell'],
  ['bash', 'shell'],
  ['ps1', 'powershell'],
  ['psm1', 'powershell'],
  ['png', 'imagem'],
  ['jpg', 'imagem'],
  ['jpeg', 'imagem'],
  ['gif', 'imagem'],
  ['webp', 'imagem'],
  ['svg', 'imagem'],
]);

/**
 * O tipo de ícone de um arquivo pelo nome, sem diferenciar maiúsculas (Windows). Nome conhecido vale antes da
 * extensão; nome que começa com ponto e não tem outro (`.bashrc`) não tem extensão.
 */
export function tipoDoArquivo(nome: string): TipoDeArquivo {
  const minusculo = nome.toLowerCase();
  const exato = POR_NOME_EXATO.get(minusculo);
  if (exato) return exato;
  for (const [padrao, tipo] of POR_PADRAO_DE_NOME) if (padrao.test(minusculo)) return tipo;
  const ponto = minusculo.lastIndexOf('.');
  if (ponto <= 0) return 'generico';
  return POR_EXTENSAO.get(minusculo.slice(ponto + 1)) ?? 'generico';
}
