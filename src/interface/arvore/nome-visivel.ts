/** R-02.12 e D-155: o nome do disco sempre como texto; caractere invisível ganha um marcador visível. */
export type ParteDoNome = { tipo: 'texto'; texto: string } | { tipo: 'marcador'; simbolo: string; codigo: string };

const DEL = 0x7f;
const SIMBOLO_DE_DEL = 0x2421;
const BASE_DOS_SIMBOLOS_DE_CONTROLE = 0x2400;

/** `Bidi_Control` (UTS #44), mais U+200B a U+200D, U+2028, U+2029 e U+FEFF. */
function ehInvisivelComum(c: number): boolean {
  return (
    (c >= 0x80 && c <= 0x9f) ||
    c === 0x061c ||
    (c >= 0x200b && c <= 0x200f) ||
    c === 0x2028 ||
    c === 0x2029 ||
    (c >= 0x202a && c <= 0x202e) ||
    (c >= 0x2066 && c <= 0x2069) ||
    c === 0xfeff
  );
}

function codigoDe(c: number): string {
  return `U+${c.toString(16).toUpperCase().padStart(4, '0')}`;
}

function marcadorDe(c: number): ParteDoNome | null {
  if (c <= 0x1f) return { tipo: 'marcador', simbolo: String.fromCodePoint(BASE_DOS_SIMBOLOS_DE_CONTROLE + c), codigo: codigoDe(c) };
  if (c === DEL) return { tipo: 'marcador', simbolo: String.fromCodePoint(SIMBOLO_DE_DEL), codigo: codigoDe(c) };
  if (ehInvisivelComum(c)) return { tipo: 'marcador', simbolo: `⟨${codigoDe(c)}⟩`, codigo: codigoDe(c) };
  return null;
}

const ZWJ = 0x200d;
const PICTOGRAMA = /\p{Extended_Pictographic}/u;
/** Seletor de variação ou tom de pele: fica entre o pictograma e o ZWJ numa sequência de emoji. */
const MODIFICADOR_DE_EMOJI = /^(?:️|\p{Emoji_Modifier})$/u;

/** ZWJ que junta dois pictogramas (emoji composto, como família ou profissão) faz parte do desenho e não é marcado. */
function zwjDeEmoji(caracteres: readonly string[], indice: number): boolean {
  const seguinte = caracteres[indice + 1];
  if (seguinte === undefined || !PICTOGRAMA.test(seguinte)) return false;
  let anterior = indice - 1;
  while (anterior >= 0 && MODIFICADOR_DE_EMOJI.test(caracteres[anterior] ?? '')) anterior -= 1;
  const antes = caracteres[anterior];
  return antes !== undefined && PICTOGRAMA.test(antes);
}

export function partesDoNome(nome: string): ParteDoNome[] {
  const partes: ParteDoNome[] = [];
  const caracteres = [...nome];
  let texto = '';
  for (const [indice, caractere] of caracteres.entries()) {
    const codigo = caractere.codePointAt(0) ?? 0;
    const marcador = codigo === ZWJ && zwjDeEmoji(caracteres, indice) ? null : marcadorDe(codigo);
    if (marcador === null) {
      texto += caractere;
      continue;
    }
    if (texto !== '') partes.push({ tipo: 'texto', texto });
    texto = '';
    partes.push(marcador);
  }
  if (texto !== '') partes.push({ tipo: 'texto', texto });
  return partes;
}
