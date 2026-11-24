// Inventário dos servidores de linguagem do Mimic (R-15.4, D-085): a lista fechada do que pode ser iniciado, com o comando
// de cada um. Nada aqui vem da interface nem de arquivo da pasta do projeto: um servidor só existe se está nesta lista, e a
// linha de comando é montada só com caminhos dos arquivos que acompanham o Mimic (já com o hash conferido).
//
// Para registrar um servidor novo, veja `docs/produto/planos/12-inteligencia-contrato.md`.
import { join } from 'node:path';
import type { ItemDeConfianca } from '../../compartilhado/linguagem/contrato';
import type { ProgramasDoProjeto } from '../arquivos/apoio-da-linguagem';
import type { ArquivosDaLinguagem } from '../arquivos/servidores-de-linguagem';

const MIB = 1_048_576;

export interface ContextoDoComando {
  arquivos: ArquivosDaLinguagem;
  /** Pasta real do projeto, para servidor de escopo `projeto`; `null` no compartilhado. */
  raizDoProjeto: string | null;
  /** O número maior do TypeScript do projeto, só para servidor com `usaVersaoDoTypeScript` (D-241); `null` no resto. */
  typescriptDoProjeto: number | null;
  /** A pasta do projeto é confiável (R-15.8) e o Mimic não roda como administrador; `false` no compartilhado. */
  confiavel: boolean;
  /** Os programas da pasta que a confiança libera (D-244), lidos só em projeto confiável; `null` no resto. */
  programas: ProgramasDoProjeto | null;
}

export interface DefinicaoDeServidor {
  /** Identificador fixo: é o que a interface manda em `linguagem.reiniciar`. */
  id: string;
  /** Nome mostrado na lista de servidores do arquivo (R-15.6). */
  nome: string;
  /** A origem dos problemas que o servidor publica sem dizer de onde vêm (R-15.16). */
  origem: string;
  /** Os ids de linguagem do protocolo que este servidor atende. */
  linguagens: readonly string[];
  /** `compartilhado`: um processo para todos os projetos (não depende de projeto). `projeto`: um por projeto aberto. */
  escopo: 'compartilhado' | 'projeto';
  /** Só inicia em pasta confiável (R-15.8): executa código da pasta (ESLint, Tailwind). */
  exigeConfianca: boolean;
  /**
   * A linha de comando muda com a confiança (D-244: o TypeScript do projeto, o ambiente do Python): ao conceder ou revogar, o
   * servidor encerra à força e volta com a linha de comando nova se há documento dele.
   */
  mudaComConfianca?: boolean;
  /** Só existe no projeto que tem o item (Tailwind pela dependência, ESLint pela configuração; CA-15.6). */
  soCom?: ItemDeConfianca;
  /** Caracteres que abrem a lista de sugestões (o cliente os recebe antes de o servidor iniciar). */
  gatilhosDeSugestao: readonly string[];
  /** Teto de memória da árvore de processos (R-15.5): o pico medido vezes 1,5 (D-094, item 9). */
  tetoDeMemoriaBytes: number;
  /**
   * Maior documento, em unidades UTF-16, que o servidor recebe em cada linguagem, quando é menor que o limite geral de
   * R-15.11 (D-218): acima dele o documento não é aberto neste servidor, para um arquivo grande não derrubar o processo que
   * atende todos os projetos. Sem a linguagem aqui, vale só o limite geral.
   */
  limitePorLinguagem?: Readonly<Record<string, number>>;
  /**
   * O servidor de terceiros (pasta de `linguagem/` com o hash de cada arquivo, D-226) de que a linha de comando depende: sem
   * ele no inventário conferido, o servidor fica "indisponível: arquivos do servidor não encontrados" e nada roda.
   */
  terceiro?: string;
  /** O supervisor lê a versão do TypeScript do projeto antes de montar o comando (R-15.9, D-241). */
  usaVersaoDoTypeScript?: boolean;
  /**
   * O servidor leva segundos carregando o projeto depois de pronto e avisa pelo progresso de trabalho (D-256): o cliente
   * declara `window.workDoneProgress` só para ele, e a interface vê "carregando" até o projeto carregar.
   */
  avisaCarregamento?: boolean;
  /** A linha de comando. Sempre caminho absoluto de arquivo do Mimic; nunca nada da pasta do projeto em modo restrito. */
  comando(contexto: ContextoDoComando): { executavel: string; args: string[]; ambiente?: Record<string, string> };
  /** `initializationOptions` do protocolo, montadas como o comando: só com caminhos de arquivos do Mimic. */
  opcoesDeInicio?(contexto: ContextoDoComando): unknown;
  /**
   * Resposta a `workspace/configuration` (R-15.8): lista fechada do Mimic, por seção. O Mimic nunca lê configuração de
   * servidor de arquivo da pasta (`.vscode` e semelhantes). Seção que não está na lista responde `null`.
   */
  configuracao(secao: string | undefined, contexto: ContextoDoComando | null): unknown;
}

