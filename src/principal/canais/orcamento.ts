// Medição da entrada de um canal com ORÇAMENTO. O valor chegou do renderer (não confiável) já desserializado; medi-lo com
// `JSON.stringify` o amplificaria (um array esparso de ~23 bytes no IPC viraria centenas de MB de "null,"). Aqui o valor é
// percorrido sem materializar nada, e a medição aborta assim que o custo passa do limite.
//
// Regras de custo (parecidas com as do JSON em UTF-8), sempre COBRADAS ANTES de enumerar ou empilhar:
// - array: cada posição custa pelo menos 5 (o "null," de um buraco ou de um undefined), então o `length` já diz se cabe;
//   array esparso conta pelo `length`, não pelos elementos presentes. Array com propriedade não indexada é recusado.
// - objeto: cada chave custa pelo menos 4 e o número de chaves é contado com `for...in`, que aborta ao passar do orçamento
//   (nunca uma lista com todas as chaves).
// - texto: o `length` já diz se cabe (cada unidade ocupa pelo menos 1 byte) antes de medir os bytes UTF-8.
// - dados binários: conta o buffer INTEIRO por baixo da vista (o clone estruturado leva o buffer todo).
// - cada visita é cobrada: o mesmo objeto referenciado muitas vezes (um DAG) é percorrido de novo pelo zod, então custa de novo.
// - profundidade máxima 32; tipos que o contrato não usa (Map, Set, Date, Error, classes, função, símbolo, bigint) são recusados.

const PROFUNDIDADE_MAXIMA = 32;
/** Custo mínimo de uma posição de array: o `null,` do JSON. */
const CUSTO_DE_POSICAO = 5;
const CUSTO_MINIMO_DE_CHAVE = 4;

interface Contenedor {
  valor: object;
  nivel: number;
}

const ehIndice = (chave: string): boolean => /^(?:0|[1-9]\d*)$/.test(chave) && Number(chave) < 2 ** 32 - 1;

/**
 * Verdadeiro se o valor cabe em `limiteBytes` e só usa os tipos do contrato: texto, número, booleano, nulo, array, objeto
 * simples e dados binários. Qualquer outro tipo, aninhamento acima do limite ou custo acima do limite devolve falso, sem
 * percorrer o resto.
 */
export function cabeNoOrcamento(valor: unknown, limiteBytes: number): boolean {
  let restante = limiteBytes;
  const pilha: Contenedor[] = [];

  /** Cobra um valor que não é contêiner e devolve falso se estourou; contêiner vai para a pilha. `emArray`: undefined custa uma posição. */
  const visitar = (atual: unknown, nivel: number, emArray: boolean): boolean => {
    if (atual === undefined) {
      if (emArray) restante -= CUSTO_DE_POSICAO;
    } else if (atual === null) {
      restante -= 4;
    } else if (typeof atual === 'string') {
      if (atual.length > restante) return false;
      restante -= Buffer.byteLength(atual, 'utf8') + 2;
    } else if (typeof atual === 'number') {
      restante -= 8;
    } else if (typeof atual === 'boolean') {
      restante -= 5;
    } else if (typeof atual === 'object') {
      if (ArrayBuffer.isView(atual)) {
        restante -= atual.buffer.byteLength;
      } else if (atual instanceof ArrayBuffer) {
        restante -= atual.byteLength;
      } else if (Array.isArray(atual) || Object.getPrototypeOf(atual) === Object.prototype || Object.getPrototypeOf(atual) === null) {
        if (nivel >= PROFUNDIDADE_MAXIMA) return false;
        pilha.push({ valor: atual, nivel });
      } else {
        return false;
      }
    } else {
      // função, símbolo, bigint: o contrato não usa.
      return false;
    }
    return restante >= 0;
  };

  if (!visitar(valor, 0, false)) return false;

  while (pilha.length > 0) {
    const { valor: atual, nivel } = pilha.pop() as Contenedor;
    if (Array.isArray(atual)) {
      // Cobra o length ANTES de enumerar qualquer coisa: o array esparso e o array denso de undefined morrem aqui.
      if (atual.length * CUSTO_DE_POSICAO > restante) return false;
      restante -= 2;
      // Já cabe: o length é no máximo ~200 mil. Propriedade não indexada (a.extra) não faz parte do contrato.
      for (const chave of Object.keys(atual)) if (!ehIndice(chave)) return false;
      for (let i = 0; i < atual.length; i += 1) {
        if (!visitar(atual[i], nivel + 1, true)) return false;
      }
    } else {
      restante -= 2;
      let quantas = 0;
      const objeto = atual as Record<string, unknown>;
      // for...in com contador: aborta ao passar do orçamento, sem montar a lista de chaves.
      for (const chave in objeto) {
        if (!Object.hasOwn(objeto, chave)) continue;
        quantas += 1;
        if (quantas * CUSTO_MINIMO_DE_CHAVE > restante) return false;
        if (chave.length > restante) return false;
        restante -= Buffer.byteLength(chave, 'utf8') + CUSTO_MINIMO_DE_CHAVE;
        if (!visitar(objeto[chave], nivel + 1, false)) return false;
      }
    }
    if (restante < 0) return false;
  }
  return true;
}
