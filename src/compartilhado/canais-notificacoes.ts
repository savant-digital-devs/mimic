// F-18 (D-316): canais e evento do sino. Só o principal e o preload importam este módulo (D-139); a interface usa os tipos de
// `notificacoes.ts`, que os esquemas daqui conferem (`satisfies`). A interface só manda ids (do aviso e do terminal): nunca
// caminho, login, repositório nem endereço. O endereço da PR é montado no principal e aberto pelo ponto único do sistema.
import { z } from 'zod';
import { LoginDoGithub, PerfilDasContas } from './canais-github';
import { definirCanal, definirEvento } from './definir';
import { PRIORIDADE_DOS_EVENTOS, type DestinoDoAviso, type TipoDeEvento, type VisaoDasNotificacoes } from './notificacoes';

/** Os ids dos avisos (os do registro e os do agente): os mesmos de `notificacoes.json`. */
const IdDoAviso = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const identificador = z.string().min(1).max(128);
const instante = z.number().int().min(0);
const TiposDeEvento = z.enum(PRIORIDADE_DOS_EVENTOS as unknown as [TipoDeEvento, ...TipoDeEvento[]]);

const AvisoNaLista = z.strictObject({
  id: IdDoAviso,
  tipo: z.union([TiposDeEvento, z.literal('versao'), z.literal('agente')]),
  contagens: z.partialRecord(TiposDeEvento, z.number().int().min(1)),
  projeto: identificador.nullable(),
  repositorio: z.string().min(3).max(140).nullable(),
  pr: z.number().int().min(1).nullable(),
  versao: z.string().min(1).max(60).nullable(),
  quando: instante,
  lido: z.boolean(),
});

export const EsquemaVisaoDasNotificacoes = z.strictObject({
  naoLidos: z.number().int().min(0),
  buscando: z.boolean(),
  erros: z
    .array(
      z.strictObject({
        chave: IdDoAviso,
        codigo: z.enum(['sem-gh', 'sem-login', 'sem-acesso', 'limite']),
        login: LoginDoGithub.nullable(),
        perfil: PerfilDasContas,
        ate: instante.nullable(),
      }),
    )
    .max(64),
  linhasDeBase: z.array(z.strictObject({ login: LoginDoGithub, data: instante })).max(64),
  grupos: z
    .array(
      z.strictObject({
        id: z.string().min(1).max(140),
        tipo: z.enum(['workspace', 'outros', 'mimic']),
        rotulo: z.string().min(1).max(300),
        avisos: z.array(AvisoNaLista).max(1000),
      }),
    )
    .max(200),
}) satisfies z.ZodType<VisaoDasNotificacoes>;

// `union` (não `discriminatedUnion`): o inventário descreve `anyOf`, como na árvore.
export const EsquemaDestinoDoAviso = z.union([
  z.strictObject({ tipo: z.literal('terminal'), workspaceId: identificador, projetoId: identificador, terminalId: identificador }),
  z.strictObject({ tipo: z.literal('terminal-fechado') }),
  z.strictObject({ tipo: z.literal('pr-no-projeto'), workspaceId: identificador, projetoId: identificador }),
  z.strictObject({ tipo: z.literal('navegador'), aberto: z.boolean() }),
  z.strictObject({ tipo: z.literal('configuracoes') }),
  z.strictObject({ tipo: z.literal('nao-encontrado') }),
]) satisfies z.ZodType<DestinoDoAviso>;

const SEM_PROJETO = {
  'projeto-inexistente': 'os avisos são da pessoa, não de um projeto',
  'fora-do-projeto': 'não recebe caminho',
} as const;

export const notificacoesEstado = definirCanal('notificacoes.estado', z.strictObject({}), EsquemaVisaoDasNotificacoes, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: { ...SEM_PROJETO, 'recurso-inexistente': 'não recebe identificador de recurso' },
});

/** Aviso que não existe (já saiu, terminal fechado) é NAO_ENCONTRADO. */
export const notificacoesMarcarLido = definirCanal('notificacoes.marcarLido', z.strictObject({ avisoId: IdDoAviso }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: SEM_PROJETO,
});

export const notificacoesMarcarTodos = definirCanal('notificacoes.marcarTodos', z.strictObject({}), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: { ...SEM_PROJETO, 'recurso-inexistente': 'não recebe identificador de recurso' },
});

/** O terminal que a interface mostra agora (ou nenhum); terminal desconhecido vale como nenhum e dá NAO_ENCONTRADO. */
export const notificacoesTerminalVisivel = definirCanal('notificacoes.terminalVisivel', z.strictObject({ terminalId: identificador.nullable() }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: SEM_PROJETO,
});

/** O clique num aviso: marca como lido e diz para onde ir (D-316, decisão 7); aviso desconhecido é `nao-encontrado`. */
export const notificacoesAbrir = definirCanal('notificacoes.abrir', z.strictObject({ avisoId: IdDoAviso }), EsquemaDestinoDoAviso, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: SEM_PROJETO,
});

export const CANAIS_DAS_NOTIFICACOES = [notificacoesEstado, notificacoesMarcarLido, notificacoesMarcarTodos, notificacoesTerminalVisivel, notificacoesAbrir] as const;

/** A visão do sino mudou. */
export const notificacoesMudou = definirEvento('notificacoes.mudou', EsquemaVisaoDasNotificacoes);

export const EVENTOS_DAS_NOTIFICACOES = [notificacoesMudou] as const;