/**
 * CSS, SCSS, LESS, HTML e JSON: o servidor próprio do Mimic sobre as bibliotecas de linguagem do VS Code
 * (`src/servidores/web`), num processo compartilhado entre os projetos. Roda sob o modelo de permissões do Node: sem
 * escrita em disco, sem processo filho, e lendo só a pasta dos próprios servidores.
 *
 * Números da prova sem janela (D-218): parado com um arquivo de cada linguagem, 45 MiB; pico de 299 MiB com um CSS de 1 MiB
 * (30 pedidos de sugestão e informação), 273 MiB com um JSON de 4,9 MiB e 127 MiB com um HTML de 1 MiB. Teto: 299 × 1,5.
 * CSS acima de 1 MiB não vai ao servidor: com 3 MiB o processo passava do limite do V8 e caía em laço até "erro".
 */
const WEB: DefinicaoDeServidor = {
  id: 'web',
  nome: 'CSS, HTML e JSON',
  origem: 'web',
  linguagens: ['css', 'scss', 'less', 'html', 'json', 'jsonc'],
  escopo: 'compartilhado',
  exigeConfianca: false,
  gatilhosDeSugestao: ['.', ':', '<', '"', "'", '=', '/', '-', '@', '#', ' '],
  tetoDeMemoriaBytes: 448 * MIB,
  limitePorLinguagem: { css: MIB, scss: MIB, less: MIB },
  comando: ({ arquivos }) => ({
    executavel: arquivos.node,
    // O teto do V8 faz o coletor trabalhar antes de o processo crescer: sem ele, um arquivo grande levava a árvore a 700 MiB.
    args: ['--max-old-space-size=256', '--permission', `--allow-fs-read=${arquivos.pasta}\\*`, arquivos.servidores.web ?? '', '--stdio'],
  }),
  configuracao: () => null,
};

/** O `tsserver.js` sem extensões que o servidor de TypeScript cria por `fork` (D-226; `src/servidores/ts/tsserver.cjs`). */
const tsserverRestrito = (arquivos: ArquivosDaLinguagem): string => join(arquivos.terceiros.ts ?? '', 'restrito', 'lib', 'tsserver.js');

