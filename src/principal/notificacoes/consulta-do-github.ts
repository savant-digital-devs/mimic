// Leitura da consulta dos avisos do GitHub (F-18, D-316, decisões 2 a 6). Puro: recebe o que o executor do `gh` devolveu
// (operação `avisos-da-conta`, com `--include`) e devolve a classificação e os eventos. R-16.8: tudo que vem do GitHub é lido
// campo a campo e validado por lista fechada; um nó inválido sai sozinho. Título, corpo, nome e login de pessoa nunca saem
// daqui (o login de quem revisou ou comentou só é comparado com o da conta).
import { branchAceita } from '../../compartilhado/contexto/contrato';
import type { TipoDeEvento } from '../../compartilhado/notificacoes';
import { DONO, LOGIN, REPOSITORIO, type RespostaDoGh } from '../github/executor-do-gh';
import { semConexao, semLogin } from '../github/pr-do-github';

/** Teto do bloco de cabeçalhos (status incluído): acima disso a resposta é descartada. */
export const TETO_DOS_CABECALHOS = 64 * 1024;

export interface RespostaHttp {
  status: number;
  /** Nomes em minúsculas; o primeiro de cada nome vale. */
  cabecalhos: ReadonlyMap<string, string>;
  corpo: string;
}

/** O status, os cabeçalhos e o corpo que `gh api --include` imprime (no 200 e também no erro); `null` se não tem essa forma. */
export function lerRespostaHttp(saida: string): RespostaHttp | null {
  const fim = /\r?\n\r?\n/.exec(saida.slice(0, TETO_DOS_CABECALHOS + 4));
  if (fim === null || fim.index > TETO_DOS_CABECALHOS) return null;
  const linhas = saida.slice(0, fim.index).split(/\r?\n/);
  const status = /^HTTP\/\d(?:\.\d)? (\d{3})(?: .*)?$/.exec(linhas[0] ?? '');
  if (status === null) return null;
  const cabecalhos = new Map<string, string>();
  for (const linha of linhas.slice(1)) {
    const separador = linha.indexOf(':');
    if (separador <= 0) return null;
    const nome = linha.slice(0, separador).trim().toLowerCase();
    if (!cabecalhos.has(nome)) cabecalhos.set(nome, linha.slice(separador + 1).trim());
  }
  return { status: Number(status[1]), cabecalhos, corpo: saida.slice(fim.index + fim[0].length) };
}

export type ResultadoDaConsulta =
  | { tipo: 'ok'; data: number; corpo: unknown }
  | { tipo: 'limite'; ate: number }
  | { tipo: 'sem-acesso' }
  | { tipo: 'sem-login' }
  | { tipo: 'sem-gh' }
  | { tipo: 'sem-rede' }
  | { tipo: 'inesperada' };

const DIAS = 'Mon|Tue|Wed|Thu|Fri|Sat|Sun';
const MESES = 'Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec';
const DATA_HTTP = new RegExp(`^(?:${DIAS}), (\\d{2}) (${MESES}) (\\d{4}) (\\d{2}):(\\d{2}):(\\d{2}) GMT$`);

/** O `Date` da resposta (IMF-fixdate, RFC 7231) em ms; `null` se ausente ou inválido. */
function dataHttp(valor: string | undefined): number | null {
  const partes = valor === undefined ? null : DATA_HTTP.exec(valor);
  if (!partes) return null;
  const [, dia, mes, ano, hora, minuto, segundo] = partes;
  const ms = Date.UTC(Number(ano), MESES.split('|').indexOf(mes as string), Number(dia), Number(hora), Number(minuto), Number(segundo));
  const conferida = new Date(ms);
  // Recusa o que o Date "conserta" (31 de fevereiro, 25 h).
  if (conferida.getUTCDate() !== Number(dia) || conferida.getUTCHours() !== Number(hora) || conferida.getUTCMinutes() !== Number(minuto) || conferida.getUTCSeconds() !== Number(segundo)) return null;
  return ms;
}

const SEGUNDOS = /^\d{1,10}$/;

