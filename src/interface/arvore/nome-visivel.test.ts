import { describe, expect, it } from 'vitest';
import { partesDoNome, type ParteDoNome } from './nome-visivel';

// Plano 04, tarefa 7 (dívida D-143): R-02.12 e D-155. Todo caractere invisível no fonte vai por escape `\u{...}`.

const texto = (t: string): ParteDoNome => ({ tipo: 'texto', texto: t });
/** Marcador `⟨U+XXXX⟩` dos invisíveis que não são C0 nem DEL. */
const marca = (codigo: string): ParteDoNome => ({ tipo: 'marcador', simbolo: `\u{27E8}${codigo}\u{27E9}`, codigo });
const controle = (simbolo: string, codigo: string): ParteDoNome => ({ tipo: 'marcador', simbolo, codigo });

describe('CA-02.7: nome visível', () => {
  it('a<U+202E>b dá texto, marcador com código U+202E e texto, ESC dá ␛, DEL dá ␡, U+200B dá marcador, HTML e emoji composto ficam como texto', () => {
    expect(partesDoNome('a\u{202E}b')).toEqual([texto('a'), marca('U+202E'), texto('b')]);
    expect(partesDoNome('a\u{202E}b')[1]).toEqual({ tipo: 'marcador', simbolo: '⟨U+202E⟩', codigo: 'U+202E' });
    expect(partesDoNome('\u{1B}')).toEqual([controle('\u{241B}', 'U+001B')]);
    expect(partesDoNome('\u{1B}')[0]).toMatchObject({ simbolo: '␛' });
    expect(partesDoNome('\u{7F}')).toEqual([controle('\u{2421}', 'U+007F')]);
    expect(partesDoNome('\u{7F}')[0]).toMatchObject({ simbolo: '␡' });
    expect(partesDoNome('\u{200B}x')).toEqual([marca('U+200B'), texto('x')]);
    expect(partesDoNome('<b>x</b>')).toEqual([texto('<b>x</b>')]);
    const familia = '\u{1F468}\u{200D}\u{1F469}\u{200D}\u{1F467}';
    expect(partesDoNome(familia)).toEqual([texto(familia)]);
  });
});