/**
 * TypeScript, TSX, JavaScript e JSX em modo restrito (R-15.8, R-15.9, D-226): o `typescript-language-server` 6.0.3 com o
 * `typescript` 6.0.3 que vem com o Mimic, um processo por projeto. O servidor cria o tsserver por `fork` sem `execPath`, então
 * o tsserver roda no mesmo `node.exe` embutido, com o ambiente limpo que o supervisor montou. O que fecha a porta para o código
 * da pasta, opção por opção:
 * - `tsserver.path` absoluto para o tsserver do Mimic: com ele válido, o servidor nunca procura o `typescript` da pasta do
 *   projeto (`node_modules/typescript`, `.yarn/sdks`, `.vscode/pnpify`), que só seria tentado se o caminho dado não servisse;
 *   e os arquivos dele têm o hash conferido antes de cada sessão.
 * - o tsserver do Mimic tira do TypeScript a função de carregar módulo: nenhuma extensão do `tsconfig` carrega, nem global.
 * - `plugins` vazio: o servidor não passa `--globalPlugins` nem `--pluginProbeLocations`; e o tsserver nunca recebe
 *   `--allowLocalPluginLoads` (o servidor não tem como pedir).
 * - `disableAutomaticTypingAcquisition`: sem aquisição de tipos, o tsserver não cria o instalador que chamaria o `npm` (rede).
 * - sem `npmLocation`, sem registro (`logVerbosity: off`) e sem `TSS_DEBUG` no ambiente (o tsserver não abre porta de depuração).
 * - `workspace/configuration` responde vazio para tudo: valem as opções padrão, nada vem de `.vscode`.
 *
 * Um tsserver só por projeto (`useSyntaxServer: never`): o segundo, só de sintaxe, custava cerca de 140 MiB por projeto sem
 * ganho medido (D-228). Números da prova sem janela (D-228): projeto pequeno com 30 pedidos, pico de 309 MiB; o repositório do
 * Mimic (cerca de 600 arquivos e as dependências), pico de 1.953 MiB. Teto: 1.953 × 1,5. O tsserver fica com o teto de 3 GiB
 * do V8 (`maxTsServerMemory`, o padrão do VS Code): sem ele o limite dependeria da memória da máquina.
 *
 * TypeScript 7 (R-15.9, CA-15.26, D-241): projeto cujo TypeScript é da versão 7 (o instalado em `node_modules`, ou o
 * declarado no `package.json`; só lido, nunca executado) usa o `tsc.exe` 7.0.2 nativo que vem com o Mimic, com `--lsp
 * --stdio`. O que fecha a porta para a pasta: o executável é o de `linguagem/ts7` (hash conferido), o 7 não carrega extensões
 * de JavaScript, e a aquisição de tipos fica desligada pela configuração (`disableAutomaticTypeAcquisition`) e sem `npm` no
 * PATH limpo. Qualquer outra versão, ou sem a pasta `ts7`, usa o 6. O teto é o do 6 até a medição do 7 (D-241).
 */
const usaTs7 = ({ arquivos, typescriptDoProjeto, programas }: ContextoDoComando): boolean =>
  typescriptDoProjeto === 7 && (arquivos.terceiros.ts7 !== undefined || (programas?.tsc7 ?? null) !== null);

/**
 * Com confiança (R-15.8, R-15.9, D-244), o TypeScript do próprio projeto, quando instalado em `node_modules` e na faixa (6 ou
 * 7): o 6 pelo `tsserver.js` original dele, que carrega as extensões do `tsconfig`; o 7 pelo `tsc.exe` do pacote da
 * plataforma. Sem confiança, ou sem o instalado, o do Mimic. A aquisição de tipos continua desligada (sem `npm`, sem rede).
 */
const tsserverDoProjeto = ({ confiavel, programas, typescriptDoProjeto }: ContextoDoComando): string | null =>
  confiavel && typescriptDoProjeto === 6 ? (programas?.tsserver ?? null) : null;
const tsc7 = (contexto: ContextoDoComando): string =>
  (contexto.confiavel ? contexto.programas?.tsc7 : null) ?? join(contexto.arquivos.terceiros.ts7 ?? '', 'typescript', 'lib', 'tsc.exe');

/** Seções de configuração do TypeScript que levam `disableAutomaticTypeAcquisition` (o 7 lê de lá; o 6 ignora a chave). */
const SECOES_DO_TYPESCRIPT = new Set(['typescript', 'javascript', 'js/ts']);

