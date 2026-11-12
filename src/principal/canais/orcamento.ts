// Medição da entrada de um canal com ORÇAMENTO. O valor chegou do renderer (não confiável) já desserializado; medi-lo com
// `JSON.stringify` o amplificaria (um array esparso de ~23 bytes no IPC viraria centenas de MB de "null,"). Aqui o valor é
// percorrido sem materializar nada, e a medição aborta assim que o custo passa do limite. Os tamanhos de texto e de array
// são conferidos ANTES de percorrer, e array esparso conta pelo `length`, não pelos elementos presentes.

/** Profundidade máxima de aninhamento aceita; o contrato usa no máximo 2 ou 3. */
const PROFUNDIDADE_MAXIMA = 32;

type Pendente = { valor: unknown; nivel: number };

const tipoDeObjetoSimples = (valor: object): boolean => {
  const prototipo = Object.getPrototypeOf(valor) as unknown;
  return prototipo === Object.prototype || prototipo === null;
};

/**
 * Verdadeiro se o valor cabe em `limiteBytes` (custo parecido com o do JSON em UTF-8) e só usa os tipos do contrato:
 * texto, número, booleano, nulo, array, objeto simples e dados binários. Qualquer outro tipo, aninhamento acima do
 * limite ou custo acima do limite devolve falso, sem percorrer o resto.
 */
export function cabeNoOrcamento(valor: unknown, limiteBytes: number): boolean {
  let restante = limiteBytes;
  const pilha: Pendente[] = [{ valor, nivel: 0 }];

  while (pilha.length > 0) {
    const { valor: atual, nivel } = pilha.pop() as Pendente;
    if (atual === undefined) continue;
    if (atual === null) {
      restante -= 4;
    } else if (typeof atual === 'string') {
      // Cada unidade do texto ocupa pelo menos 1 byte: texto com length acima do que resta nem é medido.
      if (atual.length > restante) return false;
      restante -= Buffer.byteLength(atual, 'utf8') + 2;
    } else if (typeof atual === 'number') {
      restante -= 8;
    } else if (typeof atual === 'boolean') {
      restante -= 5;
    } else if (typeof atual === 'object') {
      if (ArrayBuffer.isView(atual)) {
        restante -= atual.byteLength;
      } else if (atual instanceof ArrayBuffer) {
        restante -= atual.byteLength;
      } else if (Array.isArray(atual)) {
        if (nivel >= PROFUNDIDADE_MAXIMA) return false;
        // Um elemento custa pelo menos 1 byte (a vírgula), presente ou não: o length vale como custo.
        if (atual.length > restante) return false;
        restante -= atual.length + 2;
        if (restante < 0) return false;
        // Só os índices presentes são visitados (um array esparso não é percorrido posição a posição).
        for (const chave of Object.keys(atual)) pilha.push({ valor: atual[Number(chave)], nivel: nivel + 1 });
      } else if (tipoDeObjetoSimples(atual)) {
        if (nivel >= PROFUNDIDADE_MAXIMA) return false;
        const chaves = Object.keys(atual);
        // Cada chave custa pelo menos 4 bytes (aspas, dois-pontos e vírgula).
        if (chaves.length * 4 > restante) return false;
        restante -= 2;
        for (const chave of chaves) {
          if (chave.length > restante) return false;
          restante -= Buffer.byteLength(chave, 'utf8') + 4;
          if (restante < 0) return false;
          pilha.push({ valor: (atual as Record<string, unknown>)[chave], nivel: nivel + 1 });
        }
      } else {
        return false;
      }
    } else {
      // função, símbolo, bigint: o contrato não usa.
      return false;
    }
    if (restante < 0) return false;
  }
  return true;
}
