import {
  BYTES_DA_CONFERENCIA_DE_BINARIO,
  LIMITE_DE_ARQUIVOS_COM_OCORRENCIA,
  LIMITE_DE_OCORRENCIAS,
  LIMITE_DE_OCORRENCIAS_POR_ARQUIVO,
  LIMITE_DO_ARQUIVO_PESQUISADO,
  PRAZO_DA_PESQUISA_MS,
  type ArquivoComOcorrencias,
} from '../../compartilhado/pesquisa/contrato';
import { ocorrenciasNoTexto } from '../../compartilhado/pesquisa/ocorrencias';
import { lerArquivoLocalizado, localizarArquivo } from './arquivo-de-texto';

const ARQUIVOS_AO_MESMO_TEMPO = 16;

export interface LimitesDaPesquisaNoTexto {
  arquivosComOcorrencia: number;
  ocorrencias: number;
  ocorrenciasPorArquivo: number;
  tamanhoDoArquivo: number;
  prazoMs: number;
}

export const LIMITES_PADRAO: LimitesDaPesquisaNoTexto = {
  arquivosComOcorrencia: LIMITE_DE_ARQUIVOS_COM_OCORRENCIA,
  ocorrencias: LIMITE_DE_OCORRENCIAS,
  ocorrenciasPorArquivo: LIMITE_DE_OCORRENCIAS_POR_ARQUIVO,
  tamanhoDoArquivo: LIMITE_DO_ARQUIVO_PESQUISADO,
  prazoMs: PRAZO_DA_PESQUISA_MS,
};

export interface OpcoesDaPesquisaNoTexto {
  limites?: Partial<LimitesDaPesquisaNoTexto>;
  agora?: () => number;
  continuar?: () => boolean;
}

export interface ResultadoDaPesquisaNoTexto {
  arquivos: ArquivoComOcorrencias[];
  totalDeOcorrencias: number;
  limitado: boolean;
}

export async function lerTextoParaPesquisa(raiz: string, relativo: string, limiteDeBytes: number): Promise<string | null> {
  const local = await localizarArquivo(raiz, relativo);
  if (!local.ok) return null;
  const lido = await lerArquivoLocalizado(local.valor, limiteDeBytes);
  if (!lido.ok || lido.valor.bytes === null) return null;
  if (lido.valor.bytes.subarray(0, BYTES_DA_CONFERENCIA_DE_BINARIO).includes(0)) return null;
  return lido.valor.bytes.toString('utf8');
}

export async function pesquisarNoTexto(raiz: string, relativos: readonly string[], casador: RegExp, opcoes: OpcoesDaPesquisaNoTexto = {}): Promise<ResultadoDaPesquisaNoTexto> {
  const limites = { ...LIMITES_PADRAO, ...opcoes.limites };
  const agora = opcoes.agora ?? (() => Date.now());
  const continuar = opcoes.continuar ?? (() => true);
  const inicio = agora();
  const arquivos: ArquivoComOcorrencias[] = [];
  let totalDeOcorrencias = 0;
  let limitado = false;

  for (let i = 0; i < relativos.length && !limitado; i += ARQUIVOS_AO_MESMO_TEMPO) {
    if (!continuar() || agora() - inicio >= limites.prazoMs) {
      limitado = true;
      break;
    }
    const lote = relativos.slice(i, i + ARQUIVOS_AO_MESMO_TEMPO);
    const textos = await Promise.all(lote.map((relativo) => lerTextoParaPesquisa(raiz, relativo, limites.tamanhoDoArquivo).catch(() => null)));
    for (const [posicao, texto] of textos.entries()) {
      const relativo = lote[posicao];
      if (texto === null || relativo === undefined) continue;
      const restante = limites.ocorrencias - totalDeOcorrencias;
      const achados = ocorrenciasNoTexto(texto, casador, Math.max(0, Math.min(limites.ocorrenciasPorArquivo, restante)));
      if (achados.total === 0) continue;
      if (arquivos.length >= limites.arquivosComOcorrencia || restante <= 0) {
        limitado = true;
        break;
      }
      if (achados.total > achados.ocorrencias.length) limitado = true;
      arquivos.push({ relativo, total: achados.total, ocorrencias: achados.ocorrencias });
      totalDeOcorrencias += achados.ocorrencias.length;
      if (limitado) break;
    }
  }
  return { arquivos, totalDeOcorrencias, limitado };
}