const TS: DefinicaoDeServidor = {
  id: 'ts',
  nome: 'TypeScript e JavaScript',
  origem: 'ts',
  linguagens: ['typescript', 'typescriptreact', 'javascript', 'javascriptreact'],
  escopo: 'projeto',
  terceiro: 'ts',
  usaVersaoDoTypeScript: true,
  // D-256: o `typescript-language-server` e o `tsc.exe --lsp` avisam o carregamento do projeto (`$/progress`, begin e end).
  avisaCarregamento: true,
  // Sem confiança o TypeScript que roda é sempre o do Mimic: nada da pasta é executado. Com ela, o do projeto (D-244).
  exigeConfianca: false,
  mudaComConfianca: true,
  gatilhosDeSugestao: ['.', '"', "'", '/', '@', '<'],
  tetoDeMemoriaBytes: 2_930 * MIB,
  comando: (contexto) =>
    usaTs7(contexto)
      ? { executavel: tsc7(contexto), args: ['--lsp', '--stdio'] }
      : { executavel: contexto.arquivos.node, args: [join(contexto.arquivos.terceiros.ts ?? '', 'servidor', 'lib', 'cli.mjs'), '--stdio'] },
  opcoesDeInicio: (contexto) => (usaTs7(contexto) ? undefined : opcoesDoTs6(contexto)),
  configuracao: (secao) => (secao !== undefined && SECOES_DO_TYPESCRIPT.has(secao) ? { disableAutomaticTypeAcquisition: true } : null),
};

function opcoesDoTs6(contexto: ContextoDoComando): unknown {
  const { arquivos } = contexto;
  return {
    hostInfo: 'Mimic',
    disableAutomaticTypingAcquisition: true,
    maxTsServerMemory: 3_072,
    locale: 'en',
    plugins: [],
    tsserver: { path: tsserverDoProjeto(contexto) ?? tsserverRestrito(arquivos), logVerbosity: 'off', trace: 'off', useSyntaxServer: 'never' },
    // D-235: renomear troca o nome em todos os arquivos (R-15.2), sem criar apelido na importação (`soma as somar`) e sem
    // renomear o caminho de importação (seria renomear arquivo, que R-15.12 não aceita).
    preferences: { providePrefixAndSuffixTextForRename: false, allowRenameOfImportPath: false },
  };
}

/** Configuração de YAML do Mimic (R-15.8, R-15.9): sem catálogo de esquemas, sem armazém do Kubernetes, sem esquema nenhum. */
const CONFIGURACAO_DO_YAML = {
  validate: true,
  hover: true,
  completion: true,
  format: { enable: true },
  schemas: {},
  schemaStore: { enable: false, url: '' },
  kubernetesCRDStore: { enable: false, url: '' },
  yamlVersion: '1.2',
  maxItemsComputed: 5_000,
};

/**
 * YAML (R-15.3, R-15.8, D-239): o `yaml-language-server` 2.0.0 montado pelo Mimic num arquivo só (`src/servidores/yaml`),
 * num processo compartilhado entre os projetos, sob o modelo de permissões do Node como o "web": sem escrita, sem processo
 * filho, lendo só a pasta `linguagem/`. Sem rede: o cliente HTTP do pacote foi trocado no build por um que recusa tudo, e
 * todo esquema é recusado com o aviso na linha. Problemas de sintaxe (indentação, chave repetida), estrutura, informação e
 * formatar valem sem esquema. Teto provisório, o mesmo do "web", até a medição (D-239).
 */
const YAML: DefinicaoDeServidor = {
  id: 'yaml',
  nome: 'YAML',
  origem: 'yaml',
  linguagens: ['yaml'],
  escopo: 'compartilhado',
  exigeConfianca: false,
  gatilhosDeSugestao: [],
  tetoDeMemoriaBytes: 448 * MIB,
  comando: ({ arquivos }) => ({
    executavel: arquivos.node,
    args: ['--max-old-space-size=256', '--permission', `--allow-fs-read=${arquivos.pasta}\\*`, arquivos.servidores.yaml ?? '', '--stdio'],
  }),
  configuracao: (secao) => {
    if (secao === 'yaml') return CONFIGURACAO_DO_YAML;
    if (secao === 'http') return { proxy: '', proxyStrictSSL: true };
    return null;
  },
};

