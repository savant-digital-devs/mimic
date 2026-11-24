// Contrato puro da inteligência de linguagem (F-15; fatia 13): só tipos, constantes e funções de texto, sem Node, sem DOM e
// sem zod, porque a interface importa daqui (D-139). Os esquemas dos canais ficam em `compartilhado/canais-linguagem.ts`, que
// confere estes tipos (`satisfies`). O desenho inteiro está em `docs/produto/planos/12-inteligencia-contrato.md`.
//
// A interface nunca manda nem recebe caminho absoluto (R-15.15, D-050): todo documento é nomeado por um endereço
// `mimic-doc://<projeto>/<pasta>/<relativo>`, e só o principal o traduz para o `file://` que os servidores entendem.

/**
 * Os estados de um servidor de linguagem (R-15.5, R-15.6). `parado` é o servidor que ainda não foi preciso ou encerrou por
 * ociosidade. `carregando` (D-256) é o servidor que já atende pedidos mas ainda carrega o projeto (o TypeScript leva de 10
 * a 15 s num projeto grande): as respostas esperam o fim da carga, e a barra mostra o estado.
 */
export const ESTADOS_DO_SERVIDOR = ['parado', 'iniciando', 'carregando', 'pronto', 'reiniciando', 'erro', 'parado-por-memoria', 'indisponivel'] as const;
export type EstadoDoServidor = (typeof ESTADOS_DO_SERVIDOR)[number];

/**
 * Por que um servidor está `indisponivel` (lista fechada, R-15.6): os arquivos dele ou o `node.exe` embutido não estão no
 * lugar (`ausente`) ou não têm o hash do inventário (`integridade`); ou o servidor executa código da pasta e o projeto está
 * em modo restrito (`modo-restrito`, R-15.8: ESLint, Tailwind e o TypeScript do projeto, a partir da fatia 16). As próximas
 * fatias acrescentam os seus (PowerShell 7 não encontrado).
 */
export const MOTIVOS_DE_INDISPONIVEL = ['ausente', 'integridade', 'modo-restrito'] as const;
export type MotivoDeIndisponivel = (typeof MOTIVOS_DE_INDISPONIVEL)[number];

/** Um servidor de linguagem como a interface o vê: nunca caminho, PID nem linha de comando. */
export interface ServidorDeLinguagem {
  /** Identificador fixo do servidor no inventário do Mimic (`web`, por exemplo). */
  id: string;
  /** Nome mostrado na lista de servidores do arquivo. */
  nome: string;
  /** Os ids de linguagem do protocolo que o servidor atende (`css`, `html`, `json`…). */
  linguagens: string[];
  estado: EstadoDoServidor;
  motivo: MotivoDeIndisponivel | null;
  /** O servidor foi reiniciado uma vez por passar do teto de memória (R-15.5): a interface mostra o aviso. */
  reiniciadoPorMemoria: boolean;
}

/** O estado da inteligência de um projeto: os servidores que o atendem e se a pasta está em modo restrito (R-15.8). */
export interface EstadoDaLinguagem {
  projetoId: string;
  servidores: ServidorDeLinguagem[];
  /**
   * A pasta está em modo restrito: nada dela é executado (R-15.8). Sem confiança concedida (ou com o Mimic iniciado como
   * administrador), todo projeto é restrito; a barra de status mostra o estado à parte e ele nunca some (R-03.13).
   */
  restrito: boolean;
  /**
   * O que a pasta tem e só roda com confiança (R-15.8, CA-D.5; D-243): é o que a faixa do modo restrito nomeia. Vazio ou
   * ausente, a faixa não aparece. Detectado só lendo arquivos da pasta; nada é executado para saber.
   */
  pedemConfianca?: ItemDeConfianca[];
}

/** O que só roda em pasta confiável (R-15.8): ESLint, Tailwind, o TypeScript do próprio projeto e o ambiente do Python. */
export const ITENS_DE_CONFIANCA = ['eslint', 'tailwind', 'typescript', 'python'] as const;
export type ItemDeConfianca = (typeof ITENS_DE_CONFIANCA)[number];

/** Uma mensagem do protocolo (JSON-RPC, sem cabeçalho) do principal para o cliente do projeto. */
export interface MensagemDeLinguagem {
  projetoId: string;
  mensagem: string;
}

/**
 * Maior documento com inteligência, em unidades UTF-16: o tamanho até onde o arquivo abre editável (R-03.5, R-15.11). Texto
 * maior não é enviado aos servidores.
 */
export const LIMITE_DO_DOCUMENTO = 5 * 1_048_576;
/** Maior mensagem do protocolo que atravessa o canal, em caracteres: o documento inteiro com o escape do JSON, e folga. */
export const LIMITE_DA_MENSAGEM = LIMITE_DO_DOCUMENTO * 2 + 65_536;

/** Tempos de R-15.7, num lugar só para o principal e para o cliente da interface. */
export const PRAZO_DE_INICIO_MS = 10_000;
export const PRAZO_DO_PEDIDO_MS = 5_000;
export const PRAZO_DO_PEDIDO_LONGO_MS = 30_000;
export const PRAZO_DE_ENCERRAMENTO_MS = 3_000;

