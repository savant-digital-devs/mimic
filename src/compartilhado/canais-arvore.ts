// Canais e evento da árvore de arquivos completa (plano 04, tarefa 5; fatia 03). Entram no contrato por `canais.ts`. Só o
// principal e o preload importam este módulo (D-139: zod fora do bundle da interface); a interface usa os tipos de
// `arvore/contrato.ts`, que os esquemas daqui conferem (`satisfies`). A interface nunca manda nem recebe caminho absoluto
// (D-050): pede por `projetoId` + `pastaId` + relativo, e copiar caminho e mostrar no Explorer respondem `null` (D-152).
import { z } from 'zod';
import {
  LIMITE_DA_PASTA,
  LIMITE_DE_PASTAS_POR_MUDANCA,
  type EstadoDaObservacao,
  type ListagemDaPasta,
  type MudancaDoProjeto,
} from './arvore/contrato';
import { definirCanal, definirEvento } from './definir';

const identificador = z.string().min(1).max(128);
const relativo = z.string().max(4_096);

const ComPasta = z.strictObject({ projetoId: identificador, pastaId: identificador });
const ComItem = z.strictObject({ projetoId: identificador, pastaId: identificador, relativo });

const EsquemaTipoDeItem = z.enum(['arquivo', 'pasta', 'outro']);
const EsquemaLinkDoItem = z.enum(['nao', 'dentro', 'fora', 'quebrado', 'nao-conferido']);
const EsquemaEstadoDaObservacao = z.enum(['iniciando', 'ativa', 'consulta', 'falhou', 'parada']) satisfies z.ZodType<EstadoDaObservacao>;

/**
 * Listas paralelas (D-146), validadas de leve (emenda 2): tamanho de cada nome e teto das listas, sem `refine` por elemento;
 * só o objeto confere que as três têm o mesmo tamanho.
 */
export const EsquemaListagemDaPasta = z
  .strictObject({
    total: z.number().int().min(0),
    nomes: z.array(z.string().min(1).max(1_024)).max(LIMITE_DA_PASTA),
    tipos: z.array(EsquemaTipoDeItem).max(LIMITE_DA_PASTA),
    links: z.array(EsquemaLinkDoItem).max(LIMITE_DA_PASTA),
  })
  .refine((l) => l.nomes.length === l.tipos.length && l.nomes.length === l.links.length, { message: 'listas de tamanhos diferentes' }) satisfies z.ZodType<ListagemDaPasta>;

// `union` (não `discriminatedUnion`): o inventário descreve `anyOf`; são só três formas pequenas.
const EsquemaMudancaNaArvore = z.union([
  z.strictObject({ tipo: z.literal('pastas'), pastas: z.array(relativo).max(LIMITE_DE_PASTAS_POR_MUDANCA) }),
  z.strictObject({ tipo: z.literal('todas') }),
  z.strictObject({ tipo: z.literal('observacao'), estado: EsquemaEstadoDaObservacao }),
]);

export const EsquemaMudancaDoProjeto = z.strictObject({
  projetoId: identificador,
  pastaId: z.string().max(128),
  mudanca: EsquemaMudancaNaArvore,
}) satisfies z.ZodType<MudancaDoProjeto>;

const OS_SEIS = ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente', 'fora-do-projeto', 'recurso-inexistente'] as const;
/** Ações sobre a observação de um projeto: não recebem caminho, e o único recurso é o projeto. */
const CASOS_SOBRE_O_PROJETO = ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'] as const;
const SOBRE_O_PROJETO = {
  'fora-do-projeto': 'não recebe caminho',
  'recurso-inexistente': 'o único recurso é o projeto (caso projeto-inexistente)',
} as const;

/** Uma pasta inteira, filtrada e ordenada (D-146); acima de `LIMITE_DA_PASTA`, os primeiros e o `total`. */
export const arvoreListarPasta = definirCanal('arvore.listarPasta', ComItem, EsquemaListagemDaPasta, { casos: [...OS_SEIS] });

/** Reassina a observação do projeto e emite `todas` (D-153). */
export const arvoreAtualizar = definirCanal('arvore.atualizar', ComPasta, z.null(), { casos: [...CASOS_SOBRE_O_PROJETO], naoSeAplica: SOBRE_O_PROJETO });

/** O estado da observação de disco do projeto (D-144, D-145, D-153). */
export const arvoreEstadoDaObservacao = definirCanal('arvore.estadoDaObservacao', ComPasta, z.strictObject({ estado: EsquemaEstadoDaObservacao }), {
  casos: [...CASOS_SOBRE_O_PROJETO],
  naoSeAplica: SOBRE_O_PROJETO,
});

/** O principal escreve o caminho na área de transferência (D-152). `recurso-inexistente`: relativo vazio (a raiz não tem menu de item). */
export const arvoreCopiarCaminho = definirCanal(
  'arvore.copiarCaminho',
  z.strictObject({ projetoId: identificador, pastaId: identificador, relativo, forma: z.enum(['absoluto', 'relativo']) }),
  z.null(),
  { casos: [...OS_SEIS] },
);

/** Abre o Explorer na pasta-mãe com o item marcado (D-152); só projeto local. */
export const arvoreMostrarNoExplorer = definirCanal('arvore.mostrarNoExplorer', ComItem, z.null(), { casos: [...OS_SEIS] });

export const CANAIS_DA_ARVORE = [arvoreListarPasta, arvoreAtualizar, arvoreEstadoDaObservacao, arvoreCopiarCaminho, arvoreMostrarNoExplorer] as const;

/** Pastas que mudaram no disco, "todas" ou o novo estado da observação (D-144). */
export const arvoreMudou = definirEvento('arvore.mudou', EsquemaMudancaDoProjeto);

export const EVENTOS_DA_ARVORE = [arvoreMudou] as const;