/**
 * Configuração do `basedpyright` (R-15.8): sem `pythonPath` e sem `venvPath` (nenhum interpretador é procurado pelo Mimic), só
 * os arquivos abertos são conferidos, e o modo de conferência é o `standard` (o padrão do `basedpyright`, `recommended`,
 * marca muito mais avisos; D-240). O arquivo de configuração do projeto (`pyrightconfig.json`, `pyproject.toml`) ainda vale.
 */
const ANALISE_DO_PYTHON = { diagnosticMode: 'openFilesOnly', typeCheckingMode: 'standard', autoSearchPaths: true, useLibraryCodeForTypes: true, logLevel: 'Error' };

/**
 * Python em modo restrito (R-15.8, D-240): o `basedpyright` 1.40.2 que vem com o Mimic, um processo por projeto, no `node.exe`
 * embutido sob o modelo de permissões do Node. O que fecha a porta para o código da pasta:
 * - sem `--allow-child-process`: o `basedpyright` executaria o `python` para achar os pacotes do ambiente; com o modelo de
 *   permissões a tentativa falha e ele segue sem eles (só a biblioteca padrão do typeshed e a pasta do projeto). O PATH limpo
 *   do supervisor também não tem `python`.
 * - leitura só de `linguagem/` e da pasta do projeto, sem escrita; `--allow-worker` porque a análise roda em linhas de execução
 *   do próprio servidor, que herdam as mesmas permissões.
 * - configuração pela lista fechada abaixo, sem caminho de interpretador.
 * Teto provisório até a medição (D-240).
 *
 * Com confiança (R-15.8, D-244) e um ambiente na raiz (`.venv` ou `venv`, com `Scripts\python.exe`): o processo ganha
 * `--allow-child-process` e a configuração `python.pythonPath` aponta para esse interpretador, que o `basedpyright` executa
 * para achar os pacotes do ambiente. Nenhum outro interpretador é procurado (o PATH limpo não tem `python`).
 */
const pythonLiberado = ({ confiavel, programas }: ContextoDoComando): string | null => (confiavel ? (programas?.python ?? null) : null);

const PYTHON: DefinicaoDeServidor = {
  id: 'python',
  nome: 'Python',
  origem: 'basedpyright',
  linguagens: ['python'],
  escopo: 'projeto',
  terceiro: 'python',
  exigeConfianca: false,
  mudaComConfianca: true,
  gatilhosDeSugestao: ['.', '"', "'", '['],
  tetoDeMemoriaBytes: 1_536 * MIB,
  comando: (contexto) => {
    const { arquivos, raizDoProjeto } = contexto;
    return {
      executavel: arquivos.node,
      args: [
        '--permission',
        `--allow-fs-read=${arquivos.pasta}\\*`,
        // As duas grafias da letra da unidade, como os servidores de D-265.
        ...leituraDaPasta(raizDoProjeto),
        '--allow-worker',
        ...(pythonLiberado(contexto) === null ? [] : ['--allow-child-process']),
        join(arquivos.terceiros.python ?? '', 'servidor', 'langserver.index.js'),
        '--stdio',
      ],
    };
  },
  configuracao: (secao, contexto) => {
    if (secao === 'basedpyright') return { analysis: ANALISE_DO_PYTHON };
    if (secao === 'basedpyright.analysis') return ANALISE_DO_PYTHON;
    if (secao === 'python') {
      const python = contexto === null ? null : pythonLiberado(contexto);
      return python === null ? {} : { pythonPath: python };
    }
    return null;
  },
};

