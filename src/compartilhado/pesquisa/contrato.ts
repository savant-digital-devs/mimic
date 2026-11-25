import type { EstadoDoIndice } from '../indice/contrato';

export const LIMITE_DE_ARQUIVOS_COM_OCORRENCIA = 200;
export const LIMITE_DE_OCORRENCIAS = 2_000;
export const LIMITE_DE_OCORRENCIAS_POR_ARQUIVO = 100;
export const LIMITE_DO_TRECHO = 200;
export const LIMITE_DO_ARQUIVO_PESQUISADO = 1_048_576;
export const BYTES_DA_CONFERENCIA_DE_BINARIO = 8_192;
export const PRAZO_DA_PESQUISA_MS = 10_000;
export const LIMITE_DE_NOMES = 50;

export interface OpcoesDaPesquisa {
  maiusculas: boolean;
  palavraInteira: boolean;
}

export interface OcorrenciaNoTexto {
  linha: number;
  coluna: number;
  trecho: string;
  inicio: number;
  fim: number;
}

export interface ArquivoComOcorrencias {
  relativo: string;
  total: number;
  ocorrencias: OcorrenciaNoTexto[];
}

export interface ResultadoDaPesquisa {
  estado: EstadoDoIndice;
  pastas: string[];
  totalDePastas: number;
  arquivos: string[];
  totalDeArquivos: number;
  texto: ArquivoComOcorrencias[];
  totalDeOcorrencias: number;
  limitado: boolean;
}

export const RESULTADO_VAZIO_DA_PESQUISA: ResultadoDaPesquisa = {
  estado: 'pronto',
  pastas: [],
  totalDePastas: 0,
  arquivos: [],
  totalDeArquivos: 0,
  texto: [],
  totalDeOcorrencias: 0,
  limitado: false,
};
