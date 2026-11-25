import type { ArquivoComOcorrencias, OcorrenciaNoTexto, ResultadoDaPesquisa } from '../../compartilhado/pesquisa/contrato';

export interface ItemDePasta {
  tipo: 'pasta';
  indice: number;
  relativo: string;
  nome: string;
  pasta: string;
}

export interface ItemDeArquivo {
  tipo: 'arquivo';
  indice: number;
  relativo: string;
  nome: string;
  pasta: string;
}

export interface ItemDeOcorrencia {
  tipo: 'ocorrencia';
  indice: number;
  relativo: string;
  nome: string;
  pasta: string;
  ocorrencia: OcorrenciaNoTexto;
}

export type ItemDaPesquisa = ItemDePasta | ItemDeArquivo | ItemDeOcorrencia;

export interface ArquivoDoTexto {
  relativo: string;
  nome: string;
  pasta: string;
  total: number;
  itens: readonly ItemDeOcorrencia[];
}

export interface ModeloDaPesquisa {
  pastas: readonly ItemDePasta[];
  totalDePastas: number;
  arquivos: readonly ItemDeArquivo[];
  totalDeArquivos: number;
  texto: readonly ArquivoDoTexto[];
  totalDeOcorrencias: number;
  navegaveis: readonly ItemDaPesquisa[];
  limitado: boolean;
}

export interface PartesDoTrecho {
  antes: string;
  achado: string;
  depois: string;
}

export function nomeEPasta(relativo: string): { nome: string; pasta: string } {
  const corte = relativo.lastIndexOf('\\');
  return { nome: relativo.slice(corte + 1), pasta: corte < 0 ? '' : relativo.slice(0, corte).replaceAll('\\', '/') };
}

/** D-276: como o Spotlight, só os melhores nomes de cada grupo (o total continua na contagem); o resto pede refinar o texto. */
export const PASTAS_NA_TELA = 4;
export const ARQUIVOS_NA_TELA = 6;

export function modeloDaPesquisa(resultado: ResultadoDaPesquisa): ModeloDaPesquisa {
  let indice = 0;
  const pastas = resultado.pastas.slice(0, PASTAS_NA_TELA).map((relativo): ItemDePasta => ({ tipo: 'pasta', indice: indice++, relativo, ...nomeEPasta(relativo) }));
  const arquivos = resultado.arquivos.slice(0, ARQUIVOS_NA_TELA).map((relativo): ItemDeArquivo => ({ tipo: 'arquivo', indice: indice++, relativo, ...nomeEPasta(relativo) }));
  const texto = resultado.texto.map((arquivo: ArquivoComOcorrencias): ArquivoDoTexto => {
    const identidade = nomeEPasta(arquivo.relativo);
    const itens = arquivo.ocorrencias.map((ocorrencia): ItemDeOcorrencia => ({ tipo: 'ocorrencia', indice: indice++, relativo: arquivo.relativo, ...identidade, ocorrencia }));
    return { relativo: arquivo.relativo, ...identidade, total: arquivo.total, itens };
  });
  return {
    pastas,
    totalDePastas: resultado.totalDePastas,
    arquivos,
    totalDeArquivos: resultado.totalDeArquivos,
    texto,
    totalDeOcorrencias: resultado.totalDeOcorrencias,
    navegaveis: [...pastas, ...arquivos, ...texto.flatMap((arquivo) => arquivo.itens)],
    limitado: resultado.limitado,
  };
}

export function modeloVazio(modelo: ModeloDaPesquisa): boolean {
  return modelo.navegaveis.length === 0;
}

export function partesDoTrecho(trecho: string, inicio: number, fim: number): PartesDoTrecho {
  const de = Math.min(Math.max(0, inicio), trecho.length);
  const ate = Math.min(Math.max(de, fim), trecho.length);
  return { antes: trecho.slice(0, de), achado: trecho.slice(de, ate), depois: trecho.slice(ate) };
}

export function pontoDaOcorrencia(ocorrencia: OcorrenciaNoTexto): { linha: number; coluna: number } {
  return { linha: ocorrencia.linha - 1, coluna: ocorrencia.coluna };
}
