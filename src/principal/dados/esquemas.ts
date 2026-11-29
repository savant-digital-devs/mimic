import { win32 } from 'node:path';
import { z } from 'zod';
import {
  branchAceita,
  identificadorValido,
  LARGURA_MAXIMA_DO_PAINEL,
  LARGURA_MINIMA_DO_PAINEL,
  MODELO_PADRAO,
  MODELOS_DE_TASK,
  type ModeloDeTask,
} from '../../compartilhado/contexto/contrato';
import { PRIORIDADE_DOS_EVENTOS, type TipoDeEvento } from '../../compartilhado/notificacoes';
import { FONTE_MAXIMA, FONTE_MINIMA, FONTE_PADRAO, type IconesEscolhidos } from '../../compartilhado/editor/contrato';
import { TIPOS_DE_ICONE, type TipoDeIcone } from '../../compartilhado/icones/tipos-de-arquivo';
import { CORES_DE_PROJETO } from '../../compartilhado/projetos/cores';
import { menorNumeroLivre } from '../../compartilhado/terminais/aba';
import { ICONE_PADRAO_DO_WORKSPACE, ICONES_DE_WORKSPACE, MAXIMO_DE_WORKSPACES_GUARDADOS } from '../../compartilhado/workspaces';
import {
  DIVISORIA_MAXIMA,
  DIVISORIA_MINIMA,
  INTERFACE_PADRAO,
  LARGURA_MAXIMA_DA_ARVORE,
  LARGURA_MINIMA_DA_ARVORE,
  TEMAS_DO_PROJETO,
  type InterfaceDoProjeto,
} from '../../compartilhado/projetos/interface-do-projeto';

// Esquemas dos arquivos do Mimic. Dados vindos do disco são hostis até prova em contrário: cada campo inválido volta ao seu
// padrão (`.catch`) e os demais ficam; elementos de lista sem conserto são descartados. Campo desconhecido é preservado
// (`looseObject`), para que uma versão mais nova do Mimic não perca o que a antiga não entende.

/** Lista que descarta o elemento inválido em vez de reprovar a lista inteira. */
function listaTolerante<S extends z.ZodType>(item: S) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((lista) =>
      lista.flatMap((elemento) => {
        const lido = item.safeParse(elemento);
        return lido.success ? [lido.data as z.output<S>] : [];
      }),
    );
}

const identificador = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/** Caminho absoluto do Windows que não seja a raiz de uma unidade (`C:\`, `\\servidor\compartilhamento\`). */
const caminhoDePasta = z
  .string()
  .min(1)
  .max(4096)
  .refine((caminho) => {
    if (caminho.includes('\0') || !win32.isAbsolute(caminho)) return false;
    const normalizado = win32.normalize(caminho);
    return win32.parse(normalizado).root !== normalizado;
  });

/** D-107: chave canônica da última verificação disponível da pasta; ausente ou inválida, `null`. Só no arquivo, nunca no log. */
const ultimaChave = z
  .string()
  .min(1)
  .max(32767)
  .refine((chave) => !chave.includes('\0'))
  .nullable()
  .catch(null);

// Estado de interface do projeto (tipo e padrões em `compartilhado/projetos/interface-do-projeto.ts`, que fica sem zod porque
// a interface importa de lá: D-139). Cada campo inválido volta ao seu padrão e os demais ficam.
const ARVORE_PADRAO = INTERFACE_PADRAO.arvore;

const EsquemaArvore = z
  .looseObject({
    editor: z.boolean().catch(ARVORE_PADRAO.editor),
    terminal: z.boolean().catch(ARVORE_PADRAO.terminal),
    dividir: z.boolean().catch(ARVORE_PADRAO.dividir),
  })
  .catch(() => ({ ...ARVORE_PADRAO }));

