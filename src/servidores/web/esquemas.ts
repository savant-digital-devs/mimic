// Esquemas embutidos do servidor de JSON (R-15.3: `package.json` e `tsconfig.json`). Escritos à mão, com os campos de uso
// comum: o Mimic não busca esquema na rede (R-15.9), então nada daqui vem do catálogo público. Campo que o esquema não conhece
// não é acusado (`additionalProperties` fica aberto): o esquema marca valor inválido, não nome desconhecido (D-217).

type Esquema = Record<string, unknown>;

const texto = (description: string): Esquema => ({ type: 'string', description });
const logico = (description: string): Esquema => ({ type: 'boolean', description });
const mapaDeTextos = (description: string): Esquema => ({ type: 'object', description, additionalProperties: { type: 'string' } });
const listaDeTextos = (description: string): Esquema => ({ type: 'array', description, items: { type: 'string' } });
const escolha = (description: string, valores: readonly string[]): Esquema => ({
  description,
  // Os valores do TypeScript não diferenciam maiúsculas: a lista orienta a sugestão e o padrão confere sem olhar a caixa
  // (o prefixo `(?i)` é a forma que o serviço de JSON do VS Code entende).
  anyOf: [{ enum: [...valores] }, { type: 'string', pattern: `(?i)^(${valores.join('|')})$` }],
});

export const ESQUEMA_DO_PACKAGE: Esquema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'package.json',
  type: 'object',
  properties: {
    name: { type: 'string', description: 'Nome do pacote.', maxLength: 214, pattern: '^(?:@[a-z0-9-~][a-z0-9-._~]*/)?[a-z0-9-~][a-z0-9-._~]*$' },
    version: texto('Versão do pacote (semver).'),
    description: texto('Descrição do pacote.'),
    keywords: listaDeTextos('Palavras-chave.'),
    homepage: texto('Endereço da página do projeto.'),
    license: texto('Licença (identificador SPDX).'),
    private: logico('Com `true`, o npm recusa publicar o pacote.'),
    type: { enum: ['commonjs', 'module'], description: 'Como os arquivos `.js` são interpretados.' },
    main: texto('Ponto de entrada do pacote.'),
    module: texto('Ponto de entrada em módulos ES.'),
    types: texto('Arquivo de declarações de tipos.'),
    typings: texto('Arquivo de declarações de tipos.'),
    browser: { type: ['string', 'object'], description: 'Ponto de entrada para o navegador.' },
    bin: { type: ['string', 'object'], description: 'Executáveis instalados pelo pacote.', additionalProperties: { type: 'string' } },
    files: listaDeTextos('Arquivos incluídos na publicação.'),
    exports: { type: ['string', 'object', 'array', 'null'], description: 'Pontos de entrada públicos do pacote.' },
    imports: { type: 'object', description: 'Apelidos de importação internos (começam por `#`).' },
    scripts: mapaDeTextos('Comandos rodados por `npm run`.'),
    dependencies: mapaDeTextos('Dependências de produção.'),
    devDependencies: mapaDeTextos('Dependências de desenvolvimento.'),
    peerDependencies: mapaDeTextos('Dependências que quem instala o pacote precisa fornecer.'),
    optionalDependencies: mapaDeTextos('Dependências opcionais.'),
    bundleDependencies: { type: ['array', 'boolean'], description: 'Dependências empacotadas junto.', items: { type: 'string' } },
    overrides: { type: 'object', description: 'Versões forçadas de dependências indiretas.' },
    engines: mapaDeTextos('Versões aceitas do Node e do npm.'),
    os: listaDeTextos('Sistemas operacionais aceitos.'),
    cpu: listaDeTextos('Arquiteturas aceitas.'),
    workspaces: { type: ['array', 'object'], description: 'Pastas dos pacotes do espaço de trabalho.', items: { type: 'string' } },
    packageManager: texto('Gerenciador de pacotes esperado, com a versão.'),
    sideEffects: { type: ['boolean', 'array'], description: 'Arquivos com efeito colateral ao importar.', items: { type: 'string' } },
    author: { type: ['string', 'object'], description: 'Autor do pacote.' },
    contributors: { type: 'array', description: 'Quem contribuiu com o pacote.' },
    repository: { type: ['string', 'object'], description: 'Repositório do código.' },
    bugs: { type: ['string', 'object'], description: 'Onde relatar problemas.' },
    funding: { type: ['string', 'object', 'array'], description: 'Como financiar o projeto.' },
    publishConfig: { type: 'object', description: 'Configuração usada só ao publicar.' },
  },
};