function json(texto: string): unknown {
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * D-316, decisão 6: o que a consulta deu. Um 200 só vale com `Date` válido (a marca d'água depende dele) e corpo JSON; no
 * resto, os cabeçalhos dizem o limite; sem cabeçalho HTTP, as regras do leitor de PR (código e saída de erro).
 */
export function classificarConsulta(resposta: RespostaDoGh, agora: number): ResultadoDaConsulta {
  if (resposta.tipo === 'nao-encontrado') return { tipo: 'sem-gh' };
  if (resposta.tipo !== 'saiu') return { tipo: 'sem-rede' };
  const http = lerRespostaHttp(resposta.saida);
  if (http === null) {
    if (semLogin(resposta)) return { tipo: 'sem-login' };
    if (semConexao(resposta.erro)) return { tipo: 'sem-rede' };
    return { tipo: 'inesperada' };
  }
  const { status, cabecalhos } = http;
  const ateOReset = (): ResultadoDaConsulta => {
    const reset = cabecalhos.get('x-ratelimit-reset');
    return reset !== undefined && SEGUNDOS.test(reset) ? { tipo: 'limite', ate: Number(reset) * 1000 } : { tipo: 'inesperada' };
  };
  const semRestante = cabecalhos.get('x-ratelimit-remaining') === '0';
  if (status === 200) {
    const data = dataHttp(cabecalhos.get('date'));
    const corpo = json(http.corpo);
    // O limite do GraphQL vem num 200 (`errors` com RATE_LIMITED, sem `data`): sem dados aproveitáveis, espera o reset; com
    // dados, a última consulta permitida vale.
    const temDados = typeof corpo === 'object' && corpo !== null && typeof (corpo as { data?: unknown }).data === 'object' && (corpo as { data?: unknown }).data !== null;
    if (semRestante && !temDados) return ateOReset();
    return data === null || corpo === undefined ? { tipo: 'inesperada' } : { tipo: 'ok', data, corpo };
  }
  if (status === 401) return { tipo: 'sem-login' };
  const espera = cabecalhos.get('retry-after');
  if ((status === 403 || status === 429) && espera !== undefined && SEGUNDOS.test(espera)) return { tipo: 'limite', ate: agora + Number(espera) * 1000 };
  if (semRestante) return ateOReset();
  if (status === 403) return { tipo: 'sem-acesso' };
  return { tipo: 'inesperada' };
}

// ——— Eventos ———

export interface EventoDoGithub {
  tipo: TipoDeEvento;
  dono: string;
  nome: string;
  pr: number;
  id: string;
  /** Instante do evento; `null` nos que não têm data (verificações, pedido sem evento), deduplicados só pela chave. */
  quando: number | null;
}

export interface EventosDaConta {
  /** O login da conta (só em memória; nunca a disco nem a log). */
  login: string;
  eventos: EventoDoGithub[];
  /** `dono/nome#n` → branch da PR (aceita por `branchAceita`), só em memória (decisão 7). */
  branches: ReadonlyMap<string, string>;
}

const ID = /^[A-Za-z0-9_=-]{1,100}$/;
const INSTANTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const OID = /^[0-9a-f]{40}$/;
const REVIEWS: Readonly<Record<string, TipoDeEvento>> = { APPROVED: 'aprovacao', CHANGES_REQUESTED: 'mudancas-pedidas', COMMENTED: 'comentario' };
const VERIFICACOES: Readonly<Record<string, TipoDeEvento>> = { SUCCESS: 'verificacao-passou', FAILURE: 'verificacao-falhou', ERROR: 'verificacao-falhou' };

type Objeto = Record<string, unknown>;
const objeto = (valor: unknown): Objeto | null => (typeof valor === 'object' && valor !== null && !Array.isArray(valor) ? (valor as Objeto) : null);
const nos = (valor: unknown): unknown[] => {
  const lista = objeto(valor)?.nodes;
  return Array.isArray(lista) ? lista : [];
};
const id = (valor: unknown): string | null => (typeof valor === 'string' && ID.test(valor) ? valor : null);
function instante(valor: unknown): number | null {
  if (typeof valor !== 'string' || valor.length > 40 || !INSTANTE.test(valor)) return null;
  const ms = Date.parse(valor);
  return Number.isFinite(ms) ? ms : null;
}
const autor = (no: Objeto): string | null => {
  const login = objeto(no.author)?.login;
  return typeof login === 'string' ? login : null;
};

interface PrDoAviso {
  no: Objeto;
  idDaPr: string;
  dono: string;
  nome: string;
  pr: number;
}

function prDoAviso(valor: unknown): PrDoAviso | null {
  const no = objeto(valor);
  if (no === null) return null;
  const idDaPr = id(no.id);
  const repositorio = objeto(no.repository);
  const dono = objeto(repositorio?.owner)?.login;
  const nome = repositorio?.name;
  const pr = no.number;
  if (idDaPr === null || typeof dono !== 'string' || !DONO.test(dono) || typeof nome !== 'string' || !REPOSITORIO.test(nome)) return null;
  if (typeof pr !== 'number' || !Number.isSafeInteger(pr) || pr <= 0) return null;
  return { no, idDaPr, dono, nome, pr };
}

/**
 * Os eventos da resposta da consulta (o `corpo` de um `ok`). `owners` filtra (sem diferenciar caixa) as PRs minhas, as que
 * revisei e as fechadas; lista vazia não filtra; pedidos de review valem em qualquer repositório (decisão 2, R-18.3). `null`
 * quando o corpo não tem `viewer.login` válido.
 */
export function eventosDaConta(corpo: unknown, owners: readonly string[]): EventosDaConta | null {
  const dados = objeto(objeto(corpo)?.data);
  const login = objeto(dados?.viewer)?.login;
  if (dados === null || typeof login !== 'string' || !LOGIN.test(login)) return null;
  const eu = login.toLowerCase();
  const daConta = (no: Objeto): boolean => autor(no)?.toLowerCase() === eu;
  const filtro = new Set(owners.map((owner) => owner.toLowerCase()));
  const aceitaDono = (dono: string): boolean => filtro.size === 0 || filtro.has(dono.toLowerCase());

  const eventos: EventoDoGithub[] = [];
  const vistos = new Set<string>();
  const branches = new Map<string, string>();
  const emitir = (pr: PrDoAviso, tipo: TipoDeEvento, idDoEvento: string, quando: number | null): void => {
    // Os ids compostos (`<id da PR>_pedido`, `<oid>_<estado>`, `_mesclada`, `_fechada`) seguem a mesma regra dos ids do
    // GitHub (`[A-Za-z0-9_=-]{1,100}`); o que passa de 100 caracteres sai.
    if (!ID.test(idDoEvento)) return;
    const chave = `${tipo}\n${pr.dono}/${pr.nome}#${pr.pr}\n${idDoEvento}`;
    if (vistos.has(chave)) return;
    vistos.add(chave);
    eventos.push({ tipo, dono: pr.dono, nome: pr.nome, pr: pr.pr, id: idDoEvento, quando });
  };
  const lerBusca = (alias: string, filtrar: boolean): PrDoAviso[] =>
    nos(dados[alias])
      .map(prDoAviso)
      .filter((pr): pr is PrDoAviso => pr !== null && (!filtrar || aceitaDono(pr.dono)));
  const guardarBranch = (pr: PrDoAviso): void => {
    if (branchAceita(pr.no.headRefName)) branches.set(`${pr.dono}/${pr.nome}#${pr.pr}`, pr.no.headRefName);
  };
  /** `resposta`: comentário de outra pessoa depois do primeiro comentário da conta, num thread em que a conta comentou. */
  const respostas = (pr: PrDoAviso): void => {
    for (const thread of nos(pr.no.reviewThreads)) {
      const comentarios = nos(objeto(thread)?.comments).map(objeto);
      const primeiroMeu = comentarios.findIndex((c) => c !== null && daConta(c));
      if (primeiroMeu < 0) continue;
      for (const comentario of comentarios.slice(primeiroMeu + 1)) {
        if (comentario === null || daConta(comentario)) continue;
        const idDoComentario = id(comentario.id);
        const quando = instante(comentario.createdAt);
        if (idDoComentario !== null && quando !== null) emitir(pr, 'resposta', idDoComentario, quando);
      }
    }
  };

  /** O pedido foi para a conta (o login é só comparado e descartado) ou para um time; pedido a outra pessoa não conta. */
  const pedidoParaMim = (no: Objeto): boolean => {
    const revisor = objeto(no.requestedReviewer);
    if (revisor === null) return false;
    if (revisor.__typename === 'Team') return true;
    return typeof revisor.login === 'string' && revisor.login.toLowerCase() === eu;
  };
  for (const pr of lerBusca('pedidos', false)) {
    const pedidos = nos(pr.no.timelineItems)
      .map(objeto)
      .map((no) => (no === null || !pedidoParaMim(no) ? null : { id: id(no.id), quando: instante(no.createdAt) }))
      .filter((no): no is { id: string; quando: number } => no !== null && no.id !== null && no.quando !== null);
    const ultimo = pedidos.at(-1);
    if (ultimo) emitir(pr, 'pedido-de-review', ultimo.id, ultimo.quando);
    else emitir(pr, 'pedido-de-review', `${pr.idDaPr}_pedido`, null);
  }

  for (const pr of lerBusca('minhas', true)) {
    guardarBranch(pr);
    for (const valor of nos(pr.no.reviews)) {
      const review = objeto(valor);
      if (review === null || daConta(review)) continue;
      const tipo = typeof review.state === 'string' ? REVIEWS[review.state] : undefined;
      const idDoReview = id(review.id);
      const quando = instante(review.submittedAt);
      if (tipo !== undefined && idDoReview !== null && quando !== null) emitir(pr, tipo, idDoReview, quando);
    }
    respostas(pr);
    const commit = objeto(objeto(nos(pr.no.commits).at(-1))?.commit);
    const oid = commit?.oid;
    const estado = objeto(commit?.statusCheckRollup)?.state;
    const tipo = typeof estado === 'string' ? VERIFICACOES[estado] : undefined;
    if (typeof oid === 'string' && OID.test(oid) && tipo !== undefined) emitir(pr, tipo, `${oid}_${estado as string}`, null);
  }

  for (const pr of lerBusca('revisadas', true)) {
    guardarBranch(pr);
    respostas(pr);
  }

  for (const pr of lerBusca('fechadas', true)) {
    const mesclada = instante(pr.no.mergedAt);
    const fechada = instante(pr.no.closedAt);
    if (mesclada !== null) emitir(pr, 'mesclada', `${pr.idDaPr}_mesclada`, mesclada);
    else if (pr.no.state === 'CLOSED' && fechada !== null) emitir(pr, 'fechada', `${pr.idDaPr}_fechada`, fechada);
  }

  return { login, eventos, branches };
}
