// Canais e evento da conversa com o Kaiser (D-264). Entram no contrato por `canais.ts`. Só o principal e o preload importam
// este módulo (D-139: zod fora do bundle da interface); a interface usa os tipos de `kaiser/contrato.ts`.
import { z } from 'zod';
import { definirCanal, definirEvento } from './definir';
import {
  FORMATO_DO_ID_DA_CONVERSA,
  LIMITE_DA_PERGUNTA,
  LIMITE_DO_ID_DA_CONVERSA,
  LIMITE_DO_NOME_DA_FERRAMENTA,
  LIMITE_DO_PEDACO,
  LIMITE_DO_RESUMO,
  MOTIVOS_DO_ERRO_DO_KAISER,
  type EventoDoKaiser,
} from './kaiser/contrato';

const identificador = z.string().min(1).max(128);
const conversaId = z.string().min(1).max(LIMITE_DO_ID_DA_CONVERSA).regex(FORMATO_DO_ID_DA_CONVERSA);

/**
 * Manda a pergunta ao Kaiser na conversa `conversaId` (a primeira pergunta abre a sessão; as seguintes a continuam). Só em
 * pasta confiável: o Kaiser lê e edita arquivos do projeto. A resposta chega pelo evento `kaiser.evento`; aqui só se sabe se
 * começou (`claude-nao-encontrado` quando o Claude Code não está instalado).
 */
export const kaiserEnviar = definirCanal(
  'kaiser.enviar',
  z.strictObject({ projetoId: identificador, conversaId, texto: z.string().min(1).max(LIMITE_DA_PERGUNTA) }),
  z.strictObject({ estado: z.enum(['iniciado', 'claude-nao-encontrado']) }),
  {
    casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
    naoSeAplica: {
      'fora-do-projeto': 'não recebe caminho: o Kaiser roda na raiz do projeto',
      'recurso-inexistente': 'a conversa nova é criada pela primeira pergunta',
    },
  },
);

/** Interrompe a resposta em andamento da conversa (nada acontece se não houver). */
export const kaiserParar = definirCanal('kaiser.parar', z.strictObject({ conversaId }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: {
    'projeto-inexistente': 'não recebe projeto',
    'fora-do-projeto': 'não recebe caminho',
    'recurso-inexistente': 'parar conversa sem resposta em andamento não faz nada',
  },
});

export const CANAIS_DO_KAISER = [kaiserEnviar, kaiserParar] as const;

export const EsquemaEventoDoKaiser = z.union([
  z.strictObject({ conversaId, tipo: z.literal('inicio') }),
  z.strictObject({ conversaId, tipo: z.literal('texto'), texto: z.string().min(1).max(LIMITE_DO_PEDACO) }),
  z.strictObject({ conversaId, tipo: z.literal('ferramenta'), nome: z.string().min(1).max(LIMITE_DO_NOME_DA_FERRAMENTA), resumo: z.string().max(LIMITE_DO_RESUMO) }),
  z.strictObject({ conversaId, tipo: z.literal('fim'), duracaoMs: z.number().int().min(0) }),
  z.strictObject({ conversaId, tipo: z.literal('erro'), motivo: z.enum(MOTIVOS_DO_ERRO_DO_KAISER), detalhe: z.string().max(LIMITE_DO_RESUMO) }),
]) satisfies z.ZodType<EventoDoKaiser>;

/** Um pedaço da resposta do Kaiser (texto, ferramenta usada, fim ou erro). */
export const kaiserEvento = definirEvento('kaiser.evento', EsquemaEventoDoKaiser);

export const EVENTOS_DO_KAISER = [kaiserEvento] as const;
