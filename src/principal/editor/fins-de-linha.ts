// Fim de linha por linha (R-03.6, D-048, D-171). Puro: sem disco, sem Electron.
//
// O editor trabalha com o texto de quebras normalizadas (`\n`); quem sabe o fim de cada linha é o arquivo em disco. Na hora de
// gravar, o disco acabou de ser conferido contra a base da aba, então o conteúdo dele É a base: as linhas do texto novo são
// alinhadas às do disco e cada linha que já existia leva o fim que tinha. Nenhum estado por linha atravessa o IPC nem precisa
// ser mantido no editor.
import type { AtributosDoTexto, FimDeLinha } from '../../compartilhado/editor/contrato';

/** As três quebras que o editor reconhece, a mais longa primeiro (`\r\n` é uma quebra só). */
const QUEBRA = /\r\n|\r|\n/g;

const TEXTO_DO_FIM: Record<FimDeLinha, string> = { LF: '\n', CRLF: '\r\n', CR: '\r' };

const fimDe = (quebra: string): FimDeLinha => (quebra === '\n' ? 'LF' : quebra === '\r\n' ? 'CRLF' : 'CR');

export interface TextoEmLinhas {
  /** Sempre pelo menos uma linha; texto que termina em quebra tem a última linha vazia. */
  linhas: string[];
  /** O fim da linha `i`, para toda linha menos a última: `fins.length === linhas.length - 1`. */
  fins: FimDeLinha[];
}

/** Divide o texto nas linhas e no fim de cada uma, sem perder nada: `recompor(dividirEmLinhas(t))` devolve `t`. */
export function dividirEmLinhas(texto: string): TextoEmLinhas {
  const linhas: string[] = [];
  const fins: FimDeLinha[] = [];
  let inicio = 0;
  for (const achado of texto.matchAll(QUEBRA)) {
    linhas.push(texto.slice(inicio, achado.index));
    fins.push(fimDe(achado[0]));
    inicio = achado.index + achado[0].length;
  }
  linhas.push(texto.slice(inicio));
  return { linhas, fins };
}

/** Junta as linhas com o fim de cada uma. Fim que faltar (lista curta) vira `LF`. */
export function recompor(linhas: readonly string[], fins: readonly FimDeLinha[]): string {
  const partes: string[] = [];
  for (let i = 0; i < linhas.length; i += 1) {
    partes.push(linhas[i] ?? '');
    if (i < linhas.length - 1) partes.push(TEXTO_DO_FIM[fins[i] ?? 'LF']);
  }
  return partes.join('');
}

/** O texto com toda quebra trocada por `\n`: é assim que ele vai para o editor. */
export function normalizarQuebras(texto: string): string {
  return texto.includes('\r') ? texto.replace(/\r\n?/g, '\n') : texto;
}

type ResumoDosFins = Pick<AtributosDoTexto, 'fimDeLinha' | 'misto'>;

function resumir(contagem: Record<FimDeLinha, number>, primeiro: FimDeLinha | null): ResumoDosFins {
  // Arquivo sem quebra usa LF (R-03.6). No empate vale o fim da primeira quebra, para o resultado não depender de ordem fixa.
  let fimDeLinha: FimDeLinha = primeiro ?? 'LF';
  for (const fim of ['LF', 'CRLF', 'CR'] as const) if (contagem[fim] > contagem[fimDeLinha]) fimDeLinha = fim;
  const tipos = (contagem.LF > 0 ? 1 : 0) + (contagem.CRLF > 0 ? 1 : 0) + (contagem.CR > 0 ? 1 : 0);
  return { fimDeLinha, misto: tipos > 1 };
}

/** Fim dominante e "misto" de uma lista de fins. */
export function resumoDosFins(fins: readonly FimDeLinha[]): ResumoDosFins {
  const contagem: Record<FimDeLinha, number> = { LF: 0, CRLF: 0, CR: 0 };
  for (const fim of fins) contagem[fim] += 1;
  return resumir(contagem, fins[0] ?? null);
}

/** O mesmo que `resumoDosFins`, direto do texto e sem montar a lista de linhas (arquivo de até 50 MiB na abertura). */
export function resumoDosFinsDoTexto(texto: string): ResumoDosFins {
  const contagem: Record<FimDeLinha, number> = { LF: 0, CRLF: 0, CR: 0 };
  let primeiro: FimDeLinha | null = null;
  for (const achado of texto.matchAll(QUEBRA)) {
    const fim = fimDe(achado[0]);
    primeiro ??= fim;
    contagem[fim] += 1;
  }
  return resumir(contagem, primeiro);
}

/** Acima de tantas diferenças o alinhamento exato é abandonado (a memória e o tempo crescem com o quadrado delas). */
export const LIMITE_DE_DIFERENCAS = 1_000;

/**
 * Pares `[i, j]` de linhas iguais (`a[i] === b[j]`), em ordem, da maior subsequência comum (algoritmo de Myers). Devolve
 * `null` se as duas listas diferem em mais de `limite` linhas.
 */