/**
 * ESLint (R-15.3, R-15.8, D-085 item 5, D-245): o servidor próprio mínimo do Mimic (`src/servidores/eslint`), um processo por
 * projeto, só em pasta confiável e só em projeto com configuração do ESLint na raiz. Ele carrega o `eslint` instalado no
 * próprio projeto (resolvido a partir da raiz) e publica os problemas de cada documento aberto, com a regra como código e a
 * origem `eslint`. Executa a configuração e as extensões do projeto, por isso exige confiança; sem o modelo de permissões do
 * Node (as extensões leem e carregam módulos de qualquer lugar do projeto). O servidor não abre conexão nenhuma; o que a
 * configuração do projeto fizer é o risco aceito da confiança (D-089 item 12). Teto provisório, o do Python, até a medição.
 */
const ESLINT: DefinicaoDeServidor = {
  id: 'eslint',
  nome: 'ESLint',
  origem: 'eslint',
  linguagens: ['javascript', 'javascriptreact', 'typescript', 'typescriptreact'],
  escopo: 'projeto',
  exigeConfianca: true,
  soCom: 'eslint',
  gatilhosDeSugestao: [],
  tetoDeMemoriaBytes: 1_536 * MIB,
  comando: ({ arquivos }) => ({ executavel: arquivos.node, args: ['--max-old-space-size=1024', arquivos.servidores.eslint ?? '', '--stdio'] }),
  configuracao: () => null,
};

/**
 * Configuração do Tailwind pela lista fechada do Mimic (R-15.8): os padrões do servidor, sem Emmet, com a validação ligada.
 * Nada vem de `.vscode`.
 */
const CONFIGURACAO_DO_TAILWIND = { emmetCompletions: false, validate: true, hovers: true, suggestions: true, codeActions: true, showPixelEquivalents: true, rootFontSize: 16 };

/**
 * Tailwind CSS (R-15.3, R-15.8, CA-15.6, D-246): o `@tailwindcss/language-server` 0.16.0 (MIT, um arquivo feito pelo esbuild,
 * mais o ajudante do `oxide` e o vigia de arquivos nativo do Windows), um processo por projeto, só em pasta confiável e só em
 * projeto com `tailwindcss` no `package.json`. Ele carrega o Tailwind e a configuração do próprio projeto (código da pasta),
 * por isso exige confiança. Sem rede própria. Teto provisório até a medição.
 */
const TAILWIND: DefinicaoDeServidor = {
  id: 'tailwind',
  nome: 'Tailwind CSS',
  origem: 'tailwindcss',
  linguagens: ['html', 'css', 'scss', 'less', 'javascript', 'javascriptreact', 'typescript', 'typescriptreact'],
  escopo: 'projeto',
  terceiro: 'tailwind',
  exigeConfianca: true,
  soCom: 'tailwind',
  gatilhosDeSugestao: ['"', "'", '`', ' ', '.', '(', '[', ']', '!', '/', '-', ':'],
  tetoDeMemoriaBytes: 1_024 * MIB,
  comando: ({ arquivos }) => ({ executavel: arquivos.node, args: [join(arquivos.terceiros.tailwind ?? '', 'servidor', 'bin', 'tailwindcss-language-server'), '--stdio'] }),
  configuracao: (secao) => {
    if (secao === 'tailwindCSS') return CONFIGURACAO_DO_TAILWIND;
    if (secao === 'editor') return { tabSize: 2 };
    return null;
  },
};

/**
 * A pasta do projeto liberada para leitura sob o modelo de permissões do Node, nas duas grafias da letra da unidade (D-265): o
 * endereço do protocolo traz a letra minúscula (`file:///c%3A/...`), então o servidor lê por `c:\...`, e o modelo de permissões
 * diferencia `C:` de `c:`. Sem as duas, a primeira leitura da pasta do projeto é negada.
 */
function leituraDaPasta(raiz: string | null): string[] {
  if (raiz === null) return [];
  const outra = raiz.replace(/^([A-Za-z]):/, (_, letra: string) => `${letra === letra.toLowerCase() ? letra.toUpperCase() : letra.toLowerCase()}:`);
  return [...new Set([raiz, outra])].flatMap((pasta) => [`--allow-fs-read=${pasta}`, `--allow-fs-read=${pasta}\\*`]);
}

