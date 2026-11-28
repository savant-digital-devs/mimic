// Manifesto do Kaiser (R-17.8): o `projetos.json` na raiz escolhida em "Abrir pasta…", com a lista `projetos[].dev`. Puro: o
// texto vem lido de fora e o caminho real de cada entrada vem de `resolverReal`. Nada que sai da raiz chega a `resolverReal`
// (nem caminho absoluto fora da raiz, nem UNC, nem prefixo de dispositivo, nem `..` que passa da raiz): nenhuma entrada abre
// conexão de rede (CA-17.2). Entrada que não passa é pulada e contada; manifesto inválido devolve `null` (vale a procura).
import { win32 } from 'node:path';
import { chaveDeCaminhoReal, estaDentro } from '../arquivos/canonico';

/** R-17.8: até 256 KiB. */
export const TAMANHO_MAXIMO_DO_MANIFESTO = 256 * 1024;
/** R-17.8: até 200 entradas. */
export const MAXIMO_DE_ENTRADAS_DO_MANIFESTO = 200;

/** Nomes de dispositivo do Windows: nunca viram pasta. */
const DISPOSITIVO = /^(?:con|prn|aux|nul|com\d|lpt\d|conin\$|conout\$)(?:\..*)?$/iu;
// eslint-disable-next-line no-control-regex
const CONTROLE = /[\u0000-\u001f\u007f]/u;

/**
 * Os segmentos relativos à raiz de uma entrada, ou `null` quando ela sai da raiz ou não é aceitável. O manifesto do Kaiser
 * real grava `dev` como caminho absoluto dentro da raiz (`C:/…/raiz/dev/x`): o absoluto que fica, pelo texto, dentro da raiz
 * vira o relativo correspondente; qualquer outro absoluto (outra unidade, `C:\`, `C:x`, `\x`) é recusado.
 */
function relativoDaRaiz(raiz: string, entrada: string): string | null {
  if (entrada.length === 0 || entrada.length > 32_767 || CONTROLE.test(entrada)) return null;
  const texto = entrada.replace(/\//gu, '\\');
  // UNC (`\\host\x`), dispositivo (`\\?\`, `\\.\`) e raiz da unidade atual (`\x`).
  if (texto.startsWith('\\')) return null;
  let resto = texto;
  if (/^[a-z]:/iu.test(texto)) {
    const raizNormal = win32.normalize(raiz).replace(/\\+$/u, '');
    if (!/^[a-z]:\\/iu.test(texto)) return null;
    const absoluto = win32.normalize(texto).replace(/\\+$/u, '');
    if (!absoluto.toLowerCase().startsWith(`${raizNormal.toLowerCase()}\\`)) return null;
    resto = absoluto.slice(raizNormal.length + 1);
  }
  // `:` fora da unidade é fluxo alternativo do NTFS ou outra forma de unidade.
  if (resto.includes(':')) return null;
  const segmentos: string[] = [];
  for (const segmento of resto.split('\\')) {
    if (segmento === '' || segmento === '.') continue;
    if (segmento === '..') {
      if (segmentos.length === 0) return null;
      segmentos.pop();
      continue;
    }
    if (DISPOSITIVO.test(segmento) || /[ .]$/u.test(segmento) || /[<>"|?*]/u.test(segmento)) return null;
    segmentos.push(segmento);
  }
  return segmentos.length === 0 ? null : segmentos.join('\\');
}

/**
 * Primeira fase, só texto: o relativo de cada entrada (na ordem do manifesto), ou `null` na entrada recusada pelo texto.
 * Manifesto inválido (acima de 256 KiB, JSON quebrado, sem a lista, acima de 200 entradas) devolve `null`.
 */
export function relativosDoManifesto(raiz: string, texto: string): Array<string | null> | null {
  if (Buffer.byteLength(texto, 'utf8') > TAMANHO_MAXIMO_DO_MANIFESTO) return null;
  let lido: unknown;
  try {
    lido = JSON.parse(texto.replace(/^\uFEFF/u, ''));
  } catch {
    return null;
  }
  if (typeof lido !== 'object' || lido === null || Array.isArray(lido)) return null;
  const projetos = (lido as { projetos?: unknown }).projetos;
  if (!Array.isArray(projetos) || projetos.length > MAXIMO_DE_ENTRADAS_DO_MANIFESTO) return null;
  return (projetos as unknown[]).map((projeto) => {
    const dev = typeof projeto === 'object' && projeto !== null ? (projeto as { dev?: unknown }).dev : undefined;
    return typeof dev === 'string' ? relativoDaRaiz(raiz, dev) : null;
  });
}

/**
 * Segunda fase: dos caminhos reais (na ordem; `null` = recusado ou inexistente), ficam os que estão dentro da raiz, sem ser a
 * própria raiz, sem repetição (pela chave real). O resto é pulado e contado.
 */
export function aceitarEntradas(raiz: string, reais: ReadonlyArray<string | null>): { entradas: string[]; puladas: number } {
  const chaveDaRaiz = chaveDeCaminhoReal(raiz);
  const vistas = new Set<string>();
  const entradas: string[] = [];
  let puladas = 0;
  for (const real of reais) {
    const chave = real === null ? null : chaveDeCaminhoReal(real);
    if (real === null || chave === null || chave === chaveDaRaiz || !estaDentro(chaveDaRaiz, chave) || vistas.has(chave)) {
      puladas += 1;
      continue;
    }
    vistas.add(chave);
    entradas.push(real);
  }
  return { entradas, puladas };
}

/**
 * As entradas aceitas (caminhos reais, na ordem do manifesto, sem repetição) e quantas foram puladas. `raiz` é o caminho
 * real da pasta escolhida; `resolverReal(relativo)` dá o caminho real de `raiz\relativo`, ou `null` quando não existe. O
 * caminho real precisa ficar dentro da raiz (uma junção que leva para fora é pulada). Se é repositório e se passa pela R-01.4
 * fica com quem chama. A procura do principal usa as duas fases com a resolução assíncrona, sem seguir ponto de reanálise
 * (`procurarNaPasta`, em `procura.ts`).
 */
export function lerManifestoDoKaiser(raiz: string, texto: string, resolverReal: (relativo: string) => string | null): { entradas: string[]; puladas: number } | null {
  const relativos = relativosDoManifesto(raiz, texto);
  if (relativos === null) return null;
  const reais = relativos.map((relativo) => {
    if (relativo === null) return null;
    try {
      return resolverReal(relativo);
    } catch {
      return null;
    }
  });
  return aceitarEntradas(raiz, reais);
}