const ALVOS = ['ES3', 'ES5', 'ES6', 'ES2015', 'ES2016', 'ES2017', 'ES2018', 'ES2019', 'ES2020', 'ES2021', 'ES2022', 'ES2023', 'ES2024', 'ESNext'];
const MODULOS = ['None', 'CommonJS', 'AMD', 'UMD', 'System', 'ES6', 'ES2015', 'ES2020', 'ES2022', 'ESNext', 'Node16', 'Node18', 'Node20', 'NodeNext', 'Preserve'];
const RESOLUCOES = ['Classic', 'Node', 'Node10', 'Node16', 'NodeNext', 'Bundler'];
const JSX = ['preserve', 'react', 'react-jsx', 'react-jsxdev', 'react-native'];

/** As opções lógicas do compilador mais usadas, com a descrição que a informação ao passar o mouse mostra. */
const OPCOES_LOGICAS: Record<string, string> = {
  strict: 'Liga todas as verificações estritas.',
  noImplicitAny: 'Acusa expressão e declaração com tipo `any` implícito.',
  strictNullChecks: 'Trata `null` e `undefined` como tipos próprios.',
  strictFunctionTypes: 'Confere os parâmetros de função de forma estrita.',
  strictBindCallApply: 'Confere os argumentos de `bind`, `call` e `apply`.',
  strictPropertyInitialization: 'Acusa propriedade de classe não iniciada no construtor.',
  noImplicitThis: 'Acusa `this` com tipo `any` implícito.',
  useUnknownInCatchVariables: 'A variável do `catch` passa a ser `unknown`.',
  alwaysStrict: 'Analisa em modo estrito e emite "use strict".',
  noUnusedLocals: 'Acusa variável local não usada.',
  noUnusedParameters: 'Acusa parâmetro não usado.',
  exactOptionalPropertyTypes: 'Propriedade opcional não aceita `undefined` explícito.',
  noImplicitReturns: 'Acusa caminho de função sem `return`.',
  noFallthroughCasesInSwitch: 'Acusa `case` que cai no seguinte.',
  noUncheckedIndexedAccess: 'Acesso por índice inclui `undefined` no tipo.',
  noImplicitOverride: 'Exige `override` em membro que sobrescreve.',
  noPropertyAccessFromIndexSignature: 'Exige colchetes para chave vinda de assinatura de índice.',
  allowJs: 'Aceita arquivos JavaScript no programa.',
  checkJs: 'Confere os tipos dos arquivos JavaScript.',
  declaration: 'Gera os arquivos `.d.ts`.',
  declarationMap: 'Gera mapas para os arquivos `.d.ts`.',
  emitDeclarationOnly: 'Emite só os arquivos `.d.ts`.',
  sourceMap: 'Gera os mapas de código-fonte.',
  inlineSourceMap: 'Embute o mapa no arquivo gerado.',
  inlineSources: 'Embute o código-fonte no mapa.',
  noEmit: 'Não emite arquivos.',
  noEmitOnError: 'Não emite quando há erro.',
  removeComments: 'Tira os comentários do que é emitido.',
  importHelpers: 'Importa os auxiliares de `tslib`.',
  downlevelIteration: 'Emite iteração compatível com alvos antigos.',
  isolatedModules: 'Cada arquivo pode ser transpilado sozinho.',
  verbatimModuleSyntax: 'Importações e exportações saem como foram escritas.',
  esModuleInterop: 'Facilita importar módulos CommonJS.',
  allowSyntheticDefaultImports: 'Aceita importação padrão de módulo sem exportação padrão.',
  forceConsistentCasingInFileNames: 'Exige a mesma caixa nos nomes de arquivo importados.',
  resolveJsonModule: 'Permite importar arquivos `.json`.',
  allowImportingTsExtensions: 'Permite importar com extensão `.ts`.',
  skipLibCheck: 'Não confere os arquivos `.d.ts`.',
  skipDefaultLibCheck: 'Não confere os `.d.ts` da biblioteca padrão.',
  composite: 'Habilita o projeto como referência de outro.',
  incremental: 'Guarda informação para a próxima compilação.',
  experimentalDecorators: 'Habilita os decoradores experimentais.',
  emitDecoratorMetadata: 'Emite metadados de tipo para os decoradores.',
  useDefineForClassFields: 'Emite campos de classe pelo padrão do ECMAScript.',
  preserveSymlinks: 'Não resolve os links simbólicos para o caminho real.',
  allowUnreachableCode: 'Não acusa código inalcançável.',
  allowUnusedLabels: 'Não acusa rótulo não usado.',
};

