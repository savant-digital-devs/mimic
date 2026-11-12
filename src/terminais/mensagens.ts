import { z } from 'zod';

/** Maior bloco de dados aceito numa única mensagem de escrita (1 MiB em bytes UTF-8). */
export const LIMITE_DE_LOTE = 1_048_576;

const identificador = z.string().min(1).max(128);
const dados = z.string().refine((texto) => Buffer.byteLength(texto, 'utf8') <= LIMITE_DE_LOTE, 'lote acima de 1 MiB');
const dimensao = z.number().int().min(1).max(1000);

// Toda mensagem é objeto estrito: campo desconhecido reprova a mensagem inteira.

/** Porta do principal: o único que cria e encerra terminais (R-05.15). */
export const MensagemDoPrincipal = z.discriminatedUnion('tipo', [
  z.strictObject({
    tipo: z.literal('criar'),
    terminalId: identificador,
    caminho: z.string().min(1).max(1024),
    args: z.array(z.string().max(4096)).max(64),
    pasta: z.string().min(1).max(1024),
    env: z.record(z.string(), z.string()),
    colunas: dimensao,
    linhas: dimensao,
  }),
  z.strictObject({ tipo: z.literal('encerrar'), terminalId: identificador }),
  z.strictObject({ tipo: z.literal('escrever'), terminalId: identificador, dados }),
  z.strictObject({ tipo: z.literal('conceder'), terminalId: identificador, portaId: identificador }),
]);
export type MensagemDoPrincipal = z.infer<typeof MensagemDoPrincipal>;

/**
 * Porta da interface: escrever, redimensionar e anexar, e só para terminal concedido àquela porta. `consumido` não dá
 * poder nenhum: é a confirmação de leitura da saída, que alimenta a contrapressão (pausa do pseudoterminal).
 */
export const MensagemDaInterface = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('escrever'), terminalId: identificador, dados }),
  z.strictObject({ tipo: z.literal('redimensionar'), terminalId: identificador, colunas: dimensao, linhas: dimensao }),
  z.strictObject({ tipo: z.literal('anexar'), terminalId: identificador }),
  z.strictObject({ tipo: z.literal('consumido'), terminalId: identificador, bytes: z.number().int().min(1).max(16_777_216) }),
]);
export type MensagemDaInterface = z.infer<typeof MensagemDaInterface>;

/** Do processo de terminais para o principal. Nunca leva conteúdo do terminal. */
export const RespostaAoPrincipal = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('pronto') }),
  z.strictObject({ tipo: z.literal('iniciou'), terminalId: identificador, pid: z.number().int().positive() }),
  z.strictObject({ tipo: z.literal('falhou'), terminalId: identificador, motivo: z.string().max(512) }),
  z.strictObject({ tipo: z.literal('saiu'), terminalId: identificador, codigo: z.number().int() }),
  z.strictObject({ tipo: z.literal('recusada'), motivo: z.string().max(512) }),
]);
export type RespostaAoPrincipal = z.infer<typeof RespostaAoPrincipal>;

/** Do processo de terminais para a porta de uma interface. */
export const RespostaAInterface = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('dados'), terminalId: identificador, dados: z.string() }),
  z.strictObject({ tipo: z.literal('saiu'), terminalId: identificador, codigo: z.number().int() }),
  z.strictObject({ tipo: z.literal('recusada'), motivo: z.string().max(512) }),
]);
export type RespostaAInterface = z.infer<typeof RespostaAInterface>;
