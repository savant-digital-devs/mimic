// Do que o ClickUp responde para o que o painel mostra (R-16.3, R-16.8, R-16.12). A resposta é conteúdo não confiável: cada
// campo é lido por um leitor tolerante — ausente, nulo, de outro tipo ou desconhecido não é erro (CA-D.19), só não aparece —
// e sai como texto com limite. Nada de fora é repassado como veio: nenhum endereço (os anexos e as imagens ficam só com nome
// e tamanho), nenhuma cor (o estado vira uma das quatro marcas do Mimic), nenhum e-mail (R-16.8). Puro: sem rede e sem disco.
//
// Os nomes dos campos são os da API v2 do ClickUp como documentada; a conferência com o serviço real é a lacuna declarada de
// F-16 e está listada na D-209.
import {
  identificadorValido,
  LIMITE_DA_DESCRICAO,
  LIMITE_DE_ITENS,
  LIMITE_DE_NOME,
  LIMITE_DE_TITULO,
  LIMITE_DO_COMENTARIO,
  type ComentarioDaTask,
  type EstadoDaTaskNoClickUp,
  type MarcaDeEstado,
  type Prioridade,
  type TaskDoPainel,
} from '../../compartilhado/contexto/contrato';

type Objeto = Record<string, unknown>;

export const objeto = (valor: unknown): Objeto | null => (typeof valor === 'object' && valor !== null && !Array.isArray(valor) ? (valor as Objeto) : null);
export const lista = (valor: unknown, limite: number = LIMITE_DE_ITENS): unknown[] => (Array.isArray(valor) ? valor.slice(0, limite) : []);

/** Caracteres de controle (menos quebra de linha e tabulação) e de direção de texto: saem de todo texto vindo de fora. */
// As faixas vão por número, para o arquivo-fonte não carregar caractere invisível: controles C0 e C1 (sem 9, 10 e 13),
// marcas de direção (0x200E, 0x200F), embutimentos e sobreposições (0x202A a 0x202E) e isolamentos (0x2066 a 0x2069).
const FAIXAS_INVISIVEIS: ReadonlyArray<readonly [number, number]> = [
  [0x00, 0x08],
  [0x0b, 0x0c],
  [0x0e, 0x1f],
  [0x7f, 0x9f],
  [0x200e, 0x200f],
  [0x202a, 0x202e],
  [0x2066, 0x2069],
];
const hex = (n: number): string => `\\u${n.toString(16).padStart(4, '0')}`;
const INVISIVEIS = new RegExp(`[${FAIXAS_INVISIVEIS.map(([de, ate]) => `${hex(de)}-${hex(ate)}`).join('')}]`, 'g');

/** Texto de fora: só texto, sem controle, cortado no limite. O que não é texto nem número vira vazio. */
export function texto(valor: unknown, limite: number): string {
  const bruto = typeof valor === 'string' ? valor : typeof valor === 'number' && Number.isFinite(valor) ? String(valor) : '';
  return bruto.replace(INVISIVEIS, '').slice(0, limite);
}

/** Texto de uma linha só (nomes, títulos): quebras e tabulações viram espaço. */
export function linha(valor: unknown, limite: number = LIMITE_DE_NOME): string {
  return texto(valor, limite * 2).replace(/\s+/g, ' ').trim().slice(0, limite);
}

const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g;

/**
 * Nome de pessoa (R-16.8: e-mails não são exibidos): quando o nome de usuário é um e-mail, fica só o que vem antes do arroba.
 * O campo `email` da resposta nunca é lido.
 */
export function nomeDePessoa(valor: unknown): string {
  const nome = linha(valor);
  return nome.replace(EMAIL, (email) => email.slice(0, email.indexOf('@')));
}

/** Instante em milissegundos: o ClickUp manda texto de dígitos ("1731598200000"); aceita também número. */
export function instante(valor: unknown): number | null {
  const n = typeof valor === 'number' ? valor : typeof valor === 'string' && /^\d{1,16}$/.test(valor) ? Number(valor) : Number.NaN;
  // Entre 2000 e 2100: fora disso o valor não é uma data de task.
  return Number.isFinite(n) && n >= 946_684_800_000 && n <= 4_102_444_800_000 ? Math.floor(n) : null;
}

/** As quatro marcas do Mimic a partir do tipo do estado no ClickUp (`open`, `custom`, `done`, `closed`); a cor é ignorada. */
function estadoDe(valor: unknown): EstadoDaTaskNoClickUp {
  const o = objeto(valor);
  const tipo = typeof o?.type === 'string' ? o.type : '';
  const marca: MarcaDeEstado = tipo === 'closed' ? 'fechado' : tipo === 'done' ? 'concluido' : tipo === 'open' || tipo === '' ? 'aberto' : 'andamento';
  return { nome: linha(o?.status), marca };
}

