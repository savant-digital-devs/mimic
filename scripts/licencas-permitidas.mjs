// A lista de licenças permitidas e a leitura de expressões SPDX, comuns à conferência das dependências
// (licencas.mjs) e à dos ícones copiados (verificar-icones.mjs).
export const PERMITIDAS = ['MIT', 'APACHE-2.0', 'BSD', 'ISC', '0BSD', 'CC0', 'BLUEOAK'];

export function permitida(identificador) {
  const alvo = identificador.toUpperCase();
  return PERMITIDAS.some((p) => alvo === p || alvo.startsWith(`${p}-`) || alvo.startsWith(`${p}.`));
}

/** Aceita expressões SPDX: basta uma alternativa de um OR; um AND exige todas. */
export function expressaoPermitida(expressao) {
  const limpa = expressao.replace(/[()]/g, ' ').trim();
  return limpa.split(/\s+OR\s+/i).some((alternativa) => alternativa.split(/\s+AND\s+/i).every((id) => permitida(id.trim())));
}
