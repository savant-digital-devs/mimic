// Links `http` e `https` escritos na saída do terminal (R-05.7). O xterm só reconhece sozinho o link embutido por sequência
// de escape; o endereço em texto é achado aqui, linha por linha (juntando a linha que quebrou na largura do terminal), sem
// dependência nova. Achar não abre nada: abrir é Ctrl+clique, e passa pelo ponto único do principal (`links.abrir`).

/** Um endereço dentro de um texto: posições em unidades UTF-16, `fim` exclusivo. */
export interface LinkNoTexto {
  inicio: number;
  fim: number;
  url: string;
}

// Até o primeiro espaço, aspas, sinal de menor ou maior, crase, chave, barra vertical, barra invertida, circunflexo ou controle.
// eslint-disable-next-line no-control-regex
const ENDERECO = /https?:\/\/[^\s"'<>`{}|\\^\u0000-\u001f\u007f]+/gi;
/** Pontuação que costuma fechar a frase, e não o endereço. */
const SOBRA_NO_FIM = /[.,;:!?'"]+$/;

/** Parêntese ou colchete de fechar no fim só fica se o endereço tem o de abrir (a frase "(veja https://x.y)" não o leva). */
function semFechoSolto(url: string): string {
  let atual = url;
  for (;;) {
    const ultimo = atual.at(-1);
    const abre = ultimo === ')' ? '(' : ultimo === ']' ? '[' : null;
    if (abre === null) return atual;
    const abertos = atual.split(abre).length - 1;
    const fechados = atual.split(ultimo!).length - 1;
    if (fechados <= abertos) return atual;
    atual = atual.slice(0, -1).replace(SOBRA_NO_FIM, '');
  }
}

export function acharLinks(texto: string): LinkNoTexto[] {
  const achados: LinkNoTexto[] = [];
  for (const casamento of texto.matchAll(ENDERECO)) {
    const url = semFechoSolto(casamento[0].replace(SOBRA_NO_FIM, ''));
    // Só o esquema e as barras não são endereço.
    if (!/^https?:\/\/[^/?#]/i.test(url)) continue;
    achados.push({ inicio: casamento.index, fim: casamento.index + url.length, url });
  }
  return achados;
}

/** O que se lê de uma célula e de uma linha do buffer do xterm (`IBufferLine` e `IBufferCell` cumprem). */
export interface LinhaDoBuffer {
  readonly isWrapped: boolean;
  readonly length: number;
  getCell(x: number): { getChars(): string; getWidth(): number } | undefined;
}

export interface BufferDeLinhas {
  readonly length: number;
  getLine(y: number): LinhaDoBuffer | undefined;
}

/** Posição no buffer como o xterm a quer num link: coluna e linha contadas a partir de 1. */
export interface PosicaoNoBuffer {
  x: number;
  y: number;
}

export interface LinkNaSaida {
  url: string;
  inicio: PosicaoNoBuffer;
  /** Última célula do endereço (inclusive). */
  fim: PosicaoNoBuffer;
}

/** Quantas linhas de continuação entram na busca de um endereço (um endereço não passa disso, e a busca fica barata). */
const MAXIMO_DE_LINHAS_JUNTAS = 32;

/**
 * Os endereços que tocam a linha `numero` (a partir de 1) do buffer. Junta a linha lógica inteira (a que quebrou na largura
 * do terminal continua nas seguintes) e guarda de que célula veio cada trecho do texto: célula larga ocupa duas colunas e
 * um caractere fora do plano básico ocupa duas unidades de texto, então posição no texto não é coluna.
 */
export function linksDaLinha(buffer: BufferDeLinhas, numero: number): LinkNaSaida[] {
  let primeira = numero - 1;
  if (!buffer.getLine(primeira)) return [];
  while (primeira > 0 && buffer.getLine(primeira)?.isWrapped && numero - 1 - primeira < MAXIMO_DE_LINHAS_JUNTAS) primeira--;
  let ultima = numero - 1;
  while (ultima + 1 < buffer.length && buffer.getLine(ultima + 1)?.isWrapped && ultima - (numero - 1) < MAXIMO_DE_LINHAS_JUNTAS) ultima++;

  let texto = '';
  /** Para cada unidade do texto, a célula de onde veio. */
  const celulas: PosicaoNoBuffer[] = [];
  for (let y = primeira; y <= ultima; y++) {
    const linha = buffer.getLine(y);
    if (!linha) continue;
    for (let x = 0; x < linha.length; x++) {
      const celula = linha.getCell(x);
      // Largura zero: a segunda metade de um caractere largo, que já entrou com a primeira.
      if (!celula || celula.getWidth() === 0) continue;
      const caracteres = celula.getChars() || ' ';
      texto += caracteres;
      for (let i = 0; i < caracteres.length; i++) celulas.push({ x: x + 1, y: y + 1 });
    }
  }

  const links: LinkNaSaida[] = [];
  for (const { inicio, fim, url } of acharLinks(texto)) {
    const de = celulas[inicio];
    const ate = celulas[fim - 1];
    if (!de || !ate) continue;
    if (de.y > numero || ate.y < numero) continue;
    links.push({ url, inicio: de, fim: ate });
  }
  return links;
}