const PRIORIDADES: Readonly<Record<string, Prioridade>> = { urgent: 'urgente', high: 'alta', normal: 'normal', low: 'baixa' };

function prioridadeDe(valor: unknown): Prioridade | null {
  const nome = objeto(valor)?.priority;
  return typeof nome === 'string' ? (PRIORIDADES[nome.toLowerCase()] ?? null) : null;
}

/** Sprint no ClickUp é uma lista dentro de uma pasta de sprints; a task não diz qual das listas dela é o sprint. Vale o nome. */
const PARECE_SPRINT = /^sprint\b/i;

function nomes(valor: unknown): string[] {
  return lista(valor)
    .map((item) => nomeDePessoa(objeto(item)?.username))
    .filter((nome) => nome !== '');
}

/** O valor de um campo personalizado, como texto; `null` para o que não tem valor ou não pode ser mostrado. */
function valorDoCampo(campo: Objeto): string | { data: number } | null {
  const valor = campo.value;
  if (valor === undefined || valor === null || valor === '') return null;
  const tipo = typeof campo.type === 'string' ? campo.type : '';
  const opcoes = lista(objeto(campo.type_config)?.options).map(objeto);
  const nomeDaOpcao = (o: Objeto | null | undefined): string => linha(o?.name ?? o?.label);
  switch (tipo) {
    // R-16.8: e-mails não são exibidos.
    case 'email':
      return null;
    case 'checkbox':
      return valor === true || valor === 'true' ? 'sim' : 'não';
    case 'date': {
      const quando = instante(valor);
      return quando === null ? null : { data: quando };
    }
    case 'drop_down': {
      // O valor é a posição da opção (número) ou o identificador dela.
      const escolhida = opcoes.find((o) => o !== null && (o.orderindex === valor || o.id === valor));
      return nomeDaOpcao(escolhida) || null;
    }
    case 'labels': {
      const ids = new Set(lista(valor));
      const escolhidas = opcoes.filter((o) => o !== null && ids.has(o.id)).map(nomeDaOpcao);
      return escolhidas.filter((n) => n !== '').join(', ') || null;
    }
    case 'users':
      return nomes(valor).join(', ') || null;
    case 'tasks':
    case 'list_relationship':
      return (
        lista(valor)
          .map((item) => linha(objeto(item)?.name))
          .filter((n) => n !== '')
          .join(', ') || null
      );
    case 'location':
      return linha(objeto(valor)?.formatted_address, LIMITE_DE_TITULO) || null;
    case 'automatic_progress':
    case 'manual_progress': {
      const percentual = Number(objeto(valor)?.percent_complete ?? objeto(valor)?.current);
      return Number.isFinite(percentual) ? `${Math.round(percentual)}%` : null;
    }
    default:
      // Texto, número, moeda, telefone, endereço, nota, fórmula e o que vier de novo: só o que já é texto ou número.
      if (typeof valor === 'string' || typeof valor === 'number') return linha(valor, LIMITE_DE_TITULO).replace(EMAIL, '') || null;
      return typeof valor === 'boolean' ? (valor ? 'sim' : 'não') : null;
  }
}


