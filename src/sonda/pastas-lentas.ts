// Pastas "lentas" do artefato de teste (D-128): a sonda espera o tempo pedido antes de verificar a pasta, e o principal
// estende o prazo dela na mesma medida, para o estado "verificando" durar o bastante para ser observado (montagem
// `projeto-verificando`). Este módulo só interpreta o valor; a variável de ambiente é lida pela sonda e pelo principal
// SÓ dentro de `if (__MIMIC_TESTE__)`, para o nome dela sumir do artefato de uso diário (I14, CA-G.12). Puro: sem Node.

/** Teto da demora: um valor maior é descartado (nada fica preso para sempre por engano). */
export const PRAZO_MAXIMO_DA_PASTA_LENTA_MS = 10 * 60_000;

/** Lê `{ "<caminho>": <ms> }`; o que não é objeto, ou entrada fora de 1 ms ao teto, é ignorado. Caminho comparado exatamente. */
export function lerPastasLentas(texto: string | undefined): Map<string, number> {
  const lentas = new Map<string, number>();
  if (!texto) return lentas;
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return lentas;
  }
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) return lentas;
  for (const [caminho, ms] of Object.entries(bruto)) {
    if (caminho !== '' && typeof ms === 'number' && Number.isInteger(ms) && ms >= 1 && ms <= PRAZO_MAXIMO_DA_PASTA_LENTA_MS) lentas.set(caminho, ms);
  }
  return lentas;
}

/** O prazo que o principal dá à verificação: para a pasta lenta, o normal conta depois da demora. */
export function prazoDaVerificacao(caminho: string, limiteMs: number, lentas: ReadonlyMap<string, number>): number {
  const demora = lentas.get(caminho);
  return demora === undefined ? limiteMs : demora + limiteMs;
}
