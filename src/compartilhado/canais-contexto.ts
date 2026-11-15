// Canais e eventos do painel de contexto (F-16; fatia 11). Entram no contrato por `canais.ts`; só o principal e o preload
// importam este módulo (D-139) — a interface usa os tipos de `contexto/contrato.ts`, que os esquemas daqui conferem
// (`satisfies`). A interface só manda o id do projeto, o texto colado em "Vincular task" e, uma única vez, o token (canal
// só de escrita, D-086): nunca caminho, endereço, nome de branch nem argumento do `gh`. Nenhuma resposta leva o token.
import { z } from 'zod';
import {
  DECISOES_DA_REVISAO,
  ESTADOS_DA_PR,
  ESTADOS_DA_REVISAO,
  ESTADOS_DA_VERIFICACAO,
  LIMITE_DA_BRANCH_NO_CONTEXTO,
  LIMITE_DA_DESCRICAO,
  LIMITE_DE_ARQUIVOS,
  LIMITE_DE_COMENTARIOS,
  LIMITE_DE_ITENS,
  LIMITE_DE_NOME,
  LIMITE_DE_TITULO,
  LIMITE_DO_COMENTARIO,
  LIMITE_DO_TOKEN,
  LIMITE_DO_VINCULO_COLADO,
  MARCAS_DE_ESTADO,
  MODELOS_DE_TASK,
  MOTIVOS_DA_PR,
  MOTIVOS_DA_TASK,
  MOTIVOS_DO_ARQUIVO,
  PRIORIDADES,
  RESULTADOS_DO_TOKEN,
  SITUACOES_DA_PR,
  type ContextoDoProjeto,
  type EstadoDoClickUp,
  type MudancaDoContexto,
  type PrDoPainel,
  type TaskDoPainel,
} from './contexto/contrato';
import { definirCanal, definirEvento } from './definir';
import { LIMITE_DO_NOME_DE_BRANCH } from './git/estado';

const identificador = z.string().min(1).max(128);
const nome = z.string().max(LIMITE_DE_NOME);
const titulo = z.string().max(LIMITE_DE_TITULO);
const quando = z.number().nullable();
const idDaTask = z.string().regex(/^[a-z0-9]{7,12}$/);
const contagem = z.number().int().min(0);

const EsquemaEstadoDaTask = z.strictObject({ nome, marca: z.enum(MARCAS_DE_ESTADO) });

const EsquemaTask = z.strictObject({
  id: idDaTask,
  titulo,
  estado: EsquemaEstadoDaTask,
  prioridade: z.enum(PRIORIDADES).nullable(),
  responsaveis: z.array(nome).max(LIMITE_DE_ITENS),
  criadaEm: quando,
  atualizadaEm: quando,
  inicio: quando,
  prazo: quando,
  fechadaEm: quando,
  vencida: z.boolean(),
  workspace: nome.nullable(),
  lista: nome.nullable(),
  sprint: nome.nullable(),
  descricao: z.string().max(LIMITE_DA_DESCRICAO),
  listasDeVerificacao: z.array(z.strictObject({ nome, itens: z.array(z.strictObject({ nome: titulo, feito: z.boolean() })).max(LIMITE_DE_ITENS) })).max(LIMITE_DE_ITENS),
  subtarefas: z.array(z.strictObject({ id: idDaTask, titulo, estado: EsquemaEstadoDaTask })).max(LIMITE_DE_ITENS),
  campos: z.array(z.strictObject({ nome, valor: titulo, data: quando })).max(LIMITE_DE_ITENS),
  anexos: z.array(z.strictObject({ nome, tamanho: z.number().nullable() })).max(LIMITE_DE_ITENS),
  comentarios: z.array(z.strictObject({ autor: nome, quando, texto: z.string().max(LIMITE_DO_COMENTARIO) })).max(LIMITE_DE_COMENTARIOS),
  maisComentarios: z.boolean(),
}) satisfies z.ZodType<TaskDoPainel>;