/** Validador do Dockerfile com as gravidades padrão da extensão do Docker: aviso para o que o pacote não deixa em "ignorar". */
const DIAGNOSTICOS_DO_DOCKERFILE = {
  deprecatedMaintainer: 'warning',
  directiveCasing: 'warning',
  emptyContinuationLine: 'warning',
  instructionCasing: 'warning',
  instructionCmdMultiple: 'warning',
  instructionEntrypointMultiple: 'warning',
  instructionHealthcheckMultiple: 'warning',
  instructionJSONInSingleQuotes: 'warning',
  instructionWorkdirRelative: 'warning',
};

/**
 * Dockerfile (R-15.3, R-15.8, D-265): o `dockerfile-language-server-nodejs` 0.15.0 montado num arquivo só
 * (`src/servidores/dockerfile`), num processo compartilhado entre os projetos, sob o modelo de permissões do Node como o "web" e
 * o "yaml": sem escrita, sem processo filho, lendo só a pasta `linguagem/`. Arquivos `Dockerfile`, `Dockerfile.<ambiente>`,
 * `<nome>.dockerfile` e `Containerfile`. Pico medido sem janela: 43 MiB com um arquivo; teto provisório de 448 MiB (o do "web")
 * até a medição do fim.
 */
const DOCKERFILE: DefinicaoDeServidor = {
  id: 'dockerfile',
  nome: 'Dockerfile',
  origem: 'dockerfile',
  linguagens: ['dockerfile'],
  escopo: 'compartilhado',
  exigeConfianca: false,
  gatilhosDeSugestao: ['=', ' ', '$', '-'],
  tetoDeMemoriaBytes: 448 * MIB,
  comando: ({ arquivos }) => ({
    executavel: arquivos.node,
    args: ['--max-old-space-size=256', '--permission', `--allow-fs-read=${arquivos.pasta}\\*`, arquivos.servidores.dockerfile ?? '', '--stdio'],
  }),
  configuracao: (secao) => {
    if (secao === 'docker.languageserver.diagnostics') return DIAGNOSTICOS_DO_DOCKERFILE;
    if (secao === 'docker.languageserver.formatter') return { ignoreMultilineInstructions: false };
    return null;
  },
};

/**
 * Prisma (R-15.3, R-15.8, D-265): o `@prisma/language-server` 31.13.0 (Apache-2.0) montado num arquivo só
 * (`src/servidores/prisma`), com o `.wasm` do validador dentro dele, um processo por projeto. O pacote carregaria o
 * `prisma.config.ts` do projeto (código) pelo `jiti`: o build troca o `@prisma/config` por um arquivo que sempre diz "sem
 * configuração", então nada da pasta é executado e o modo é o mesmo com ou sem confiança. Modelo de permissões do Node: lê só
 * `linguagem/` e a pasta do projeto (esquema em várias pastas, `prismaSchemaFolder`), sem escrita nem processo filho. Pico
 * medido sem janela: 62 MiB; teto provisório de 512 MiB.
 */
const PRISMA: DefinicaoDeServidor = {
  id: 'prisma',
  nome: 'Prisma',
  origem: 'prisma',
  linguagens: ['prisma'],
  escopo: 'projeto',
  exigeConfianca: false,
  gatilhosDeSugestao: ['@', '"', '.'],
  tetoDeMemoriaBytes: 512 * MIB,
  comando: ({ arquivos, raizDoProjeto }) => ({
    executavel: arquivos.node,
    args: ['--max-old-space-size=256', '--permission', `--allow-fs-read=${arquivos.pasta}\\*`, ...leituraDaPasta(raizDoProjeto), arquivos.servidores.prisma ?? '', '--stdio'],
  }),
  configuracao: (secao) => (secao === 'prisma' ? { enableDiagnostics: true } : null),
};

