import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

// Restrições globais do plano 03 e M-1: cor só por variável de tokens.css ou por TOKENS/PALETA do compartilhado. Em
// src/interface/**/*.{css,ts,tsx}, fora dos arquivos de tokens, não pode haver `#hex`, `rgb(`, `hsl(` (nem as outras
// funções de cor) nem nome de cor. No CSS olha só o valor das declarações (seletor `#raiz` não é cor); no TS e no TSX,
// só o conteúdo das strings (identificador, comentário e texto de JSX não são cor).

const RAIZ = resolve('src', 'interface');

/**
 * Os arquivos de tokens (e os testes de contraste deles, que calculam sobre valores literais). temas.css é o de tokens dos temas
 * (R-17.16): as cores dele são as de TEMAS, conferidas por estilo/temas.test.ts.
 */
const PERMITIDOS = new Set(
  ['estilo/tokens.css', 'estilo/temas.css', 'estilo/tokens.ts', 'estilo/pares-de-contraste.ts', 'estilo/CA-06.4.test.ts', 'estilo/CA-06.14.test.ts'].map((c) => c.split('/').join(sep)),
);

// Os 148 nomes de cor do CSS (CSS Color 4). `transparent` e `currentColor` não são cor literal e ficam de fora.
const NOMES_DE_COR =
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen'.split(
    ' ',
  );

const HEX = /(^|[^\w&#-])#[0-9a-f]{3,8}(?![\w-])/i;
const FUNCAO_DE_COR = /(^|[^\w-])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;
const NOME = new RegExp(`(^|[^\\w-])(${NOMES_DE_COR.join('|')})(?![\\w-])`, 'i');

/** Primeira cor literal no trecho, ou null. */
function corEm(trecho: string): string | null {
  for (const padrao of [HEX, FUNCAO_DE_COR, NOME]) {
    const achado = padrao.exec(trecho);
    if (achado) return achado[0].replace(/^[^#\w]/, '');
  }
  return null;
}

const semComentarios = (texto: string, tipo: 'css' | 'ts'): string =>
  tipo === 'css' ? texto.replace(/\/\*[\s\S]*?\*\//g, '') : texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

/** Os valores das declarações CSS (o que vem depois do primeiro `:` dentro de cada bloco). */
function valoresCss(texto: string): string[] {
  const corpos = [...semComentarios(texto, 'css').matchAll(/\{([^{}]*)\}/g)].map((m) => m[1] ?? '');
  return corpos.flatMap((corpo) => corpo.split(';').map((d) => d.slice(d.indexOf(':') + 1)).filter((v) => v.trim() !== ''));
}

/** O conteúdo das strings de um arquivo TS ou TSX (aspas simples, duplas e crase, sem aninhamento). */
function stringsTs(texto: string): string[] {
  return [...semComentarios(texto, 'ts').matchAll(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g)].map((m) => m[0].slice(1, -1));
}

export function coresLiterais(texto: string, tipo: 'css' | 'ts'): string[] {
  const trechos = tipo === 'css' ? valoresCss(texto) : stringsTs(texto);
  return trechos.map(corEm).filter((c): c is string => c !== null);
}

function arquivos(pasta: string): string[] {
  return readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
    const caminho = join(pasta, e.name);
    if (e.isDirectory()) return arquivos(caminho);
    return /\.(css|ts|tsx)$/.test(e.name) ? [caminho] : [];
  });
}

describe('detector de cor literal (autoteste)', () => {
  it('acusa hexadecimal, funções de cor e nomes no valor CSS', () => {
    expect(coresLiterais('.a { color: #fff; }', 'css')).toEqual(['#fff']);
    expect(coresLiterais('.a { background: rgba(0, 0, 0, 0.6); }', 'css')).toEqual(['rgba(']);
    expect(coresLiterais('.a { border: 1px solid hsl(0 0% 50%); }', 'css')).toEqual(['hsl(']);
    expect(coresLiterais('.a { box-shadow: 0 0 0 2px black; }', 'css')).toEqual(['black']);
    expect(coresLiterais('.a { color: color-mix(in srgb, var(--pc) 10%, White); }', 'css')).toEqual(['White']);
  });
  it('não acusa token, seletor de id, transparent, currentColor nem comentário', () => {
    expect(coresLiterais('#raiz, #add { color: var(--texto); background: transparent; fill: currentColor; } /* #fff red */', 'css')).toEqual([]);
    expect(coresLiterais('.a { color: color-mix(in srgb, var(--pc) 13%, var(--fundo)); }', 'css')).toEqual([]);
    expect(coresLiterais('.vermelho-claro { grid-area: tan-x; }', 'css')).toEqual([]);
  });
  it('acusa cor em string de TS e TSX, não em identificador, comentário ou classe com o nome', () => {
    expect(coresLiterais("const tema = { background: '#0f1115' };", 'ts')).toEqual(['#0f1115']);
    expect(coresLiterais('const c = `rgb(1, 2, 3)`;', 'ts')).toEqual(['rgb(']);
    expect(coresLiterais("<div style={{ color: 'red' }} />", 'ts')).toEqual(['red']);
    expect(coresLiterais("// '#fff'\nconst red = 1; const x = 'aviso--erro'; const y = 'linha-red-x';", 'ts')).toEqual([]);
    expect(coresLiterais("document.getElementById('raiz'); const a = 'Abrir projeto';", 'ts')).toEqual([]);
  });
});

describe('cores literais em src/interface (M-1)', () => {
  it('nenhuma fora dos arquivos de tokens', () => {
    const achados = arquivos(RAIZ)
      .filter((caminho) => !PERMITIDOS.has(relative(RAIZ, caminho)))
      .flatMap((caminho) => {
        const tipo = caminho.endsWith('.css') ? 'css' : 'ts';
        return coresLiterais(readFileSync(caminho, 'utf8'), tipo).map((cor) => `${relative(process.cwd(), caminho)}: ${cor}`);
      });
    expect(achados).toEqual([]);
  });
});