/** Campo desconhecido é preservado em tempo de execução (como no resto de `projetos.json`); o tipo é só o conhecido. */
export const EsquemaInterfaceDoProjeto: z.ZodType<InterfaceDoProjeto> = z
  .looseObject({
    visao: z.enum(['editor', 'terminal', 'dividir']).catch(INTERFACE_PADRAO.visao),
    arvore: EsquemaArvore,
    divisoria: z.number().min(DIVISORIA_MINIMA).max(DIVISORIA_MAXIMA).nullable().catch(null),
    // R-02.13 e CA-D.3: fora de 160 a 480, quebrado ou de outro tipo, volta ao padrão (`null`, os 214 px).
    larguraDaArvore: z.number().int().min(LARGURA_MINIMA_DA_ARVORE).max(LARGURA_MAXIMA_DA_ARVORE).nullable().catch(null),
    // R-16.2 e CA-D.3: painel aberto ou fechado e a largura dele, de 280 a 520; valor hostil volta ao padrão.
    painelAberto: z.boolean().catch(false),
    larguraDoPainel: z.number().int().min(LARGURA_MINIMA_DO_PAINEL).max(LARGURA_MAXIMA_DO_PAINEL).nullable().catch(null),
    // D-292: tema desconhecido ou hostil volta ao padrão (ausente).
    tema: z.enum(TEMAS_DO_PROJETO).optional().catch(undefined),
  })
  .catch(() => ({ ...INTERFACE_PADRAO, arvore: { ...ARVORE_PADRAO } }));

/**
 * R-15.8 (D-243): a confiança concedida à pasta, guardada só aqui, nos dados do Mimic: a chave canônica (caminho real) da pasta
 * no momento da concessão e a data. Vale só enquanto a pasta verificada tiver a mesma chave (nunca herdada de pasta-mãe nem
 * levada a outra pasta por "Localizar"). Ausente ou inválida: não confiável. Sem campo novo obrigatório, o formato continua 4.
 */
const Confianca = z.strictObject({
  chave: z
    .string()
    .min(1)
    .max(32767)
    .refine((chave) => !chave.includes('\0')),
  desde: z.iso.datetime(),
});

const Pasta = z.looseObject({ id: identificador, caminho: caminhoDePasta, ultimaChave, confianca: Confianca.optional().catch(undefined) });

/** Teto de vínculos guardados por projeto: além disso os mais antigos (os primeiros do mapa) saem. */
export const LIMITE_DE_VINCULOS = 500;

export interface TaskDoProjeto {
  modelo: ModeloDeTask;
  /** Por branch: o identificador vinculado à mão, ou `null` quando a pessoa desvinculou a branch (a task do modelo não volta). */
  vinculos: Record<string, string | null>;
}

/**
 * "Task na branch" (R-16.1, R-07.3): o modelo escolhido e os vínculos manuais por branch. Chave que não é nome de branch
 * aceito e valor que não é identificador válido (lista fechada de caracteres e tamanho) são descartados sem erro.
 */
const EsquemaTaskDoProjeto: z.ZodType<TaskDoProjeto> = z
  .looseObject({
    modelo: z.enum(MODELOS_DE_TASK).catch(MODELO_PADRAO),
    vinculos: z
      .record(z.string(), z.unknown())
      .catch({})
      .transform((mapa) => {
        const validos: Record<string, string | null> = {};
        for (const [branch, id] of Object.entries(mapa).slice(-LIMITE_DE_VINCULOS)) if (branchAceita(branch) && (id === null || identificadorValido(id))) validos[branch] = id;
        return validos;
      }),
  })
  .catch(() => ({ modelo: MODELO_PADRAO, vinculos: {} }));

// Formato 5 (o 5 acrescentou `workspaceId` e os workspaces na raiz; o 4, o painel de contexto e `task`; o 3, `interface.larguraDaArvore`). `nomeExibicao` é saneado por `nomeSeguro` na carga (D-109), não aqui: o esquema só garante que é texto.
// `cor` nula = sem cor; a carga aplica a regra única da cor aos abertos. Fechado e removido ficam `aberto: false` (D-064).
const Projeto = z.looseObject({
  id: identificador,
  nomeExibicao: z.string().catch(''),
  cor: z.enum(CORES_DE_PROJETO).nullable().catch(null),
  aberto: z.boolean().catch(true),
  interface: EsquemaInterfaceDoProjeto,
  task: EsquemaTaskDoProjeto,
  pastas: listaTolerante(Pasta),
  config: z.record(z.string(), z.unknown()).catch({}),
  // "Manter restrito" da faixa do modo restrito (CA-D.5); ausente vale `false`.
  manterRestrito: z.boolean().optional().catch(undefined),
  // Formato 5 (F-17, R-17.20): o workspace do projeto. Nulo ou desconhecido num aberto é resolvido na carga (`sanearProjetos`).
  workspaceId: identificador.nullable().catch(null),
});