/** Monta a task do painel a partir da resposta de `task`. `null` quando a resposta não é uma task (sem identificador). */
export function taskDaResposta(corpo: unknown, agora: number): Omit<TaskDoPainel, 'workspace' | 'comentarios' | 'maisComentarios'> | null {
  const t = objeto(corpo);
  if (!t || !identificadorValido(t.id)) return null;
  const estado = estadoDe(t.status);
  const prazo = instante(t.due_date);
  const listaDaTask = linha(objeto(t.list)?.name);
  const locais = [listaDaTask, ...lista(t.locations).map((l) => linha(objeto(l)?.name))].filter((n) => n !== '');
  return {
    id: t.id,
    titulo: linha(t.name, LIMITE_DE_TITULO),
    estado,
    prioridade: prioridadeDe(t.priority),
    responsaveis: nomes(t.assignees),
    criadaEm: instante(t.date_created),
    atualizadaEm: instante(t.date_updated),
    inicio: instante(t.start_date),
    prazo,
    fechadaEm: instante(t.date_closed) ?? instante(t.date_done),
    vencida: prazo !== null && prazo < agora && estado.marca !== 'concluido' && estado.marca !== 'fechado',
    lista: listaDaTask || null,
    sprint: locais.find((n) => PARECE_SPRINT.test(n)) ?? null,
    // O Markdown da descrição (pedido por `include_markdown_description`); sem ele, o texto puro.
    descricao: texto(typeof t.markdown_description === 'string' ? t.markdown_description : (t.text_content ?? t.description), LIMITE_DA_DESCRICAO),
    listasDeVerificacao: lista(t.checklists)
      .map(objeto)
      .map((c) => ({
        nome: linha(c?.name),
        itens: lista(c?.items)
          .map(objeto)
          .map((i) => ({ nome: linha(i?.name, LIMITE_DE_TITULO), feito: i?.resolved === true }))
          .filter((i) => i.nome !== ''),
      }))
      .filter((c) => c.nome !== '' || c.itens.length > 0),
    subtarefas: lista(t.subtasks)
      .map(objeto)
      .flatMap((s) => (s && identificadorValido(s.id) ? [{ id: s.id, titulo: linha(s.name, LIMITE_DE_TITULO), estado: estadoDe(s.status) }] : [])),
    campos: lista(t.custom_fields)
      .map(objeto)
      .flatMap((c) => {
        const nome = linha(c?.name);
        const valor = c ? valorDoCampo(c) : null;
        if (nome === '' || valor === null) return [];
        return [typeof valor === 'string' ? { nome, valor: valor.slice(0, LIMITE_DE_TITULO), data: null } : { nome, valor: '', data: valor.data }];
      }),
    anexos: lista(t.attachments)
      .map(objeto)
      .flatMap((a) => {
        const nome = linha(a?.title ?? a?.name);
        const tamanho = Number(a?.size);
        return nome === '' ? [] : [{ nome, tamanho: Number.isFinite(tamanho) && tamanho >= 0 ? Math.floor(tamanho) : null }];
      }),
  };
}

/** O identificador do workspace da task (`team_id`), para achar o nome dele na lista de workspaces. */
export function workspaceDaTask(corpo: unknown): string | null {
  const id = objeto(corpo)?.team_id ?? objeto(objeto(corpo)?.team)?.id;
  return typeof id === 'string' || typeof id === 'number' ? String(id).slice(0, 32) : null;
}

/** Os nomes dos workspaces da resposta de `workspaces`, por identificador. Os membros (com e-mail) nem são lidos. */
export function workspacesDaResposta(corpo: unknown): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const item of lista(objeto(corpo)?.teams)) {
    const w = objeto(item);
    const id = typeof w?.id === 'string' || typeof w?.id === 'number' ? String(w.id) : '';
    const nome = linha(w?.name);
    if (id !== '' && nome !== '') mapa.set(id, nome);
  }
  return mapa;
}

/** O nome da conta da resposta de `usuario` ("Conectado como <nome>"); `null` quando a resposta não é a de um usuário. */
export function contaDaResposta(corpo: unknown): { nome: string | null } | null {
  const u = objeto(objeto(corpo)?.user);
  if (!u || (typeof u.id !== 'number' && typeof u.id !== 'string')) return null;
  return { nome: nomeDePessoa(u.username) || null };
}

export interface PaginaDeComentarios {
  comentarios: ComentarioDaTask[];
  /** O mais antigo da página, para pedir a seguinte; `null` quando a página não permite continuar. */
  cursor: { quando: number; id: string } | null;
  /** Quantos vieram (a página cheia tem 25: pode haver mais). */
  recebidos: number;
}

export const TAMANHO_DA_PAGINA_DE_COMENTARIOS = 25;

/** Uma página de comentários. Imagem e anexo dentro do comentário ficam só no texto (`comment_text`), sem endereço. */
export function comentariosDaResposta(corpo: unknown): PaginaDeComentarios {
  const itens = lista(objeto(corpo)?.comments, TAMANHO_DA_PAGINA_DE_COMENTARIOS * 4).map(objeto);
  const comentarios: ComentarioDaTask[] = [];
  let cursor: PaginaDeComentarios['cursor'] = null;
  for (const c of itens) {
    if (!c) continue;
    const quando = instante(c.date);
    const id = typeof c.id === 'string' || typeof c.id === 'number' ? String(c.id) : '';
    if (quando !== null && /^[A-Za-z0-9_-]{1,64}$/.test(id)) cursor = { quando, id };
    comentarios.push({ autor: nomeDePessoa(objeto(c.user)?.username), quando, texto: texto(c.comment_text, LIMITE_DO_COMENTARIO) });
  }
  return { comentarios, cursor, recebidos: itens.length };
}