const ESQUEMA = 'mimic-doc://';
/** O que o principal põe no lugar de um endereço que cai fora do projeto (R-15.14): a interface nunca vê o caminho. */
export const ENDERECO_FORA_DO_PROJETO = 'mimic-fora:';

/** O endereço de um documento do projeto no canal de linguagem. O relativo usa `\`, como o de `editor.abrir`. */
export function enderecoDoDocumento(projetoId: string, pastaId: string, relativo: string): string {
  const partes = relativo.split(/[\\/]/).filter((parte) => parte !== '');
  return `${ESQUEMA}${encodeURIComponent(projetoId)}/${encodeURIComponent(pastaId)}/${partes.map(encodeURIComponent).join('/')}`;
}

/** O inverso de `enderecoDoDocumento`; `null` se o texto não é um endereço de documento bem formado. */
export function lerEnderecoDoDocumento(endereco: unknown): { projetoId: string; pastaId: string; relativo: string } | null {
  if (typeof endereco !== 'string' || !endereco.startsWith(ESQUEMA) || endereco.length > 8_192) return null;
  const partes = endereco.slice(ESQUEMA.length).split('/');
  if (partes.length < 3) return null;
  try {
    const [projetoId, pastaId, ...resto] = partes.map((parte) => decodeURIComponent(parte)) as [string, string, ...string[]];
    // Um trecho com barra depois de decodificado sairia da pasta por dentro do nome: recusado aqui, antes do confinamento.
    if (projetoId === '' || pastaId === '' || resto.some((parte) => parte === '' || /[\\/]/.test(parte))) return null;
    return { projetoId, pastaId, relativo: resto.join('\\') };
  } catch {
    return null;
  }
}

/**
 * O id de linguagem do protocolo para o arquivo, pela extensão; `null` quando não há inteligência para ele nesta entrega
 * (R-15.3). É o que decide quais servidores atendem a aba. YAML e Python entraram na fatia 15; Dockerfile, Prisma, GraphQL,
 * Markdown e shell, depois dela (D-265); PowerShell não tem. Os ids de TypeScript e JavaScript são os do protocolo
 * (`typescriptreact` para TSX, `javascriptreact` para JSX): é por eles que o servidor escolhe como ler o arquivo.
 */
const POR_EXTENSAO: Readonly<Record<string, string>> = {
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  tsx: 'typescriptreact',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'javascriptreact',
  css: 'css',
  scss: 'scss',
  less: 'less',
  html: 'html',
  htm: 'html',
  json: 'json',
  jsonc: 'jsonc',
  // Fatia 15 (D-239, D-240). PowerShell fica sem servidor, só com realce (D-242).
  yaml: 'yaml',
  yml: 'yaml',
  py: 'python',
  pyi: 'python',
  // D-265.
  dockerfile: 'dockerfile',
  prisma: 'prisma',
  graphql: 'graphql',
  gql: 'graphql',
  graphqls: 'graphql',
  md: 'markdown',
  markdown: 'markdown',
  sh: 'shellscript',
  bash: 'shellscript',
};

/** `Dockerfile`, `Containerfile` e `Dockerfile.<ambiente>` (um trecho só depois do ponto); `<nome>.dockerfile` vale pela extensão. */
const NOME_DE_DOCKERFILE = /^(dockerfile(.[^.]+)?|containerfile)$/i;

export const ehNomeDeDockerfile = (nomeDoArquivo: string): boolean => NOME_DE_DOCKERFILE.test(nomeDoArquivo);

export function linguagemDoProtocolo(nomeDoArquivo: string): string | null {
  if (ehNomeDeDockerfile(nomeDoArquivo)) return 'dockerfile';
  const ponto = nomeDoArquivo.lastIndexOf('.');
  if (ponto < 0) return null;
  return POR_EXTENSAO[nomeDoArquivo.slice(ponto + 1).toLowerCase()] ?? null;
}

/**
 * A pasta virtual somente leitura das bibliotecas do Mimic (R-15.14, R-15.15, D-230): as declarações que acompanham o Mimic
 * (as `lib*.d.ts` do TypeScript embutido). A interface só vê `mimic-lib://<relativo>`, nunca o caminho, e o texto vem pelo
 * pedido `mimic/biblioteca`. É também o id da pasta nas abas dessas bibliotecas.
 */
export const PASTA_DAS_BIBLIOTECAS = ':biblioteca';
const ESQUEMA_DAS_BIBLIOTECAS = 'mimic-lib://';

export function enderecoDaBiblioteca(relativo: string): string {
  return `${ESQUEMA_DAS_BIBLIOTECAS}${relativo.split(/[\\/]/).filter((parte) => parte !== '').map(encodeURIComponent).join('/')}`;
}

/** O relativo (com `\`) de um endereço de biblioteca; `null` se não é um bem formado. */
export function lerEnderecoDaBiblioteca(endereco: unknown): string | null {
  if (typeof endereco !== 'string' || !endereco.startsWith(ESQUEMA_DAS_BIBLIOTECAS) || endereco.length > 4_096) return null;
  try {
    const partes = endereco.slice(ESQUEMA_DAS_BIBLIOTECAS.length).split('/').map((parte) => decodeURIComponent(parte));
    if (partes.some((parte) => parte === '' || parte === '.' || parte === '..' || /[\\/:]/.test(parte))) return null;
    return partes.join('\\');
  } catch {
    return null;
  }
}

