// Colagem no terminal (R-05.6), em regras puras: o texto colado é conteúdo não confiável (veio de outro programa ou de uma
// página) e vai virar digitação. Aqui ele perde os caracteres de controle e se decide se precisa de confirmação; quem
// envolve o texto nos marcadores de colagem delimitada é o xterm (`Terminal.paste`), quando o programa a ligou.

/**
 * Tira os caracteres de controle, menos tabulação e quebra de linha: C0 (inclusive ESC, o que desarma o marcador de fim de
 * colagem delimitada `ESC [ 201 ~` embutido no texto, CA-05.14), DEL e C1. As quebras `\r\n` e `\r` viram `\n`.
 */
export function limparColagem(texto: string): string {
  let limpo = '';
  for (const caractere of texto.replace(/\r\n?/g, '\n')) {
    const codigo = caractere.codePointAt(0) ?? 0;
    const controle = codigo < 0x20 || (codigo >= 0x7f && codigo <= 0x9f);
    if (!controle || codigo === 0x09 || codigo === 0x0a) limpo += caractere;
  }
  return limpo;
}

/** O texto (já limpo) tem quebra de linha: num programa sem colagem delimitada, cada uma vale um Enter. */
export function temVariasLinhas(texto: string): boolean {
  return texto.includes('\n');
}

export interface PlanoDeColagem {
  /** O que vai ao terminal, já limpo; vazio: nada a colar. */
  texto: string;
  /** Várias linhas num programa sem colagem delimitada: só cola depois da confirmação, que mostra o texto. */
  confirmar: boolean;
}

/** O que fazer com o texto da área de transferência, conforme o programa ligou ou não a colagem delimitada. */
export function planejarColagem(bruto: string, colagemDelimitada: boolean): PlanoDeColagem {
  const texto = limparColagem(bruto);
  return { texto, confirmar: texto !== '' && !colagemDelimitada && temVariasLinhas(texto) };
}