// Formato 5 (F-17, R-17.20): workspaces. Ícone desconhecido vira "pasta" e tema inválido vira Padrão aqui (o armazém acusa o
// caminho do campo); cor inválida fica nula e a carga aplica a regra de R-01.6 aos workspaces. O perfil é só o nome (R-17.14).
const nomeDePerfil = z
  .string()
  .min(1)
  .max(200)
  .refine((nome) => !/[\p{Cc}]/u.test(nome))
  .nullable()
  .catch(null);
const iconeDeWorkspace = z.enum(ICONES_DE_WORKSPACE).catch(ICONE_PADRAO_DO_WORKSPACE);
const temaDeWorkspace = z.enum(TEMAS_DO_PROJETO).catch('padrao');

const Workspace = z.looseObject({
  id: identificador,
  nome: z.string().catch(''),
  icone: iconeDeWorkspace,
  cor: z.enum(CORES_DE_PROJETO).nullable().catch(null),
  tema: temaDeWorkspace,
  perfil: nomeDePerfil,
  aberto: z.boolean().catch(true),
  pastaRaiz: caminhoDePasta.nullable().catch(null),
  ultimoProjetoAtivoId: identificador.nullable().catch(null),
});

/**
 * R-17.15: os valores de um workspace fechado, guardados pela pasta-raiz para voltarem em "Abrir pasta…" na mesma raiz. Até
 * `MAXIMO_DE_WORKSPACES_GUARDADOS` (ficam os últimos da lista, os mais novos). Sem a pasta-raiz válida, a entrada sai.
 */
const WorkspaceGuardado = z.looseObject({
  pastaRaiz: caminhoDePasta,
  nome: z.string().catch(''),
  icone: iconeDeWorkspace,
  cor: z.enum(CORES_DE_PROJETO).nullable().catch(null),
  tema: temaDeWorkspace,
  perfil: nomeDePerfil,
});

export const EsquemaProjetos = z.looseObject({
  versaoEsquema: z.number().int(),
  projetoAtivoId: identificador.nullable().catch(null),
  projetos: listaTolerante(Projeto),
  workspaceAtivoId: identificador.nullable().catch(null),
  workspaces: listaTolerante(Workspace),
  workspacesGuardados: listaTolerante(WorkspaceGuardado).transform((lista) => lista.slice(-MAXIMO_DE_WORKSPACES_GUARDADOS)),
  // R-17.19: a migração criou "Geral" e o aviso único ainda não foi mostrado.
  avisoDeWorkspacesPendente: z.boolean().catch(false),
});
export type Projetos = z.infer<typeof EsquemaProjetos>;
export type ProjetoGravado = Projetos['projetos'][number];
export type WorkspaceGravado = Projetos['workspaces'][number];
export type WorkspaceGuardadoGravado = Projetos['workspacesGuardados'][number];
export const ProjetosPadrao: Projetos = {
  versaoEsquema: 5,
  projetoAtivoId: null,
  projetos: [],
  workspaceAtivoId: null,
  workspaces: [],
  workspacesGuardados: [],
  avisoDeWorkspacesPendente: false,
};

const TIPOS_CONHECIDOS: ReadonlySet<string> = new Set(TIPOS_DE_ICONE);

/**
 * Ícones por tipo (F-09, D-062): só o que difere do padrão (Symbols), isto é, os tipos em Material. Chave ou valor
 * desconhecido é ignorado sem erro (R-09.4, CA-09.3), e o que não é objeto (o booleano do formato 1) vira mapa vazio.
 */
const EsquemaIcones = z
  .record(z.string(), z.unknown())
  .catch({})
  .transform((mapa): IconesEscolhidos => {
    const escolhidos: IconesEscolhidos = {};
    for (const [tipo, familia] of Object.entries(mapa)) if (TIPOS_CONHECIDOS.has(tipo) && familia === 'material') escolhidos[tipo as TipoDeIcone] = 'material';
    return escolhidos;
  });

export const EsquemaConfiguracoes = z.looseObject({
  versaoEsquema: z.number().int(),
  // D-020: ligado por padrão.
  salvamentoAutomatico: z.boolean().catch(true),
  // R-19.8: "Continuar de onde parei", ligado por padrão.
  continuar: z.boolean().catch(true),
  // R-03.4: de 10 a 24, padrão 13 (editor e terminal).
  tamanhoFonte: z.number().int().min(FONTE_MINIMA).max(FONTE_MAXIMA).catch(FONTE_PADRAO),
  icones: EsquemaIcones,
});
export type Configuracoes = z.output<typeof EsquemaConfiguracoes>;
export const ConfiguracoesPadrao: Configuracoes = { versaoEsquema: 2, salvamentoAutomatico: true, continuar: true, tamanhoFonte: FONTE_PADRAO, icones: {} };

