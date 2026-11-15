// Canal e evento de "abrir arquivo pelo nome" (F-12; fatia 09). Entram no contrato por `canais.ts`. Só o principal e o preload
// importam este módulo (D-139: zod fora do bundle da interface); a interface usa os tipos de `indice/contrato.ts`, que os
// esquemas daqui conferem (`satisfies`). A interface manda `projetoId` + `pastaId` e o texto digitado, e recebe caminhos
// relativos à pasta do projeto: nenhum caminho absoluto vai nem volta (D-050).
import { z } from 'zod';
import { definirCanal, definirEvento } from './definir';
import { LIMITE_DA_CONSULTA, LIMITE_DE_RESULTADOS, type MudancaDoIndice, type ResultadoDaBusca } from './indice/contrato';

const identificador = z.string().min(1).max(128);
const EsquemaEstadoDoIndice = z.enum(['indexando', 'pronto']);

export const EsquemaResultadoDaBusca = z.strictObject({
  estado: EsquemaEstadoDoIndice,
  resultados: z.array(z.string().min(1).max(4_096)).max(LIMITE_DE_RESULTADOS),
  total: z.number().int().min(0),
  limitado: z.boolean(),
}) satisfies z.ZodType<ResultadoDaBusca>;

export const EsquemaMudancaDoIndice = z.strictObject({
  projetoId: identificador,
  pastaId: z.string().max(128),
  estado: EsquemaEstadoDoIndice,
}) satisfies z.ZodType<MudancaDoIndice>;

/**
 * Os melhores arquivos do projeto para o texto digitado (R-12.1), por correspondência aproximada com o caminho relativo. A
 * primeira chamada de um projeto começa a montar a lista dele e responde `indexando` (R-12.2); texto vazio responde sem
 * resultados (os arquivos abertos em aba, de R-12.3, são da interface) e serve para preparar a lista ao abrir o campo.
 */
export const arquivosBuscar = definirCanal(
  'arquivos.buscar',
  z.strictObject({ projetoId: identificador, pastaId: identificador, consulta: z.string().max(LIMITE_DA_CONSULTA) }),
  EsquemaResultadoDaBusca,
  {
    casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
    naoSeAplica: {
      'fora-do-projeto': 'não recebe caminho: o texto é só comparado com a lista de arquivos do projeto',
      'recurso-inexistente': 'o único recurso é o projeto (caso projeto-inexistente)',
    },
  },
);

export const CANAIS_DO_INDICE = [arquivosBuscar] as const;

/** A lista de arquivos de um projeto ficou pronta ou mudou no disco (R-12.2): quem está com o campo aberto busca de novo. */
export const arquivosIndiceMudou = definirEvento('arquivos.indiceMudou', EsquemaMudancaDoIndice);

export const EVENTOS_DO_INDICE = [arquivosIndiceMudou] as const;
