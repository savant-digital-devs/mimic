// Peças para definir o contrato: canais (interface -> principal, com resposta) e eventos (principal -> interface), cada
// um com esquema zod estrito. As definições em si ficam em canais.ts e canais-teste.ts.
import type { z } from 'zod';

/** Limite padrão do tamanho de uma mensagem da interface (JSON em bytes UTF-8). */
export const LIMITE_PADRAO_BYTES = 1_048_576;

/** Os seis casos da matriz de testes de um canal. Cada um é testado ou tem o motivo de não se aplicar. */
export const CASOS_DA_MATRIZ = ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente', 'fora-do-projeto', 'recurso-inexistente'] as const;
export type CasoDaMatriz = (typeof CASOS_DA_MATRIZ)[number];

export interface OpcoesDeCanal {
  limiteBytes?: number;
  /** Casos que a matriz de testes cobre, cada um com um teste de título "<canal>: <caso>". */
  casos: CasoDaMatriz[];
  /** Para cada caso fora de `casos`: por que ele não se aplica a este canal. */
  naoSeAplica?: Partial<Record<CasoDaMatriz, string>>;
}

/** Qualquer canal, qualquer que sejam os tipos de entrada e saída (só para restrições de tipo). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type QualquerCanal = Canal<string, any, any>;

const FORMATO_DO_NOME = /^[a-z][a-zA-Z0-9]*\.[a-z][a-zA-Z0-9]*$/;

function separar(nome: string): { grupo: string; acao: string } {
  if (!FORMATO_DO_NOME.test(nome)) throw new Error(`nome inválido "${nome}": use grupo.acao em camelCase.`);
  const [grupo = '', acao = ''] = nome.split('.');
  return { grupo, acao };
}

export interface Canal<N extends string = string, E = unknown, S = unknown> {
  readonly nome: N;
  readonly grupo: string;
  readonly acao: string;
  readonly entrada: z.ZodType<E>;
  readonly saida: z.ZodType<S>;
  readonly limiteBytes: number;
  readonly casos: readonly CasoDaMatriz[];
  readonly naoSeAplica: Readonly<Partial<Record<CasoDaMatriz, string>>>;
}

/** Canal interface -> principal. Responde sempre com `Resultado<S>`; nunca lança para a interface. */
export function definirCanal<N extends string, E, S>(nome: N, entrada: z.ZodType<E>, saida: z.ZodType<S>, opcoes?: OpcoesDeCanal): Canal<N, E, S> {
  const { grupo, acao } = separar(nome);
  return {
    nome,
    grupo,
    acao,
    entrada,
    saida,
    limiteBytes: opcoes?.limiteBytes ?? LIMITE_PADRAO_BYTES,
    casos: opcoes?.casos ?? [],
    naoSeAplica: opcoes?.naoSeAplica ?? {},
  };
}

export interface Evento<N extends string = string, D = unknown, P extends boolean = boolean> {
  readonly nome: N;
  readonly grupo: string;
  readonly acao: string;
  readonly dados: z.ZodType<D>;
  /** O evento leva um MessagePort: o preload o entrega pela janela, e `aoEvento` não o expõe. */
  readonly comPorta: P;
}

/** Evento principal -> interface. */
export function definirEvento<N extends string, D, P extends boolean = false>(nome: N, dados: z.ZodType<D>, opcoes?: { comPorta?: P }): Evento<N, D, P> {
  const { grupo, acao } = separar(nome);
  return { nome, grupo, acao, dados, comPorta: (opcoes?.comPorta ?? false) as P };
}