const OPCOES_DO_COMPILADOR: Esquema = {
  type: 'object',
  description: 'Opções do compilador.',
  properties: {
    ...Object.fromEntries(Object.entries(OPCOES_LOGICAS).map(([nome, descricao]) => [nome, logico(descricao)])),
    target: escolha('Versão do ECMAScript do código emitido.', ALVOS),
    module: escolha('Sistema de módulos do código emitido.', MODULOS),
    moduleResolution: escolha('Como os módulos importados são encontrados.', RESOLUCOES),
    moduleDetection: escolha('Como decidir se um arquivo é módulo.', ['auto', 'legacy', 'force']),
    jsx: escolha('Como o JSX é emitido.', JSX),
    jsxImportSource: texto('Módulo de onde vêm as funções do JSX.'),
    lib: listaDeTextos('Bibliotecas de declarações incluídas.'),
    types: listaDeTextos('Pacotes de tipos incluídos sem importação.'),
    typeRoots: listaDeTextos('Pastas onde procurar pacotes de tipos.'),
    outDir: texto('Pasta dos arquivos emitidos.'),
    outFile: texto('Arquivo único de saída.'),
    rootDir: texto('Pasta raiz dos arquivos de entrada.'),
    rootDirs: listaDeTextos('Pastas tratadas como uma raiz só.'),
    baseUrl: texto('Pasta base das importações não relativas.'),
    declarationDir: texto('Pasta dos arquivos `.d.ts`.'),
    tsBuildInfoFile: texto('Arquivo da compilação incremental.'),
    paths: { type: 'object', description: 'Apelidos de importação.', additionalProperties: { type: 'array', items: { type: 'string' } } },
    plugins: { type: 'array', description: 'Extensões do serviço de linguagem.', items: { type: 'object' } },
    newLine: escolha('Quebra de linha dos arquivos emitidos.', ['crlf', 'lf']),
  },
};

export const ESQUEMA_DO_TSCONFIG: Esquema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  title: 'tsconfig.json',
  type: 'object',
  properties: {
    compilerOptions: OPCOES_DO_COMPILADOR,
    extends: { type: ['string', 'array'], description: 'Configuração da qual esta herda.', items: { type: 'string' } },
    files: listaDeTextos('Arquivos incluídos, um a um.'),
    include: listaDeTextos('Padrões dos arquivos incluídos.'),
    exclude: listaDeTextos('Padrões dos arquivos deixados de fora.'),
    references: { type: 'array', description: 'Projetos referenciados.', items: { type: 'object', properties: { path: texto('Caminho do projeto referenciado.') }, required: ['path'] } },
    compileOnSave: logico('Compila ao salvar (para editores que suportam).'),
    watchOptions: { type: 'object', description: 'Opções da observação de arquivos.' },
    typeAcquisition: { type: 'object', description: 'Aquisição automática de tipos.' },
  },
};

/**
 * O serviço de JSON trata `description` como texto simples (as crases apareceriam escapadas) e `markdownDescription` como
 * Markdown: cada descrição com crases ganha as duas formas.
 */
function comMarkdown(esquema: unknown): unknown {
  if (Array.isArray(esquema)) return esquema.map(comMarkdown);
  if (esquema === null || typeof esquema !== 'object') return esquema;
  const saida: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(esquema)) {
    if (chave === 'description' && typeof valor === 'string' && valor.includes('`')) {
      saida.description = valor.replaceAll('`', '');
      saida.markdownDescription = valor;
    } else saida[chave] = comMarkdown(valor);
  }
  return saida;
}

/** Os esquemas embutidos, na forma que o serviço de JSON recebe em `configure`. */
export const ESQUEMAS_EMBUTIDOS = [
  { uri: 'mimic-esquema://package', fileMatch: ['package.json'], schema: comMarkdown(ESQUEMA_DO_PACKAGE) as Esquema },
  { uri: 'mimic-esquema://tsconfig', fileMatch: ['tsconfig.json', 'tsconfig.*.json', 'tsconfig-*.json', 'jsconfig.json', 'jsconfig.*.json'], schema: comMarkdown(ESQUEMA_DO_TSCONFIG) as Esquema },
];

/** Arquivos `.json` que aceitam comentário e vírgula sobrando, como o próprio TypeScript os lê. */
export const ACEITA_COMENTARIO = /(^|[\\/])(tsconfig|jsconfig)([.-][^\\/]*)?\.json$/i;
