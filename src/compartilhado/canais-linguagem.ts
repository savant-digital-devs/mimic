// Canais e eventos da inteligência de linguagem (F-15; fatia 13, R-15.15). Entram no contrato por `canais.ts`. Só o principal
// e o preload importam este módulo (D-139: zod fora do bundle da interface); a interface usa os tipos de
// `linguagem/contrato.ts`, que os esquemas daqui conferem (`satisfies`).
//
// O canal leva mensagens do protocolo de servidores de linguagem (JSON-RPC em texto, sem cabeçalho) entre o cliente do editor
// e o intermediário do principal (D-215). O esquema daqui limita o tamanho; quem confere o conteúdo é o intermediário: lista
// fechada de métodos por direção, endereço só `mimic-doc://` do próprio projeto, e nunca caminho absoluto nos dois sentidos.
import { z } from 'zod';
import { definirCanal, definirEvento } from './definir';
import {
  ESTADOS_DO_SERVIDOR,
  ITENS_DE_CONFIANCA,
  LIMITE_DA_MENSAGEM,
  MOTIVOS_DE_INDISPONIVEL,
  type EstadoDaLinguagem,
  type MensagemDeLinguagem,
  type ServidorDeLinguagem,
} from './linguagem/contrato';

const identificador = z.string().min(1).max(128);
const mensagem = z.string().min(2).max(LIMITE_DA_MENSAGEM);

const EsquemaServidor = z.strictObject({
  id: z.string().min(1).max(64),
  nome: z.string().min(1).max(120),
  linguagens: z.array(z.string().min(1).max(64)).max(32),
  estado: z.enum(ESTADOS_DO_SERVIDOR),
  motivo: z.enum(MOTIVOS_DE_INDISPONIVEL).nullable(),
  reiniciadoPorMemoria: z.boolean(),
}) satisfies z.ZodType<ServidorDeLinguagem>;

export const EsquemaEstadoDaLinguagem = z.strictObject({
  projetoId: identificador,
  servidores: z.array(EsquemaServidor).max(32),
  restrito: z.boolean(),
  pedemConfianca: z.array(z.enum(ITENS_DE_CONFIANCA)).max(ITENS_DE_CONFIANCA.length).optional(),
}) satisfies z.ZodType<EstadoDaLinguagem>;

export const EsquemaMensagemDeLinguagem = z.strictObject({ projetoId: identificador, mensagem }) satisfies z.ZodType<MensagemDeLinguagem>;

/** Cada unidade UTF-16 pode ocupar até 3 bytes; a folga cobre os demais campos. */
const LIMITE_EM_BYTES = LIMITE_DA_MENSAGEM * 3 + 65_536;

/**
 * Entrega ao intermediário uma mensagem do cliente de linguagem do projeto. A resposta do canal só diz se a mensagem foi
 * aceita; o resultado de um pedido volta pelo evento `linguagem.mensagem`. Método fora da lista, JSON malformado e taxa
 * estourada respondem `ENTRADA_INVALIDA`; endereço de outro projeto ou que sai da pasta, `FORA_DO_PROJETO`.
 */
export const linguagemEnviar = definirCanal('linguagem.enviar', z.strictObject({ projetoId: identificador, mensagem }), z.null(), {
  limiteBytes: LIMITE_EM_BYTES,
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente', 'fora-do-projeto'],
  naoSeAplica: {
    'recurso-inexistente':
      'documento que não está aberto no intermediário, sugestão cuja ficha não existe mais (completionItem/resolve, D-227) ou biblioteca que não abre (mimic/biblioteca, D-230) responde nulo ao pedido, pelo evento',
  },
});

/** Os servidores de linguagem que atendem o projeto e o estado de cada um (R-15.6). */
export const linguagemEstado = definirCanal('linguagem.estado', z.strictObject({ projetoId: identificador }), EsquemaEstadoDaLinguagem, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
  naoSeAplica: {
    'fora-do-projeto': 'não recebe caminho',
    'recurso-inexistente': 'o único recurso é o projeto (caso projeto-inexistente)',
  },
});

/** "Reiniciar" da lista de servidores (R-15.5): zera a contagem de quedas e inicia o servidor de novo. */
export const linguagemReiniciar = definirCanal('linguagem.reiniciar', z.strictObject({ projetoId: identificador, servidor: z.string().min(1).max(64) }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente', 'recurso-inexistente'],
  naoSeAplica: { 'fora-do-projeto': 'não recebe caminho' },
});

export const CANAIS_DA_LINGUAGEM = [linguagemEnviar, linguagemEstado, linguagemReiniciar] as const;

/** Uma mensagem do protocolo para o cliente do projeto: resposta a um pedido ou os problemas de um documento. */
export const linguagemMensagem = definirEvento('linguagem.mensagem', EsquemaMensagemDeLinguagem);

/** O estado de algum servidor do projeto mudou (R-15.6). */
export const linguagemEstadoMudou = definirEvento('linguagem.estadoMudou', EsquemaEstadoDaLinguagem);

export const EVENTOS_DA_LINGUAGEM = [linguagemMensagem, linguagemEstadoMudou] as const;
