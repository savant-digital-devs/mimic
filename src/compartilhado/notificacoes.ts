// Notificações (F-18, D-316). Puro: sem Node, sem DOM e sem zod (a interface importa daqui, D-139).

/** Os eventos de PR que viram aviso (D-316, decisões 2 a 4). */
export type TipoDeEvento =
  | 'pedido-de-review'
  | 'mudancas-pedidas'
  | 'verificacao-falhou'
  | 'resposta'
  | 'aprovacao'
  | 'comentario'
  | 'verificacao-passou'
  | 'mesclada'
  | 'fechada';

/** D-316, decisão 8: o rótulo do aviso agrupado é o do tipo de maior prioridade, nesta ordem. */
export const PRIORIDADE_DOS_EVENTOS: readonly TipoDeEvento[] = [
  'pedido-de-review',
  'mudancas-pedidas',
  'verificacao-falhou',
  'resposta',
  'aprovacao',
  'comentario',
  'verificacao-passou',
  'mesclada',
  'fechada',
];

/** Um aviso como a interface o recebe (D-316): `tipo` dos de GitHub é o rótulo da decisão 8 (o de maior prioridade). */
export interface AvisoNaLista {
  id: string;
  tipo: TipoDeEvento | 'versao' | 'agente';
  /** Só nos de GitHub: quantos eventos de cada tipo o aviso agrupa. */
  contagens: Partial<Record<TipoDeEvento, number>>;
  /** O projeto do aviso: o do terminal (agente) ou o do workspace em que o de GitHub caiu; `null` fora disso. */
  projeto: string | null;
  /** `dono/nome` nos de GitHub. */
  repositorio: string | null;
  pr: number | null;
  versao: string | null;
  /** Instante (ms) do aviso, para a ordem e o "há quanto tempo". */
  quando: number;
  lido: boolean;
}

export type CodigoDoErroDaConta = 'sem-gh' | 'sem-login' | 'sem-acesso' | 'limite';

export interface GrupoDeAvisos {
  id: string;
  tipo: 'workspace' | 'outros' | 'mimic';
  rotulo: string;
  /** Do mais recente ao mais antigo. */
  avisos: AvisoNaLista[];
}

/** O que o sino mostra (D-316): pronto no principal; a interface só manda ids de volta. */
export interface VisaoDasNotificacoes {
  naoLidos: number;
  /** Alguma conta ainda não teve a primeira resposta e não há aviso nenhum. */
  buscando: boolean;
  /** Uma linha por conta com erro; `chave` é opaca (nunca a pasta da conta). */
  erros: { chave: string; codigo: CodigoDoErroDaConta; login: string | null; perfil: string | null; ate: number | null }[];
  /** As contas que acabaram de passar pela linha de base (só em memória, decisão 5). */
  linhasDeBase: { login: string; data: number }[];
  grupos: GrupoDeAvisos[];
}

/** Para onde o clique num aviso leva (D-316, decisão 7). */
export type DestinoDoAviso =
  | { tipo: 'terminal'; workspaceId: string; projetoId: string; terminalId: string }
  | { tipo: 'terminal-fechado' }
  | { tipo: 'pr-no-projeto'; workspaceId: string; projetoId: string }
  | { tipo: 'navegador'; aberto: boolean }
  | { tipo: 'configuracoes' }
  | { tipo: 'nao-encontrado' };
