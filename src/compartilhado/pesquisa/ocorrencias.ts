import { LIMITE_DO_TRECHO, type OcorrenciaNoTexto, type OpcoesDaPesquisa } from './contrato';

const CARACTERES_ESPECIAIS = /[.*+?^${}()|[\]\\]/g;
const CARACTERE_DE_PALAVRA = /[\p{L}\p{N}_]/u;
const SEPARADOR_DE_LINHA = /\r\n?|\n/;
const MARCA_DE_ORDEM_DE_BYTES = 0xfeff;
const CONTEXTO_ANTES = 24;
const RETICENCIAS = '…';

export function criarCasador(consulta: string, { maiusculas, palavraInteira }: OpcoesDaPesquisa): RegExp | null {
  if (consulta.trim() === '') return null;
  const corpo = consulta.replace(CARACTERES_ESPECIAIS, '\\$&');
  const letras = [...consulta];
  const primeira = letras[0] ?? '';
  const ultima = letras[letras.length - 1] ?? '';
  const antes = palavraInteira && CARACTERE_DE_PALAVRA.test(primeira) ? '(?<![\\p{L}\\p{N}_])' : '';
  const depois = palavraInteira && CARACTERE_DE_PALAVRA.test(ultima) ? '(?![\\p{L}\\p{N}_])' : '';
  return new RegExp(`${antes}${corpo}${depois}`, maiusculas ? 'gu' : 'giu');
}

export function trechoDaLinha(linha: string, inicio: number, comprimento: number): Pick<OcorrenciaNoTexto, 'trecho' | 'inicio' | 'fim'> {
  const primeiroVisivel = linha.search(/\S/);
  const base = primeiroVisivel < 0 ? 0 : Math.min(primeiroVisivel, inicio);
  const recorte = Math.max(base, inicio - CONTEXTO_ANTES);
  const prefixo = recorte > base ? RETICENCIAS : '';
  const trecho = prefixo + linha.slice(recorte, recorte + LIMITE_DO_TRECHO - prefixo.length).trimEnd();
  const deslocamento = prefixo.length - recorte;
  return { trecho, inicio: inicio + deslocamento, fim: Math.min(inicio + comprimento + deslocamento, trecho.length) };
}

export function ocorrenciasNoTexto(texto: string, casador: RegExp, limite: number): { total: number; ocorrencias: OcorrenciaNoTexto[] } {
  const semMarca = texto.charCodeAt(0) === MARCA_DE_ORDEM_DE_BYTES ? texto.slice(1) : texto;
  casador.lastIndex = 0;
  if (!casador.test(semMarca)) return { total: 0, ocorrencias: [] };
  const ocorrencias: OcorrenciaNoTexto[] = [];
  let total = 0;
  for (const [indice, linha] of semMarca.split(SEPARADOR_DE_LINHA).entries()) {
    casador.lastIndex = 0;
    for (let achado = casador.exec(linha); achado !== null; achado = casador.exec(linha)) {
      total++;
      if (ocorrencias.length < limite) ocorrencias.push({ linha: indice + 1, coluna: achado.index, ...trechoDaLinha(linha, achado.index, achado[0].length) });
      if (achado[0].length === 0) casador.lastIndex++;
    }
  }
  casador.lastIndex = 0;
  return { total, ocorrencias };
}