/**
 * GraphQL (R-15.3, R-15.8, D-265): servidor próprio do Mimic (`src/servidores/graphql`) sobre o `graphql-language-service` 6.0.1
 * e o `graphql` 16.15.0, um processo por projeto. O esquema vem dos `.graphql`, `.gql` e `.graphqls` da pasta do projeto, lidos
 * ao iniciar, e dos documentos abertos; sem esquema só a sintaxe é conferida. Não lê `graphql.config.*` nem executa nada da
 * pasta. Modelo de permissões do Node: lê só `linguagem/` e a pasta do projeto. Pico medido sem janela: 47 MiB; teto provisório
 * de 768 MiB.
 */
const GRAPHQL: DefinicaoDeServidor = {
  id: 'graphql',
  nome: 'GraphQL',
  origem: 'graphql',
  linguagens: ['graphql'],
  escopo: 'projeto',
  exigeConfianca: false,
  gatilhosDeSugestao: ['{', '(', ':', '@', '$', ' ', '&', '|', '!', '['],
  tetoDeMemoriaBytes: 768 * MIB,
  comando: ({ arquivos, raizDoProjeto }) => ({
    executavel: arquivos.node,
    args: ['--max-old-space-size=512', '--permission', `--allow-fs-read=${arquivos.pasta}\\*`, ...leituraDaPasta(raizDoProjeto), arquivos.servidores.graphql ?? '', '--stdio'],
  }),
  configuracao: () => null,
};

/**
 * Configuração do `bash-language-server` pela lista fechada do Mimic (R-15.8): sem ShellCheck e sem shfmt (executáveis da
 * máquina, que o modo restrito não executa), sem consulta ao explainshell (rede) e com a análise do projeto limitada.
 */
const CONFIGURACAO_DO_SHELL = {
  shellcheckPath: '',
  shfmt: { path: '' },
  explainshellEndpoint: '',
  backgroundAnalysisMaxFiles: 200,
  enableSourceErrorDiagnostics: false,
  includeAllWorkspaceSymbols: false,
  logLevel: 'error',
};

/**
 * Shell (R-15.3, R-15.8, D-265): o `bash-language-server` 5.8.1 montado num arquivo só (`src/servidores/bash`), com os dois
 * `.wasm` do analisador dentro dele, um processo por projeto. Sem processo filho: o ShellCheck (problemas), o shfmt (formatar) e
 * a consulta ao `man` (documentação de comandos) não rodam. Ficam sugestões de variáveis, funções e comandos, ir para a
 * definição, referências, renomear e símbolos do documento. `--liftoff-only`: o compilador completo do WebAssembly levava o
 * processo a 573 MiB só para abrir o analisador (1,4 MB); com ele, 65 MiB. Teto provisório de 512 MiB.
 */
const BASH: DefinicaoDeServidor = {
  id: 'bash',
  nome: 'Shell',
  origem: 'bash',
  linguagens: ['shellscript'],
  escopo: 'projeto',
  exigeConfianca: false,
  gatilhosDeSugestao: ['$', '{', '-'],
  tetoDeMemoriaBytes: 512 * MIB,
  comando: ({ arquivos, raizDoProjeto }) => ({
    executavel: arquivos.node,
    args: ['--max-old-space-size=256', '--liftoff-only', '--permission', `--allow-fs-read=${arquivos.pasta}\\*`, ...leituraDaPasta(raizDoProjeto), arquivos.servidores.bash ?? '', '--stdio'],
  }),
  configuracao: (secao) => (secao === 'bashIde' ? CONFIGURACAO_DO_SHELL : null),
};

/**
 * PowerShell fica só com realce (D-242, D-247): o PowerShellEditorServices roda no `pwsh` da máquina, que executa os perfis e
 * os módulos que o usuário tiver, e as decisões não dizem onde guardar o pacote baixado; a matriz de canários ainda não mostrou
 * que pode mais.
 */
export const SERVIDORES: readonly DefinicaoDeServidor[] = [WEB, TS, YAML, PYTHON, ESLINT, TAILWIND, DOCKERFILE, PRISMA, GRAPHQL, BASH];
