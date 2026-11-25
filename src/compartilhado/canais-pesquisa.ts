import { z } from 'zod';
import { definirCanal } from './definir';
import { LIMITE_DA_CONSULTA } from './indice/contrato';
import {
  LIMITE_DE_ARQUIVOS_COM_OCORRENCIA,
  LIMITE_DE_NOMES,
  LIMITE_DE_OCORRENCIAS,
  LIMITE_DE_OCORRENCIAS_POR_ARQUIVO,
  LIMITE_DO_TRECHO,
  type ArquivoComOcorrencias,
  type OcorrenciaNoTexto,
  type ResultadoDaPesquisa,
} from './pesquisa/contrato';

const identificador = z.string().min(1).max(128);
const relativo = z.string().min(1).max(4_096);
const contagem = z.number().int().min(0);

const EsquemaOcorrencia = z.strictObject({
  linha: z.number().int().min(1),
  coluna: contagem,
  trecho: z.string().max(LIMITE_DO_TRECHO),
  inicio: contagem,
  fim: contagem,
}) satisfies z.ZodType<OcorrenciaNoTexto>;

const EsquemaArquivoComOcorrencias = z.strictObject({
  relativo,
  total: contagem,
  ocorrencias: z.array(EsquemaOcorrencia).max(LIMITE_DE_OCORRENCIAS_POR_ARQUIVO),
}) satisfies z.ZodType<ArquivoComOcorrencias>;

export const EsquemaResultadoDaPesquisa = z.strictObject({
  estado: z.enum(['indexando', 'pronto']),
  pastas: z.array(relativo).max(LIMITE_DE_NOMES),
  totalDePastas: contagem,
  arquivos: z.array(relativo).max(LIMITE_DE_NOMES),
  totalDeArquivos: contagem,
  texto: z.array(EsquemaArquivoComOcorrencias).max(LIMITE_DE_ARQUIVOS_COM_OCORRENCIA),
  totalDeOcorrencias: z.number().int().min(0).max(LIMITE_DE_OCORRENCIAS),
  limitado: z.boolean(),
}) satisfies z.ZodType<ResultadoDaPesquisa>;

export const arquivosPesquisar = definirCanal(
  'arquivos.pesquisar',
  z.strictObject({
    projetoId: identificador,
    pastaId: identificador,
    consulta: z.string().max(LIMITE_DA_CONSULTA),
    maiusculas: z.boolean(),
    palavraInteira: z.boolean(),
  }),
  EsquemaResultadoDaPesquisa,
  {
    casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
    naoSeAplica: {
      'fora-do-projeto': 'não recebe caminho: o texto só é comparado com a lista de arquivos do projeto, que não segue links nem junções',
      'recurso-inexistente': 'o único recurso é o projeto (caso projeto-inexistente)',
    },
  },
);

export const CANAIS_DA_PESQUISA = [arquivosPesquisar] as const;
