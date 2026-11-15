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

/**
 * Todo `Default_Ignorable_Code_Point` (UTS #44): hífen suave, U+2060 a U+2064, U+180E, preenchedores Hangul (U+115F, U+1160,
 * U+3164, U+FFA0), seletores de variação, tags (U+E0000 em diante) e os demais. As exceções de emoji ficam em `parteDeEmoji`.
 */
const IGNORAVEL = /^\p{Default_Ignorable_Code_Point}$/u;

function codigoDe(c: number): string {
  return `U+${c.toString(16).toUpperCase().padStart(4, '0')}`;
}

function marcadorDe(caractere: string, c: number): ParteDoNome | null {
  if (c <= 0x1f) return { tipo: 'marcador', simbolo: String.fromCodePoint(BASE_DOS_SIMBOLOS_DE_CONTROLE + c), codigo: codigoDe(c) };
  if (c === DEL) return { tipo: 'marcador', simbolo: String.fromCodePoint(SIMBOLO_DE_DEL), codigo: codigoDe(c) };
  if (ehInvisivelComum(c) || IGNORAVEL.test(caractere)) return { tipo: 'marcador', simbolo: `⟨${codigoDe(c)}⟩`, codigo: codigoDe(c) };
  return null;
}

const ZWJ = 0x200d;
const SELETOR_DE_TEXTO = 0xfe0e;
const SELETOR_DE_EMOJI = 0xfe0f;
const BANDEIRA_PRETA = 0x1f3f4;
const PRIMEIRA_TAG = 0xe0020;
const ULTIMA_TAG = 0xe007e;
const FIM_DAS_TAGS = 0xe007f;
const TECLA = '⃣';
const PICTOGRAMA = /\p{Extended_Pictographic}/u;
/** Caractere que tem forma de emoji (`Emoji`): aceita o seletor de variação logo depois. */
const COM_FORMA_DE_EMOJI = /^\p{Emoji}$/u;
/** Dígito, `#` e `*` só são emoji como tecla (seletor seguido de U+20E3). */
const BASE_DE_TECLA = /^[0-9#*]$/;
/** Seletor de variação ou tom de pele: fica entre o pictograma e o ZWJ numa sequência de emoji. */
const MODIFICADOR_DE_EMOJI = /^(?:\uFE0F|\p{Emoji_Modifier})$/u;

/** ZWJ que junta dois pictogramas (emoji composto, como família ou profissão) faz parte do desenho e não é marcado. */
function zwjDeEmoji(caracteres: readonly string[], indice: number): boolean {
  const seguinte = caracteres[indice + 1];
  if (seguinte === undefined || !PICTOGRAMA.test(seguinte)) return false;
  let anterior = indice - 1;
  while (anterior >= 0 && MODIFICADOR_DE_EMOJI.test(caracteres[anterior] ?? '')) anterior -= 1;
  const antes = caracteres[anterior];
  return antes !== undefined && PICTOGRAMA.test(antes);
}

/** U+FE0E ou U+FE0F logo depois de um pictograma ou de um caractere com forma de emoji (dígito só como tecla). */
function seletorDeEmoji(caracteres: readonly string[], indice: number): boolean {
  const antes = caracteres[indice - 1];
  if (antes === undefined) return false;
  if (BASE_DE_TECLA.test(antes)) return caracteres[indice + 1] === TECLA;
  return PICTOGRAMA.test(antes) || COM_FORMA_DE_EMOJI.test(antes);
}

const ehTag = (c: number): boolean => c >= PRIMEIRA_TAG && c <= ULTIMA_TAG;

/** Tag (U+E0020 a U+E007F) de uma bandeira de subdivisão: só tags entre ela e um U+1F3F4 (o fim exige ao menos uma tag). */
function tagDeBandeira(caracteres: readonly string[], indice: number, c: number): boolean {
  let anterior = indice - 1;
  while (anterior >= 0 && ehTag(caracteres[anterior]?.codePointAt(0) ?? 0)) anterior -= 1;
  if (c === FIM_DAS_TAGS && anterior === indice - 1) return false;
  return caracteres[anterior]?.codePointAt(0) === BANDEIRA_PRETA;
}

/** Ignorável que faz parte de um emoji e por isso não é marcado. */
function parteDeEmoji(caracteres: readonly string[], indice: number, c: number): boolean {
  if (c === ZWJ) return zwjDeEmoji(caracteres, indice);
  if (c === SELETOR_DE_EMOJI || c === SELETOR_DE_TEXTO) return seletorDeEmoji(caracteres, indice);
  if (ehTag(c) || c === FIM_DAS_TAGS) return tagDeBandeira(caracteres, indice, c);
  return false;
}

export function partesDoNome(nome: string): ParteDoNome[] {
  const partes: ParteDoNome[] = [];
  const caracteres = [...nome];
  let texto = '';
  for (const [indice, caractere] of caracteres.entries()) {
    const codigo = caractere.codePointAt(0) ?? 0;
    const marcador = parteDeEmoji(caracteres, indice, codigo) ? null : marcadorDe(caractere, codigo);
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

/** O nome numa linha de texto puro, com o marcador no lugar de cada caractere invisível (título da janela e dicas). */
export function nomeEmTexto(nome: string): string {
  return partesDoNome(nome)
    .map((parte) => (parte.tipo === 'texto' ? parte.texto : parte.simbolo))
    .join('');
}