const coordenada = z.number().int().min(-32000).max(32000).nullable();

export const EsquemaJanela = z.looseObject({
  versaoEsquema: z.number().int(),
  /** `null` deixa o sistema escolher a posição. */
  x: coordenada.catch(null),
  y: coordenada.catch(null),
  largura: z.number().int().min(800).max(20000).catch(1280),
  altura: z.number().int().min(500).max(20000).catch(800),
  maximizada: z.boolean().catch(false),
  paineis: z.record(z.string(), z.unknown()).catch({}),
});
export type Janela = z.infer<typeof EsquemaJanela>;
export const JanelaPadrao: Janela = { versaoEsquema: 1, x: null, y: null, largura: 1280, altura: 800, maximizada: false, paineis: {} };

// terminais.json (F-19, R-19.1): as abas de terminal de cada projeto, para voltarem na próxima abertura. Nada da saída, da linha
// de comando, do título nem da pasta atual entra aqui. `projetoId` fora de `projetos.json` sai na leitura (saneamento da carga).

const UUID_DA_SESSAO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Teto de abas lidas por projeto: o número de uma aba vai de 1 a 999. */
const MAXIMO_DE_ABAS_GUARDADAS = 999;

const EsquemaAbaGuardada = z.looseObject({
  numero: z.number().int().min(1).max(MAXIMO_DE_ABAS_GUARDADAS),
  sessaoClaude: z.string().regex(UUID_DA_SESSAO).nullable().catch(null),
  rodando: z.boolean().catch(false),
});
/** Campo que esta versão não conhece fica como veio (uma versão mais nova pode tê-lo). */
export type AbaGuardada = { numero: number; sessaoClaude: string | null; rodando: boolean } & Record<string, unknown>;

/** Número repetido é renumerado para o menor livre (a primeira aba com o número o mantém); a ordem é a do arquivo. */
function renumerar(abas: AbaGuardada[]): AbaGuardada[] {
  const usados = new Set<number>();
  const repetidas: number[] = [];
  abas.forEach((aba, indice) => {
    if (usados.has(aba.numero)) repetidas.push(indice);
    else usados.add(aba.numero);
  });
  const resultado = abas.map((aba) => ({ ...aba }));
  for (const indice of repetidas) {
    const numero = menorNumeroLivre(usados);
    usados.add(numero);
    resultado[indice]!.numero = numero;
  }
  return resultado;
}

const EsquemaEntradaGuardada = z
  .looseObject({
    abaAtiva: z.number().int().min(1).max(MAXIMO_DE_ABAS_GUARDADAS).nullable().catch(null),
    abas: listaTolerante(EsquemaAbaGuardada),
  })
  .transform((entrada) => {
    const abas = renumerar(entrada.abas.slice(0, MAXIMO_DE_ABAS_GUARDADAS) as AbaGuardada[]);
    return { ...entrada, abaAtiva: entrada.abaAtiva !== null && abas.some((aba) => aba.numero === entrada.abaAtiva) ? entrada.abaAtiva : null, abas };
  });
export type EntradaGuardada = { abaAtiva: number | null; abas: AbaGuardada[] } & Record<string, unknown>;

export const EsquemaTerminaisGuardados = z.looseObject({
  versaoEsquema: z.number().int(),
  projetos: z
    .record(z.string(), z.unknown())
    .catch({})
    .transform((bruto) => {
      const lido: Record<string, EntradaGuardada> = {};
      for (const [projetoId, entrada] of Object.entries(bruto)) {
        if (!identificador.safeParse(projetoId).success) continue;
        const valida = EsquemaEntradaGuardada.safeParse(entrada);
        if (valida.success) lido[projetoId] = valida.data;
      }
      return lido;
    }),
});
export type TerminaisGuardadosDados = { versaoEsquema: number; projetos: Record<string, EntradaGuardada> };
export const TerminaisGuardadosPadrao: TerminaisGuardadosDados = { versaoEsquema: 1, projetos: {} };

// notificacoes.json (F-18, D-316): o registro dos avisos. A conta é só a sua chave HMAC (`contaChave`, decisão 5), nunca o login;
// as chaves dos eventos vistos são HMAC; nada de título, nome, login de pessoa nem conteúdo. O segredo das chaves fica no arquivo
// de segredo (`segredos\notificacoes.bin`), fora daqui.

