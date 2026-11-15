// O painel de contexto (F-16): as formas que o principal monta e a interface desenha, as regras do identificador da task
// (R-16.1, D-090) e os tetos de cada campo. Puro: sem Node, sem DOM e sem zod (D-139) — os esquemas dos canais
// (`canais-contexto.ts`) conferem estes tipos com `satisfies`. Tudo o que vem do ClickUp e do GitHub chega aqui já como texto
// com limite (R-16.8): nenhum endereço, nenhuma cor, nenhum HTML, nenhum e-mail atravessa a fronteira.

// ——— Identificador da task (R-16.1) ———

/** Os modelos prontos de "Task na branch" (R-07.3): o padrão da D-090 e "nenhum" (só vínculo manual). */
export const MODELOS_DE_TASK = ['tipo-identificador', 'nenhum'] as const;
export type ModeloDeTask = (typeof MODELOS_DE_TASK)[number];
export const MODELO_PADRAO: ModeloDeTask = 'tipo-identificador';

/**
 * Lista fechada do identificador de task (R-16.1): letras minúsculas e dígitos, de 7 a 12. É o que o ClickUp usa nos
 * identificadores próprios (`86ajvrv2w`); identificador personalizado (`ABC-123`) fica fora da v1.
 */
const IDENTIFICADOR = /^[a-z0-9]{7,12}$/;

export function identificadorValido(texto: unknown): texto is string {
  return typeof texto === 'string' && IDENTIFICADOR.test(texto);
}

/** D-090: depois do tipo, a sequência inicial de 7 a 12 letras minúsculas e dígitos, seguida do fim do nome ou de um hífen. */
const TIPO_IDENTIFICADOR = /^(?:feature|feat|fix|hotfix|incident)\/([a-z0-9]{7,12})(?:-|$)/;

/** O identificador que o modelo acha no nome da branch, ou `null`. Só texto: nada sai para a rede aqui. */
export function identificadorNaBranch(branch: string | null, modelo: ModeloDeTask): string | null {
  if (branch === null || modelo === 'nenhum') return null;
  return TIPO_IDENTIFICADOR.exec(branch)?.[1] ?? null;
}

/** Teto do que a pessoa cola no campo de vincular (um endereço do ClickUp cabe com folga). */
export const LIMITE_DO_VINCULO_COLADO = 500;

/**
 * O identificador do que foi colado em "Vincular task" (R-16.1): o próprio identificador, ou um endereço de
 * `app.clickup.com`, do qual só o identificador é usado (`https://app.clickup.com/t/86ajvrv2w`, com ou sem o número do
 * workspace no meio). Qualquer outro host (inclusive `app.clickup.com.outro.com`), outro esquema, porta, usuário ou caminho
 * que não seja o de uma task: `null`.
 */