const EsquemaPr = z.strictObject({
  numero: z.number().int().positive(),
  titulo,
  estado: z.enum(ESTADOS_DA_PR),
  base: nome,
  cabeca: nome,
  autor: nome,
  decisao: z.enum(DECISOES_DA_REVISAO).nullable(),
  revisores: z.array(z.strictObject({ nome, estado: z.enum(ESTADOS_DA_REVISAO) })).max(LIMITE_DE_ITENS * 2),
  verificacoes: z.array(z.strictObject({ nome, estado: z.enum(ESTADOS_DA_VERIFICACAO) })).max(LIMITE_DE_ITENS),
  totalDeArquivos: contagem,
  adicoes: contagem,
  remocoes: contagem,
  arquivos: z
    .array(z.strictObject({ caminho: titulo, adicoes: contagem, remocoes: contagem, relativo: titulo.nullable(), motivo: z.enum(MOTIVOS_DO_ARQUIVO).nullable() }))
    .max(LIMITE_DE_ARQUIVOS),
  conversa: z
    .array(z.strictObject({ tipo: z.enum(['comentario', 'revisao']), autor: nome, quando, texto: z.string().max(LIMITE_DO_COMENTARIO), estado: z.enum(ESTADOS_DA_REVISAO).nullable() }))
    .max(LIMITE_DE_ITENS),
  comentariosDeRevisao: z
    .array(z.strictObject({ autor: nome, quando, texto: z.string().max(LIMITE_DO_COMENTARIO), arquivo: titulo, linha: z.number().int().positive().nullable(), resolvido: z.boolean() }))
    .max(LIMITE_DE_ITENS * 5),
}) satisfies z.ZodType<PrDoPainel>;

export const EsquemaContexto = z.strictObject({
  projetoId: identificador,
  comGit: z.boolean(),
  branch: z.string().max(LIMITE_DA_BRANCH_NO_CONTEXTO).nullable(),
  nomeDaBranch: z.string().max(LIMITE_DO_NOME_DE_BRANCH).nullable(),
  modelo: z.enum(MODELOS_DE_TASK),
  task: z.strictObject({
    id: idDaTask.nullable(),
    origem: z.enum(['modelo', 'manual']).nullable(),
    semToken: z.boolean(),
    carregando: z.boolean(),
    conteudo: EsquemaTask.nullable(),
    atualizadoEm: quando,
    erro: z.enum(MOTIVOS_DA_TASK).nullable(),
    esperarAte: quando,
  }),
  pr: z.strictObject({
    situacao: z.enum(SITUACOES_DA_PR).nullable(),
    numero: z.number().int().positive().nullable(),
    carregando: z.boolean(),
    conteudo: EsquemaPr.nullable(),
    atualizadoEm: quando,
    erro: z.enum(MOTIVOS_DA_PR).nullable(),
  }),
}) satisfies z.ZodType<ContextoDoProjeto>;

export const EsquemaMudancaDoContexto = z.strictObject({ projetoId: identificador, contexto: EsquemaContexto.nullable() }) satisfies z.ZodType<MudancaDoContexto>;

export const EsquemaEstadoDoClickUp = z.strictObject({ temToken: z.boolean(), conta: nome.nullable(), recusado: z.boolean() }) satisfies z.ZodType<EstadoDoClickUp>;

/** O conteúdo de uma task ou de uma PR pode passar do limite padrão de 1 MiB de uma mensagem. */
const LIMITE_DA_RESPOSTA = 8 * 1_048_576;

const SOBRE_O_PROJETO = {
  'fora-do-projeto': 'não recebe caminho',
  'recurso-inexistente': 'o único recurso é o projeto (caso projeto-inexistente)',
} as const;
const CASOS_SOBRE_O_PROJETO = ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'] as const;
const SEM_PROJETO = {
  'projeto-inexistente': 'não recebe projeto',
  'fora-do-projeto': 'não toca arquivos',
  'recurso-inexistente': 'não recebe identificador de recurso',
} as const;
const CASOS_SEM_PROJETO = ['sucesso', 'entrada-invalida', 'campo-desconhecido'] as const;

const ComProjeto = z.strictObject({ projetoId: identificador });

