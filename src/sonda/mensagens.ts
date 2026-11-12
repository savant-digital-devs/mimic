// Mensagens entre o principal e a sonda de pastas (D-106). Toda mensagem é objeto estrito: campo desconhecido reprova a
// mensagem inteira, nos dois lados.
import { z } from 'zod';
import { CODIGOS_DE_ERRO } from '../compartilhado/erros';

/** Maior caminho do Windows com o prefixo `\\?\`. */
const LIMITE_DO_CAMINHO = 32_767;

const identificador = z.string().min(1).max(64);
const caminho = z.string().min(1).max(LIMITE_DO_CAMINHO);

/** Do principal para a sonda. `diagnostico` só é atendido no artefato de teste. */
export const MensagemASonda = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('verificar'), id: identificador, caminho }),
  z.strictObject({ tipo: z.literal('diagnostico') }),
]);
export type MensagemASonda = z.infer<typeof MensagemASonda>;

export const ResultadoDaVerificacaoEsquema = z.discriminatedUnion('estado', [
  z.strictObject({ estado: z.literal('disponivel'), chave: caminho, exibicao: caminho, real: caminho }),
  z.strictObject({ estado: z.literal('indisponivel'), codigo: z.enum(CODIGOS_DE_ERRO) }),
]);

/** Da sonda para o principal. Nunca leva texto de exceção. */
export const RespostaDaSonda = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('pronto') }),
  z.strictObject({ tipo: z.literal('resultado'), id: identificador, resultado: ResultadoDaVerificacaoEsquema }),
  z.strictObject({ tipo: z.literal('recusada'), motivo: z.string().max(512) }),
  z.strictObject({ tipo: z.literal('diagnostico'), path: z.string().max(LIMITE_DO_CAMINHO), threadpool: z.string().max(16) }),
]);
export type RespostaDaSonda = z.infer<typeof RespostaDaSonda>;