export function identificadorDoColado(colado: string): string | null {
  const texto = colado.trim();
  if (texto.length === 0 || texto.length > LIMITE_DO_VINCULO_COLADO) return null;
  if (identificadorValido(texto)) return texto;
  // À mão, sem `URL`: o que não tiver exatamente esta forma é recusado, sem normalização que possa esconder outro host.
  const achado = /^https:\/\/app\.clickup\.com\/t\/(?:\d{1,20}\/)?([a-z0-9]{7,12})\/?(?:[?#][\x21-\x7e]*)?$/.exec(texto);
  return achado ? achado[1]! : null;
}

/**
 * Nome de branch que o Mimic aceita mandar ao `gh` e usar como chave de vínculo (CA-16.11): lista fechada de caracteres, sem
 * começar por hífen, sem `..`, até 200 caracteres. Fora disso a branch não tem task nem PR.
 */
export const LIMITE_DA_BRANCH_NO_CONTEXTO = 200;
export function branchAceita(branch: unknown): branch is string {
  return typeof branch === 'string' && branch.length <= LIMITE_DA_BRANCH_NO_CONTEXTO && /^[A-Za-z0-9_][A-Za-z0-9._/+@-]*$/.test(branch) && !branch.includes('..');
}

// ——— Tetos (R-16.8: todo campo é texto com limite) ———

export const LIMITE_DE_NOME = 200;
export const LIMITE_DE_TITULO = 500;
export const LIMITE_DA_DESCRICAO = 100_000;
export const LIMITE_DO_COMENTARIO = 10_000;
export const LIMITE_DE_ITENS = 200;
/** Comentários guardados por task: o que os pedidos de uma atualização trazem (R-16.5: 6 pedidos por atualização). */
export const LIMITE_DE_COMENTARIOS = 100;
export const LIMITE_DE_ARQUIVOS = 300;
/** R-16.12: comentários e arquivos aparecem em lotes de 30, com "Mostrar mais". */
export const LOTE_DO_PAINEL = 30;

/** R-16.2: a largura do painel, em px. O mínimo é o mesmo até onde ele encolhe sozinho (R-06.5). */
export const LARGURA_MINIMA_DO_PAINEL = 280;
export const LARGURA_MAXIMA_DO_PAINEL = 520;
export const LARGURA_DO_PAINEL = 318;

/** R-16.5: a atualização automática, só com projeto ativo, janela visível e painel aberto. */
export const INTERVALO_DE_ATUALIZACAO_MS = 120_000;
/** R-16.11: o chip mostra no máximo 24 caracteres. */
export const LIMITE_DO_CHIP = 24;

// ——— Task ———

/** R-16.12: as quatro marcas próprias do Mimic; a cor que vem de fora nunca é usada. */
export const MARCAS_DE_ESTADO = ['aberto', 'andamento', 'concluido', 'fechado'] as const;
export type MarcaDeEstado = (typeof MARCAS_DE_ESTADO)[number];

export interface EstadoDaTaskNoClickUp {
  /** O nome do estado como está no ClickUp ("em desenvolvimento"), texto puro. */
  nome: string;
  marca: MarcaDeEstado;
}

export const PRIORIDADES = ['urgente', 'alta', 'normal', 'baixa'] as const;
export type Prioridade = (typeof PRIORIDADES)[number];

export interface ComentarioDaTask {
  autor: string;
  /** Milissegundos desde 1970, ou `null` quando o ClickUp não informa. */
  quando: number | null;
  texto: string;
}

export interface TaskDoPainel {
  id: string;
  titulo: string;
  estado: EstadoDaTaskNoClickUp;
  prioridade: Prioridade | null;
  responsaveis: string[];
  criadaEm: number | null;
  atualizadaEm: number | null;
  inicio: number | null;
  prazo: number | null;
  fechadaEm: number | null;
  /** O prazo já passou e a task não está concluída nem fechada (R-16.12: "vencida"). */
  vencida: boolean;
  workspace: string | null;
  lista: string | null;
  sprint: string | null;
  /** Markdown, desenhado no perfil externo (R-15.10). */
  descricao: string;
  listasDeVerificacao: { nome: string; itens: { nome: string; feito: boolean }[] }[];
  subtarefas: { id: string; titulo: string; estado: EstadoDaTaskNoClickUp }[];
  /** `data` no lugar de `valor` quando o campo é uma data (a interface a formata no fuso da máquina). */
  campos: { nome: string; valor: string; data: number | null }[];
  anexos: { nome: string; tamanho: number | null }[];
  /** Do mais recente ao mais antigo (R-16.3). */
  comentarios: ComentarioDaTask[];
  /** Há comentários mais antigos que os pedidos desta atualização não trouxeram. */
  maisComentarios: boolean;
}

export const MOTIVOS_DA_TASK = ['sem-conexao', 'token-recusado', 'nao-encontrada', 'limite', 'demorou', 'inesperada'] as const;
export type MotivoDaTask = (typeof MOTIVOS_DA_TASK)[number];

export interface TaskNoContexto {
  /** O identificador em pauta, ou `null` (sem vínculo: "Vincular task"). */
  id: string | null;
  /** De onde veio: do modelo da branch ou do vínculo manual desta branch. */
  origem: 'modelo' | 'manual' | null;
  /** Não há token guardado: "Informe seu token do ClickUp para ver a task". */
  semToken: boolean;
  carregando: boolean;
  conteudo: TaskDoPainel | null;
  /** Quando o conteúdo foi lido, em milissegundos ("atualizado há X"). */
  atualizadoEm: number | null;
  /** A última tentativa falhou. Com `conteudo`, vira a faixa "Não foi possível atualizar". */
  erro: MotivoDaTask | null;
  /** Com o limite do ClickUp atingido: até quando esperar, em milissegundos (contagem regressiva, botões desabilitados). */
  esperarAte: number | null;
}

// ——— PR ———

export const ESTADOS_DA_PR = ['aberta', 'rascunho', 'mesclada', 'fechada'] as const;
export type EstadoDaPr = (typeof ESTADOS_DA_PR)[number];

export const ESTADOS_DA_REVISAO = ['aprovou', 'pediu-mudancas', 'comentou', 'pendente', 'dispensada'] as const;
export type EstadoDaRevisao = (typeof ESTADOS_DA_REVISAO)[number];

export const ESTADOS_DA_VERIFICACAO = ['passou', 'falhou', 'andamento', 'pendente', 'pulada', 'neutra'] as const;
export type EstadoDaVerificacao = (typeof ESTADOS_DA_VERIFICACAO)[number];

export const DECISOES_DA_REVISAO = ['aprovada', 'mudancas-pedidas', 'revisao-pendente'] as const;
export type DecisaoDaRevisao = (typeof DECISOES_DA_REVISAO)[number];

/** Por que o arquivo da PR não abre aqui: não existe na pasta do projeto, ou fica fora dela (R-16.12). */
export const MOTIVOS_DO_ARQUIVO = ['nao-existe', 'fora-do-projeto'] as const;
export type MotivoDoArquivo = (typeof MOTIVOS_DO_ARQUIVO)[number];

export interface ArquivoDaPr {
  /** O caminho como o GitHub o escreve (com `/`), só para mostrar. */
  caminho: string;
  adicoes: number;
  remocoes: number;
  /**
   * O relativo dentro do projeto (com `\`), já validado e confinado pelo principal, quando o arquivo existe localmente; é o
   * que o clique abre. `null`: sem aparência de link, com `motivo`.
   */
  relativo: string | null;
  motivo: MotivoDoArquivo | null;
}

export interface ItemDaConversa {
  tipo: 'comentario' | 'revisao';
  autor: string;
  quando: number | null;
  texto: string;
  /** Só na revisão. */
  estado: EstadoDaRevisao | null;
}

export interface ComentarioDeRevisao {
  autor: string;
  quando: number | null;
  texto: string;
  arquivo: string;
  linha: number | null;
  resolvido: boolean;
}

export interface PrDoPainel {
  numero: number;
  titulo: string;
  estado: EstadoDaPr;
  /** Branch de destino e de origem. */
  base: string;
  cabeca: string;
  autor: string;
  decisao: DecisaoDaRevisao | null;
  revisores: { nome: string; estado: EstadoDaRevisao }[];
  verificacoes: { nome: string; estado: EstadoDaVerificacao }[];
  totalDeArquivos: number;
  adicoes: number;
  remocoes: number;
  arquivos: ArquivoDaPr[];
  /** Comentários gerais e resumos de revisão, em ordem de tempo (R-16.12). */
  conversa: ItemDaConversa[];
  comentariosDeRevisao: ComentarioDeRevisao[];
}

/** Por que não há PR a mostrar, cada um com o seu texto (R-16.7, R-16.9). */
export const SITUACOES_DA_PR = ['ok', 'sem-branch', 'sem-remoto', 'host-nao-permitido', 'sem-gh', 'sem-login', 'sem-pr'] as const;
export type SituacaoDaPr = (typeof SITUACOES_DA_PR)[number];

export const MOTIVOS_DA_PR = ['sem-conexao', 'demorou', 'inesperada'] as const;
export type MotivoDaPr = (typeof MOTIVOS_DA_PR)[number];

export interface PrNoContexto {
  /** `null` enquanto a PR ainda não foi procurada nesta branch. */
  situacao: SituacaoDaPr | null;
  /** Número e estado para o chip e para o rótulo da aba, mesmo antes do conteúdo completo. */
  numero: number | null;
  carregando: boolean;
  conteudo: PrDoPainel | null;
  atualizadoEm: number | null;
  erro: MotivoDaPr | null;
}

// ——— O contexto de um projeto ———

export interface ContextoDoProjeto {
  projetoId: string;
  /** O projeto tem repositório git lido (R-16.11: projeto sem git não tem chip). */
  comGit: boolean;
  /** A branch atual quando é uma que o painel aceita; `null` em HEAD destacado, rebase, nome fora da lista fechada. */
  branch: string | null;
  /** O nome para os textos "Nenhuma task ligada à branch <nome>" (a branch, ou o hash curto do HEAD destacado). */
  nomeDaBranch: string | null;
  modelo: ModeloDeTask;
  task: TaskNoContexto;
  pr: PrNoContexto;
}

/** O evento `contexto.mudou`: `contexto` nulo quando o projeto deixou de ser acompanhado (fechado, indisponível). */
export interface MudancaDoContexto {
  projetoId: string;
  contexto: ContextoDoProjeto | null;
}

// ——— Token do ClickUp (R-16.6) ———

/** O que a interface sabe do token: se existe e o nome da conta. O token nunca volta (D-086). */
export interface EstadoDoClickUp {
  temToken: boolean;
  conta: string | null;
  /** O token guardado foi recusado pelo ClickUp: nenhum pedido sai até ele ser trocado (CA-16.5). */
  recusado: boolean;
}

export const LIMITE_DO_TOKEN = 200;

/** Tira espaços e quebras do que foi colado (R-16.6: "espaços removidos ao colar"). */
export function limparToken(colado: string): string {
  return colado.replace(/\s+/gu, '');
}

/** Formato do token pessoal do ClickUp (`pk_<número>_<letras e dígitos>`), conferido antes de enviar (R-16.6). */
export function formatoDeTokenValido(token: string): boolean {
  return token.length <= LIMITE_DO_TOKEN && /^pk_[0-9]{1,20}_[A-Za-z0-9]{16,128}$/.test(token);
}

export const RESULTADOS_DO_TOKEN = ['guardado', 'formato', 'recusado', 'sem-conexao', 'limite', 'demorou', 'inesperada', 'sem-protecao', 'falha-ao-guardar'] as const;
export type ResultadoDoToken = (typeof RESULTADOS_DO_TOKEN)[number];

// ——— Chip (R-16.2, R-16.11) ———

/** `#412`. */
export const numeroDaPr = (numero: number): string => `#${numero}`;

/** Corta em `limite` caracteres visíveis, com reticências no lugar do último. */
export function cortarEm(texto: string, limite: number): string {
  const pontos = [...texto];
  return pontos.length <= limite ? texto : `${pontos.slice(0, limite - 1).join('')}…`;
}