/** O contexto do projeto como está na memória do principal; `contexto` nulo antes da primeira leitura do git. */
export const contextoEstado = definirCanal('contexto.estado', ComProjeto, z.strictObject({ contexto: EsquemaContexto.nullable() }), {
  limiteBytes: LIMITE_DA_RESPOSTA,
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

/**
 * Pede a atualização da task e da PR do projeto (R-16.5). `forcar` é o botão "Atualizar" e o "Tentar de novo"; sem ele é o
 * painel que abriu: só busca o que ainda não tem ou está velho. Responde na hora; o resultado chega por `contexto.mudou`.
 */
export const contextoAtualizar = definirCanal('contexto.atualizar', z.strictObject({ projetoId: identificador, forcar: z.boolean() }), z.null(), {
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

/**
 * "Vincular task" e "Trocar task" (R-16.1): o texto colado (identificador ou endereço de `app.clickup.com`) vale para a
 * branch atual do projeto. `aceito: false` quando o texto não passa na validação ou não há branch a que vincular.
 */
export const contextoVincular = definirCanal('contexto.vincular', z.strictObject({ projetoId: identificador, colado: z.string().min(1).max(LIMITE_DO_VINCULO_COLADO) }), z.strictObject({ aceito: z.boolean() }), {
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

/** "Desvincular desta branch" (R-16.1): a branch atual fica sem task, e a do modelo não volta sozinha (CA-16.20). */
export const contextoDesvincular = definirCanal('contexto.desvincular', ComProjeto, z.null(), { casos: [...CASOS_SOBRE_O_PROJETO], naoSeAplica: SOBRE_O_PROJETO });

/** "Task na branch" das configurações do projeto (R-07.3): o modelo pronto escolhido. */
export const contextoDefinirModelo = definirCanal('contexto.definirModelo', z.strictObject({ projetoId: identificador, modelo: z.enum(MODELOS_DE_TASK) }), z.null(), {
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

/** "Abrir no ClickUp" e "Abrir no GitHub" (R-16.8): o endereço é montado pelo principal, do que ele mesmo validou. */
export const contextoAbrirFora = definirCanal('contexto.abrirFora', z.strictObject({ projetoId: identificador, destino: z.enum(['clickup', 'github']) }), z.strictObject({ aberto: z.boolean() }), {
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

/** Se há token do ClickUp e o nome da conta (R-16.6). O token não volta por canal nenhum. */
export const clickupEstado = definirCanal('clickup.estado', z.strictObject({}), EsquemaEstadoDoClickUp, { casos: [...CASOS_SEM_PROJETO], naoSeAplica: SEM_PROJETO });

/**
 * O único canal por onde o token passa, e só neste sentido (D-086): o principal confere o formato, valida no ClickUp e
 * guarda cifrado. A resposta diz só o que houve, de uma lista fechada, e o nome da conta.
 */
export const clickupGuardarToken = definirCanal(
  'clickup.guardarToken',
  z.strictObject({ token: z.string().min(1).max(LIMITE_DO_TOKEN) }),
  z.strictObject({ resultado: z.enum(RESULTADOS_DO_TOKEN), conta: nome.nullable(), esperaS: z.number().int().min(0).nullable() }),
  { casos: [...CASOS_SEM_PROJETO], naoSeAplica: SEM_PROJETO },
);

/** "Remover token" (R-16.6): apaga o arquivo de segredo. `removido: false` se o disco recusou. */
export const clickupRemoverToken = definirCanal('clickup.removerToken', z.strictObject({}), z.strictObject({ removido: z.boolean() }), { casos: [...CASOS_SEM_PROJETO], naoSeAplica: SEM_PROJETO });

export const CANAIS_DO_CONTEXTO = [
  contextoEstado,
  contextoAtualizar,
  contextoVincular,
  contextoDesvincular,
  contextoDefinirModelo,
  contextoAbrirFora,
  clickupEstado,
  clickupGuardarToken,
  clickupRemoverToken,
] as const;

/** O contexto de um projeto aberto mudou (branch, task, PR, carregando, erro), ou deixou de ser acompanhado (`contexto` nulo). */
export const contextoMudou = definirEvento('contexto.mudou', EsquemaMudancaDoContexto);
/** O token foi guardado, trocado, removido ou recusado. */
export const clickupMudou = definirEvento('clickup.mudou', EsquemaEstadoDoClickUp);

export const EVENTOS_DO_CONTEXTO = [contextoMudou, clickupMudou] as const;