export function linhasEmComum(a: readonly string[], b: readonly string[], limite: number = LIMITE_DE_DIFERENCAS): Array<[number, number]> | null {
  const n = a.length;
  const m = b.length;
  const maximo = Math.min(n + m, limite);
  const meio = maximo + 1;
  // `v[meio + k]`: o maior `x` alcançado na diagonal `k = x - y` com o número de diferenças da rodada.
  const v = new Int32Array(2 * maximo + 3);
  const rodadas: Int32Array[] = [];
  for (let d = 0; d <= maximo; d += 1) {
    rodadas.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      const desce = k === -d || (k !== d && (v[meio + k - 1] ?? 0) < (v[meio + k + 1] ?? 0));
      let x = desce ? (v[meio + k + 1] ?? 0) : (v[meio + k - 1] ?? 0) + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x += 1;
        y += 1;
      }
      v[meio + k] = x;
      if (x >= n && y >= m) return refazerCaminho(rodadas, meio, d, n, m);
    }
  }
  return null;
}

/** Volta do fim ao começo pelas rodadas guardadas, anotando as diagonais (linhas iguais). */
function refazerCaminho(rodadas: readonly Int32Array[], meio: number, total: number, n: number, m: number): Array<[number, number]> {
  const pares: Array<[number, number]> = [];
  let x = n;
  let y = m;
  for (let d = total; d > 0; d -= 1) {
    const antes = rodadas[d] as Int32Array;
    const k = x - y;
    const desce = k === -d || (k !== d && (antes[meio + k - 1] ?? 0) < (antes[meio + k + 1] ?? 0));
    const kAnterior = desce ? k + 1 : k - 1;
    const xAnterior = antes[meio + kAnterior] ?? 0;
    const yAnterior = xAnterior - kAnterior;
    while (x > xAnterior && y > yAnterior) {
      pares.push([x - 1, y - 1]);
      x -= 1;
      y -= 1;
    }
    x = xAnterior;
    y = yAnterior;
  }
  while (x > 0 && y > 0) {
    pares.push([x - 1, y - 1]);
    x -= 1;
    y -= 1;
  }
  return pares.reverse();
}

/**
 * De qual linha da base cada linha nova herda o fim (`-1`: linha nova, sem herança). Linhas iguais no começo e no fim casam
 * direto; o miolo é alinhado pela maior subsequência comum, e dentro de cada trecho trocado as linhas casam em ordem (a linha
 * editada continua sendo a mesma linha e mantém o fim dela); só o que sobra do lado novo é linha nova. Miolo com diferenças
 * demais para o alinhamento exato casa só em ordem.
 */
export function alinharLinhas(antigas: readonly string[], novas: readonly string[]): Int32Array {
  const origem = new Int32Array(novas.length).fill(-1);
  let prefixo = 0;
  while (prefixo < antigas.length && prefixo < novas.length && antigas[prefixo] === novas[prefixo]) {
    origem[prefixo] = prefixo;
    prefixo += 1;
  }
  let sufixo = 0;
  while (sufixo < antigas.length - prefixo && sufixo < novas.length - prefixo && antigas[antigas.length - 1 - sufixo] === novas[novas.length - 1 - sufixo]) {
    origem[novas.length - 1 - sufixo] = antigas.length - 1 - sufixo;
    sufixo += 1;
  }
  const fimAntigo = antigas.length - sufixo;
  const fimNovo = novas.length - sufixo;
  /** Casa em ordem as linhas do trecho trocado `[i0, i1)` da base com as de `[j0, j1)` do novo. */
  const casarEmOrdem = (i0: number, i1: number, j0: number, j1: number): void => {
    const quantas = Math.min(i1 - i0, j1 - j0);
    for (let p = 0; p < quantas; p += 1) origem[j0 + p] = i0 + p;
  };
  const pares = linhasEmComum(antigas.slice(prefixo, fimAntigo), novas.slice(prefixo, fimNovo));
  if (pares === null) {
    casarEmOrdem(prefixo, fimAntigo, prefixo, fimNovo);
    return origem;
  }
  let i = prefixo;
  let j = prefixo;
  for (const [pi, pj] of pares) {
    casarEmOrdem(i, prefixo + pi, j, prefixo + pj);
    origem[prefixo + pj] = prefixo + pi;
    i = prefixo + pi + 1;
    j = prefixo + pj + 1;
  }
  casarEmOrdem(i, fimAntigo, j, fimNovo);
  return origem;
}

/**
 * Os fins das linhas do texto novo, dado o conteúdo que está em disco (a base): linha que já existia mantém o fim que tinha,
 * linha nova usa o dominante da base, e arquivo sem quebra usa LF (R-03.6). A quebra final e os espaços são do texto novo:
 * nada é acrescentado nem tirado aqui.
 */
export function finsDoTextoNovo(base: TextoEmLinhas, novas: readonly string[]): FimDeLinha[] {
  const quantos = Math.max(0, novas.length - 1);
  const { fimDeLinha: dominante, misto } = resumoDosFins(base.fins);
  // Arquivo de um fim só (o caso comum): toda quebra é esse fim, sem alinhar nada.
  if (!misto) return new Array<FimDeLinha>(quantos).fill(dominante);
  const origem = alinharLinhas(base.linhas, novas);
  const fins: FimDeLinha[] = [];
  for (let j = 0; j < quantos; j += 1) {
    const i = origem[j] ?? -1;
    // A última linha da base não tem fim: se deixou de ser a última, ganha o dominante.
    fins.push((i >= 0 ? base.fins[i] : undefined) ?? dominante);
  }
  return fins;
}