export const VERSAO_NOTIFICACOES = 1;
export const MIGRACOES_NOTIFICACOES: Record<number, (antigo: unknown) => unknown> = {};
/** Tetos do registro (R-18.6, CA-18.15). */
export const MAXIMO_DE_AVISOS = 200;
export const MAXIMO_DE_CHAVES = 5_000;

/** `contaChave`: HMAC-SHA256 em base64url cortado em 22 caracteres. */
export const CONTA_CHAVE = /^[A-Za-z0-9_-]{22}$/;
/** Chave de evento: HMAC-SHA256 inteiro em base64url (43 caracteres). */
const CHAVE_DE_EVENTO = /^[A-Za-z0-9_-]{43}$/;
/**
 * As mesmas expressões do executor do `gh` (`DONO`, `REPOSITORIO`) e da etiqueta de versão sem o `v` (`ETIQUETA_DE_VERSAO`),
 * copiadas para o esquema não importar o executor; um teste do registro confere que continuam iguais.
 */
export const DONO_DO_AVISO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
export const REPOSITORIO_DO_AVISO = /^[A-Za-z0-9._-]{1,100}$/;
export const VERSAO_DO_AVISO = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.]{1,30})?$/;
const INSTANTE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;
const instante = z
  .string()
  .max(40)
  .refine((texto) => INSTANTE_ISO.test(texto) && Number.isFinite(Date.parse(texto)));

const TIPOS_DE_EVENTO = new Set<string>(PRIORIDADE_DOS_EVENTOS);
const contagens = z
  .record(z.string(), z.unknown())
  .catch({})
  .transform((bruto) => {
    const lido: Partial<Record<TipoDeEvento, number>> = {};
    for (const [tipo, n] of Object.entries(bruto)) {
      if (TIPOS_DE_EVENTO.has(tipo) && typeof n === 'number' && Number.isSafeInteger(n) && n > 0) lido[tipo as TipoDeEvento] = n;
    }
    return lido;
  });

const EsquemaAvisoGuardado = z.discriminatedUnion('tipo', [
  z.object({
    id: identificador,
    tipo: z.literal('github'),
    contaChave: z.string().regex(CONTA_CHAVE),
    dono: z.string().regex(DONO_DO_AVISO),
    nome: z.string().regex(REPOSITORIO_DO_AVISO),
    pr: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    contagens,
    inicio: instante,
    atualizado: instante,
    lido: z.boolean().catch(false),
  }),
  z.object({ id: identificador, tipo: z.literal('versao'), versao: z.string().regex(VERSAO_DO_AVISO), atualizado: instante, lido: z.boolean().catch(false) }),
]);
export type AvisoGuardado = z.output<typeof EsquemaAvisoGuardado>;

export const EsquemaNotificacoes = z.looseObject({
  versaoEsquema: z.number().int(),
  contas: z
    .record(z.string(), z.unknown())
    .catch({})
    .transform((bruto) => {
      const lido: Record<string, { marca: string; ultima: string }> = {};
      const Conta = z.object({ marca: instante, ultima: instante });
      for (const [chave, conta] of Object.entries(bruto)) {
        const valida = Conta.safeParse(conta);
        if (CONTA_CHAVE.test(chave) && valida.success) lido[chave] = valida.data;
      }
      return lido;
    }),
  chaves: z
    .record(z.string(), z.unknown())
    .catch({})
    .transform((bruto) => {
      const validas = Object.entries(bruto).filter(
        (par): par is [string, number] => CHAVE_DE_EVENTO.test(par[0]) && typeof par[1] === 'number' && Number.isFinite(par[1]) && par[1] >= 0,
      );
      // Arquivo com mais chaves que o teto: ficam as vistas por último.
      if (validas.length > MAXIMO_DE_CHAVES) validas.sort((a, b) => b[1] - a[1]).splice(MAXIMO_DE_CHAVES);
      return Object.fromEntries(validas);
    }),
  avisos: listaTolerante(EsquemaAvisoGuardado).transform((avisos) => avisos.slice(-MAXIMO_DE_AVISOS)),
});
export type Notificacoes = {
  versaoEsquema: number;
  contas: Record<string, { marca: string; ultima: string }>;
  chaves: Record<string, number>;
  avisos: AvisoGuardado[];
};
export const NotificacoesPadrao: Notificacoes = { versaoEsquema: 1, contas: {}, chaves: {}, avisos: [] };