/**
 * Destino de navegação fora do projeto e fora das bibliotecas (R-15.14, D-230): `mimic-fora:` seguido do caminho, só para a
 * mensagem "A definição fica fora do projeto: <caminho>". A interface nunca o usa como endereço; nos demais pedidos o
 * principal manda só `mimic-fora:`.
 */
export function caminhoForaDoProjeto(endereco: string): string | null {
  if (!endereco.startsWith(ENDERECO_FORA_DO_PROJETO)) return null;
  const resto = endereco.slice(ENDERECO_FORA_DO_PROJETO.length);
  try {
    return decodeURIComponent(resto);
  } catch {
    return resto;
  }
}

/** Posição e faixa do protocolo (linha e unidade UTF-16, a partir de 0). */
export interface PosicaoDoProtocolo {
  line: number;
  character: number;
}
export interface FaixaDoProtocolo {
  start: PosicaoDoProtocolo;
  end: PosicaoDoProtocolo;
}

/** Um destino de navegação ou uma referência como a interface recebe (D-231): o endereço já traduzido e, nas referências, o trecho da linha. */
export interface LocalDoProtocolo {
  uri: string;
  range: FaixaDoProtocolo;
  /** A linha do local, cortada; só nas referências. */
  trecho?: string;
}

/** Uma edição de texto conferida pelo aplicador (R-15.12): faixas ordenadas e sem sobreposição. */
export interface EdicaoDoPlano {
  range: FaixaDoProtocolo;
  newText: string;
}

/** Por que uma edição pedida pelo servidor foi recusada inteira (R-15.12, CA-15.12). */
export type MotivoDaRecusa = 'fora-do-projeto' | 'operacao-de-arquivo' | 'formato';

/**
 * Uma alteração em vários arquivos já conferida pelo aplicador do principal (R-15.12, D-232): só edições de texto em
 * documentos do projeto (`mimic-doc://`), cada arquivo uma vez. Se há recusa, a interface não aplica nada e lista as recusas;
 * `exibicao` é o que a mensagem mostra do destino recusado.
 */
export interface PlanoDeEdicao {
  arquivos: { uri: string; edicoes: EdicaoDoPlano[] }[];
  recusas: { motivo: MotivoDaRecusa; exibicao: string }[];
}

/** Uma correção rápida (R-15.2, R-15.19): o título do servidor (texto, R-15.10) e a edição já conferida. */
export interface CorrecaoDoProtocolo {
  title: string;
  kind: string | null;
  isPreferred: boolean;
  plano: PlanoDeEdicao;
}

/** Códigos de erro próprios do intermediário nas respostas da interface (D-233). */
export const ERRO_USA_PRETTIER = -32_901;

/** Os tipos de correção que a interface pode pedir em `textDocument/codeAction` (D-233). */
export const TIPOS_DE_CORRECAO = ['quickfix', 'source.organizeImports'] as const;

/** Do pior para o melhor: a barra de status mostra o pior estado entre os servidores do arquivo (R-15.6). */
const GRAVIDADE: Readonly<Record<EstadoDoServidor, number>> = {
  erro: 6,
  'parado-por-memoria': 5,
  indisponivel: 4,
  reiniciando: 4,
  iniciando: 3,
  // Acima de `parado`: um servidor parado ao lado (o ESLint que ainda não subiu) não esconde o carregamento do TypeScript.
  carregando: 2,
  parado: 1,
  pronto: 0,
};

/** O pior estado da lista; `null` com a lista vazia (arquivo sem servidor). */
export function piorEstado(estados: readonly EstadoDoServidor[]): EstadoDoServidor | null {
  let pior: EstadoDoServidor | null = null;
  for (const estado of estados) if (pior === null || GRAVIDADE[estado] > GRAVIDADE[pior]) pior = estado;
  return pior;
}

/** Estados de onde o servidor não volta sozinho (só por "Reiniciar" ou pela confiança). */
const FORA_DE_CENA: ReadonlySet<EstadoDoServidor> = new Set(['erro', 'parado-por-memoria', 'indisponivel']);

/**
 * O estado que decide os pedidos da pessoa no arquivo (D-257): sugestões, ir para definição, renomear, correções. É o pior
 * entre os servidores que estão de pé ou a caminho; um servidor fora de cena (o ESLint em modo restrito ou parado com erro)
 * não segura o que os outros atendem, porque o intermediário só pede a quem está pronto. Sem nenhum de pé, o pior de todos.
 * A barra de status continua mostrando o pior de todos (`piorEstado`, R-15.6).
 */
export function estadoParaPedidos(estados: readonly EstadoDoServidor[]): EstadoDoServidor | null {
  const dePe = estados.filter((estado) => !FORA_DE_CENA.has(estado));
  return piorEstado(dePe.length > 0 ? dePe : estados);
}