describe('nome visível', () => {
  it('a extensão invertida gpj<U+202E>exe mostra o marcador entre gpj e exe', () => {
    expect(partesDoNome('gpj\u{202E}exe')).toEqual([texto('gpj'), marca('U+202E'), texto('exe')]);
  });

  it('C0 inteiro vira o símbolo de controle U+2400 + código, com o código em quatro dígitos', () => {
    expect(partesDoNome('\u{0}')).toEqual([controle('\u{2400}', 'U+0000')]);
    expect(partesDoNome('a\tb')).toEqual([texto('a'), controle('\u{2409}', 'U+0009'), texto('b')]);
    expect(partesDoNome('\u{A}')).toEqual([controle('\u{240A}', 'U+000A')]);
    expect(partesDoNome('\u{1F}')).toEqual([controle('\u{241F}', 'U+001F')]);
    // O espaço (U+0020) não é controle.
    expect(partesDoNome('a b')).toEqual([texto('a b')]);
  });

  it('C1, Bidi_Control, U+200B a U+200F, U+2028, U+2029 e U+FEFF viram ⟨U+XXXX⟩ em maiúsculas', () => {
    const casos: Array<[string, string]> = [
      ['\u{80}', 'U+0080'],
      ['\u{85}', 'U+0085'],
      ['\u{9F}', 'U+009F'],
      ['\u{61C}', 'U+061C'],
      ['\u{200B}', 'U+200B'],
      ['\u{200C}', 'U+200C'],
      ['\u{200D}', 'U+200D'],
      ['\u{200E}', 'U+200E'],
      ['\u{200F}', 'U+200F'],
      ['\u{2028}', 'U+2028'],
      ['\u{2029}', 'U+2029'],
      ['\u{202A}', 'U+202A'],
      ['\u{202B}', 'U+202B'],
      ['\u{202C}', 'U+202C'],
      ['\u{202D}', 'U+202D'],
      ['\u{2066}', 'U+2066'],
      ['\u{2067}', 'U+2067'],
      ['\u{2068}', 'U+2068'],
      ['\u{2069}', 'U+2069'],
      ['\u{FEFF}', 'U+FEFF'],
    ];
    for (const [caractere, codigo] of casos) expect(partesDoNome(`x${caractere}y`), codigo).toEqual([texto('x'), marca(codigo), texto('y')]);
  });

  it('todo Default_Ignorable fora de emoji vira marcador: hífen suave, U+2060 a U+2064, U+180E, Hangul, seletores e tags', () => {
    const casos: Array<[string, string]> = [
      ['\u{AD}', 'U+00AD'],
      ['\u{34F}', 'U+034F'],
      ['\u{115F}', 'U+115F'],
      ['\u{1160}', 'U+1160'],
      ['\u{180E}', 'U+180E'],
      ['\u{2060}', 'U+2060'],
      ['\u{2064}', 'U+2064'],
      ['\u{3164}', 'U+3164'],
      ['\u{FE00}', 'U+FE00'],
      ['\u{FFA0}', 'U+FFA0'],
      ['\u{E0001}', 'U+E0001'],
      ['\u{E0067}', 'U+E0067'],
      ['\u{E0100}', 'U+E0100'],
    ];
    for (const [caractere, codigo] of casos) expect(partesDoNome(`a${caractere}b`), codigo).toEqual([texto('a'), marca(codigo), texto('b')]);
  });

  it('emoji com ZWJ, tom de pele, seletor de variação, tecla e bandeira de subdivisão ficam como texto', () => {
    const emojis = [
      // Profissão com tom de pele: o ZWJ vem depois do modificador.
      '\u{1F469}\u{1F3FD}\u{200D}\u{1F4BB}',
      // Coração vermelho com o seletor de emoji, e com ZWJ depois do seletor (coração em chamas).
      '\u{2764}\u{FE0F}',
      '\u{2764}\u{FE0F}\u{200D}\u{1F525}',
      // Seletor de texto num caractere com forma de emoji.
      '\u{263A}\u{FE0E}',
      // Teclas 1️⃣, #️⃣ e *️⃣.
      '1\u{FE0F}\u{20E3}',
      '#\u{FE0F}\u{20E3}',
      '*\u{FE0F}\u{20E3}',
      // Bandeira da Inglaterra (U+1F3F4 + tags g b e n g + fim).
      '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}',
    ];
    for (const emoji of emojis) expect(partesDoNome(`n${emoji}.ts`), emoji).toEqual([texto(`n${emoji}.ts`)]);
  });

  it('as mesmas peças fora do emoji são marcadas: ZWJ entre letras, seletor depois de letra ou de dígito sem tecla, tag sem bandeira', () => {
    expect(partesDoNome('a\u{200D}b')).toEqual([texto('a'), marca('U+200D'), texto('b')]);
    expect(partesDoNome('\u{1F468}\u{200D}a')).toEqual([texto('\u{1F468}'), marca('U+200D'), texto('a')]);
    expect(partesDoNome('a\u{200D}\u{1F468}')).toEqual([texto('a'), marca('U+200D'), texto('\u{1F468}')]);
    expect(partesDoNome('\u{FE0F}a')).toEqual([marca('U+FE0F'), texto('a')]);
    expect(partesDoNome('a\u{FE0F}')).toEqual([texto('a'), marca('U+FE0F')]);
    expect(partesDoNome('1\u{FE0F}')).toEqual([texto('1'), marca('U+FE0F')]);
    expect(partesDoNome('a\u{E0067}\u{E007F}')).toEqual([texto('a'), marca('U+E0067'), marca('U+E007F')]);
    // U+1F3F4 seguido direto do fim das tags: o fim exige ao menos uma tag.
    expect(partesDoNome('\u{1F3F4}\u{E007F}')).toEqual([texto('\u{1F3F4}'), marca('U+E007F')]);
  });

  it('texto vizinho fica numa parte só, marcadores seguidos não deixam texto vazio e nome vazio não dá parte', () => {
    expect(partesDoNome('ab\u{1}\u{2}cd')).toEqual([texto('ab'), controle('\u{2401}', 'U+0001'), controle('\u{2402}', 'U+0002'), texto('cd')]);
    expect(partesDoNome('Ápice çé.md')).toEqual([texto('Ápice çé.md')]);
    expect(partesDoNome('')).toEqual([]);
  });
});
