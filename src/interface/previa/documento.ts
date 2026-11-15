// O documento do preview de Markdown (F-11): o texto da aba vira uma árvore de blocos e trechos de uma lista fechada (R-11.1,
// R-11.3, D-051, D-066), e é essa árvore que a interface desenha, elemento por elemento. Nada aqui produz HTML: o analisador é o
// `@lezer/markdown` (o mesmo do realce do editor, já no pacote), e o que ele não reconhece como um dos elementos da lista vira
// texto. HTML embutido (em bloco, em linha, comentário, instrução de processamento) aparece como o texto que está no arquivo.
// Puro: sem React e sem DOM, para ser testado só com texto.
import type { SyntaxNode } from '@lezer/common';
import { GFM, parser } from '@lezer/markdown';

export type Alinhamento = 'esquerda' | 'centro' | 'direita' | null;

/** Um pedaço de linha. A lista é fechada: é tudo o que o preview sabe desenhar dentro de um parágrafo (R-11.1). */
export type Trecho =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'enfase'; filhos: Trecho[] }
  | { tipo: 'forte'; filhos: Trecho[] }
  | { tipo: 'riscado'; filhos: Trecho[] }
  | { tipo: 'codigo'; texto: string }
  | { tipo: 'quebra' }
  | { tipo: 'link'; destino: string; filhos: Trecho[] }
  | { tipo: 'imagem'; destino: string; alternativo: string };

export interface ItemDeLista {
  /** Caixa de tarefa (só leitura): marcada, desmarcada, ou `null` no item comum. */
  tarefa: boolean | null;
  blocos: Bloco[];
}

/** Um bloco do documento. Também é uma lista fechada (R-11.1); `literal` é o HTML embutido, mostrado como texto (D-066). */
export type Bloco =
  | { tipo: 'titulo'; nivel: 1 | 2 | 3 | 4 | 5 | 6; ancora: string; filhos: Trecho[] }
  | { tipo: 'paragrafo'; filhos: Trecho[] }
  | { tipo: 'citacao'; blocos: Bloco[] }
  | { tipo: 'lista'; ordenada: boolean; inicio: number | null; justa: boolean; itens: ItemDeLista[] }
  | { tipo: 'codigo'; linguagem: string; texto: string }
  | { tipo: 'linha' }
  | { tipo: 'tabela'; alinhamentos: Alinhamento[]; cabecalho: Trecho[][]; linhas: Trecho[][][] }
  | { tipo: 'literal'; texto: string };

export interface DocumentoDaPrevia {
  blocos: Bloco[];
}

const analisador = parser.configure([GFM]);

/** Além disto, o que estiver aninhado vira texto: citação dentro de citação sem fim não derruba o desenho. */
const PROFUNDIDADE_MAXIMA = 40;

/** Nós que são só a marcação: não aparecem no documento. */
const MARCAS: ReadonlySet<string> = new Set(['HeaderMark', 'QuoteMark', 'ListMark', 'LinkMark', 'EmphasisMark', 'CodeMark', 'StrikethroughMark', 'TaskMarker', 'TableDelimiter', 'LinkTitle', 'LinkLabel', 'CodeInfo']);

/** As entidades mais comuns; as demais ficam como estão no texto (não há tabela completa sem passar por HTML). */
const ENTIDADES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  copy: '©',
  reg: '®',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  laquo: '«',
  raquo: '»',
};

function entidade(texto: string): string {
  const nome = texto.slice(1, -1);
  if (nome.startsWith('#')) {
    const codigo = /^#x/i.test(nome) ? Number.parseInt(nome.slice(2), 16) : Number.parseInt(nome.slice(1), 10);
    if (!Number.isInteger(codigo) || codigo <= 0 || codigo > 0x10ffff || (codigo >= 0xd800 && codigo <= 0xdfff)) return '�';
    return String.fromCodePoint(codigo);
  }
  return ENTIDADES[nome] ?? texto;
}

/** Só o texto de uma linha de trechos (o texto alternativo de uma imagem, a âncora de um título). */
export function textoDosTrechos(trechos: readonly Trecho[]): string {
  let texto = '';
  for (const trecho of trechos) {
    if (trecho.tipo === 'texto' || trecho.tipo === 'codigo') texto += trecho.texto;
    else if (trecho.tipo === 'quebra') texto += ' ';
    else if (trecho.tipo === 'imagem') texto += trecho.alternativo;
    else texto += textoDosTrechos(trecho.filhos);
  }
  return texto;
}

/** A âncora de um título, como os sites de código a montam: minúsculas, sem pontuação, espaços viram hífen. */
export function ancoraDoTitulo(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
    .replace(/\s+/g, '-');
}

/** A chave de uma referência de link (`[texto][chave]`): sem diferença de caixa nem de espaços. */
const chaveDaReferencia = (rotulo: string): string => rotulo.trim().replace(/\s+/g, ' ').toLowerCase();

/** O destino como está escrito: sem os `<>` em volta e sem a barra de escape antes de pontuação. */
const limparDestino = (bruto: string): string => bruto.replace(/^<(.*)>$/s, '$1').replace(/\\([!-/:-@[-`{-~])/g, '$1');

/** Endereço solto no texto (GFM): `www.` ganha `http://` e e-mail ganha `mailto:` (que o ponto único de links bloqueia). */
function destinoDoEnderecoSolto(endereco: string): string {
  if (/^www\./i.test(endereco)) return `http://${endereco}`;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(endereco) && endereco.includes('@')) return `mailto:${endereco}`;
  return endereco;
}

function empurrarTexto(trechos: Trecho[], texto: string): void {
  if (texto === '') return;
  const ultimo = trechos[trechos.length - 1];
  if (ultimo?.tipo === 'texto') ultimo.texto += texto;
  else trechos.push({ tipo: 'texto', texto });
}

/** Tira os espaços das pontas de uma linha de trechos (o espaço depois do `#` de um título, por exemplo). */
function aparar(trechos: Trecho[]): Trecho[] {
  const primeiro = trechos[0];
  if (primeiro?.tipo === 'texto') primeiro.texto = primeiro.texto.trimStart();
  const ultimo = trechos[trechos.length - 1];
  if (ultimo?.tipo === 'texto') ultimo.texto = ultimo.texto.trimEnd();
  return trechos.filter((trecho) => trecho.tipo !== 'texto' || trecho.texto !== '');
}

/** Monta o documento do preview a partir do texto da aba (quebras de linha já em `\n`, D-171). */
export function montarDocumento(texto: string): DocumentoDaPrevia {
  const arvore = analisador.parse(texto);
  const fatia = (de: number, ate: number): string => texto.slice(de, ate);
  const ancoras = new Map<string, number>();

  // As definições `[chave]: destino` valem para o documento inteiro, onde quer que estejam.
  const referencias = new Map<string, string>();
  arvore.iterate({
    enter(no) {
      if (no.name !== 'LinkReference') return;
      const rotulo = no.node.getChild('LinkLabel');
      const destino = no.node.getChild('URL');
      if (rotulo && destino) {
        const chave = chaveDaReferencia(fatia(rotulo.from + 1, rotulo.to - 1));
        if (!referencias.has(chave)) referencias.set(chave, limparDestino(fatia(destino.from, destino.to)));
      }
      return false;
    },
  });

  /** O conteúdo de um link ou de uma imagem (entre `[` e `]`) e o destino dele, ou `null` no destino se não há. */
  const partesDoLink = (no: SyntaxNode, nivel: number): { filhos: Trecho[]; destino: string | null; fimDoConteudo: number } => {
    const marcas = no.getChildren('LinkMark');
    const abre = marcas[0];
    const fecha = marcas[1];
    const de = abre ? abre.to : no.from;
    const ate = fecha ? fecha.from : no.to;
    const filhos = trechosDe(no, de, ate, nivel + 1);
    const url = no.getChild('URL');
    if (url) return { filhos, destino: limparDestino(fatia(url.from, url.to)), fimDoConteudo: ate };
    // Sem destino escrito: `[texto][chave]` ou só `[chave]`. Só é link se a chave foi definida no documento.
    const rotulo = no.getChild('LinkLabel');
    const escrito = rotulo ? fatia(rotulo.from + 1, rotulo.to - 1) : '';
    const chave = chaveDaReferencia(escrito === '' ? fatia(de, ate) : escrito);
    return { filhos, destino: referencias.get(chave) ?? null, fimDoConteudo: ate };
  };

  /** Os trechos dos filhos de `no` que caem entre `de` e `ate`; o que há entre um filho e outro é texto. */
  function trechosDe(no: SyntaxNode, de: number, ate: number, nivel: number): Trecho[] {
    const trechos: Trecho[] = [];
    if (nivel > PROFUNDIDADE_MAXIMA) {
      empurrarTexto(trechos, fatia(de, ate));
      return trechos;
    }
    let posicao = de;
    for (let filho = no.firstChild; filho; filho = filho.nextSibling) {
      if (filho.to <= de || filho.from >= ate) continue;
      empurrarTexto(trechos, fatia(posicao, Math.max(posicao, filho.from)));
      posicao = Math.max(posicao, filho.to);
      const nome = filho.name;
      if (MARCAS.has(nome)) continue;
      if (nome === 'Emphasis') trechos.push({ tipo: 'enfase', filhos: trechosDe(filho, filho.from, filho.to, nivel + 1) });
      else if (nome === 'StrongEmphasis') trechos.push({ tipo: 'forte', filhos: trechosDe(filho, filho.from, filho.to, nivel + 1) });
      else if (nome === 'Strikethrough') trechos.push({ tipo: 'riscado', filhos: trechosDe(filho, filho.from, filho.to, nivel + 1) });
      else if (nome === 'InlineCode') {
        const marcas = filho.getChildren('CodeMark');
        const dentro = fatia(marcas[0]?.to ?? filho.from, marcas[marcas.length - 1]?.from ?? filho.to).replace(/\n/g, ' ');
        // Um espaço de cada lado sai, se há os dois e o código não é só espaço (é como se escreve um acento grave dentro dele).
        trechos.push({ tipo: 'codigo', texto: /^ .* $/s.test(dentro) && dentro.trim() !== '' ? dentro.slice(1, -1) : dentro });
      } else if (nome === 'HardBreak') trechos.push({ tipo: 'quebra' });
      else if (nome === 'Escape') empurrarTexto(trechos, fatia(filho.from + 1, filho.to));
      else if (nome === 'Entity') empurrarTexto(trechos, entidade(fatia(filho.from, filho.to)));
      else if (nome === 'Link') {
        const { filhos, destino } = partesDoLink(filho, nivel);
        if (destino !== null) trechos.push({ tipo: 'link', destino, filhos });
        else {
          // Colchetes que não são link (`[opcional]`): ficam como texto, com o que há dentro desenhado normalmente.
          empurrarTexto(trechos, '[');
          for (const trecho of filhos) {
            if (trecho.tipo === 'texto') empurrarTexto(trechos, trecho.texto);
            else trechos.push(trecho);
          }
          const rotulo = filho.getChild('LinkLabel');
          empurrarTexto(trechos, `]${rotulo ? fatia(rotulo.from, rotulo.to) : ''}`);
        }
      } else if (nome === 'Image') {
        const { filhos, destino } = partesDoLink(filho, nivel);
        if (destino !== null) trechos.push({ tipo: 'imagem', destino, alternativo: textoDosTrechos(filhos) });
        else empurrarTexto(trechos, fatia(filho.from, filho.to));
      } else if (nome === 'Autolink') {
        const url = filho.getChild('URL');
        const endereco = url ? fatia(url.from, url.to) : fatia(filho.from, filho.to);
        trechos.push({ tipo: 'link', destino: destinoDoEnderecoSolto(endereco), filhos: [{ tipo: 'texto', texto: endereco }] });
      } else if (nome === 'URL') {
        const endereco = fatia(filho.from, filho.to);
        trechos.push({ tipo: 'link', destino: destinoDoEnderecoSolto(endereco), filhos: [{ tipo: 'texto', texto: endereco }] });
      }
      // HTML em linha, comentário e qualquer nó que não está na lista: o texto como está no arquivo (D-066, R-11.3).
      else empurrarTexto(trechos, fatia(filho.from, filho.to));
    }
    empurrarTexto(trechos, fatia(posicao, Math.max(posicao, ate)));
    return trechos;
  }

  const titulo = (nivel: number, filhos: Trecho[]): Bloco => {
    const base = ancoraDoTitulo(textoDosTrechos(filhos));
    // Título repetido ganha `-1`, `-2`…, para cada âncora levar a um só lugar.
    const vezes = ancoras.get(base) ?? 0;
    ancoras.set(base, vezes + 1);
    return { tipo: 'titulo', nivel: Math.min(6, Math.max(1, nivel)) as 1 | 2 | 3 | 4 | 5 | 6, ancora: vezes === 0 ? base : `${base}-${vezes}`, filhos };
  };

  /** O código de um bloco: os pedaços de texto do analisador, já sem a cerca, a indentação e as marcas de citação. */
  const textoDoCodigo = (no: SyntaxNode): string =>
    no
      .getChildren('CodeText')
      .map((pedaco) => fatia(pedaco.from, pedaco.to))
      .join('');

  /** As células de uma linha de tabela; célula vazia (dois `|` seguidos) não tem nó próprio e entra vazia. */
  const celulasDe = (linha: SyntaxNode, nivel: number): Trecho[][] => {
    const celulas: Trecho[][] = [];
    let houveDivisor = false;
    let houveCelula = false;
    for (let filho = linha.firstChild; filho; filho = filho.nextSibling) {
      if (filho.name === 'TableDelimiter') {
        if (houveDivisor && !houveCelula) celulas.push([]);
        houveDivisor = true;
        houveCelula = false;
      } else if (filho.name === 'TableCell') {
        celulas.push(aparar(trechosDe(filho, filho.from, filho.to, nivel + 1)));
        houveCelula = true;
      }
    }
    return celulas;
  };

  const alinhamentosDe = (divisor: string): Alinhamento[] =>
    divisor
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((coluna): Alinhamento => {
        const c = coluna.trim();
        if (c.startsWith(':') && c.endsWith(':')) return 'centro';
        if (c.endsWith(':')) return 'direita';
        return c.startsWith(':') ? 'esquerda' : null;
      });

  const temLinhaEmBranco = (de: number, ate: number): boolean => /\n[ \t>]*\n/.test(fatia(de, ate));

  function lista(no: SyntaxNode, ordenada: boolean, nivel: number): Bloco {
    const itens: ItemDeLista[] = [];
    let justa = true;
    let inicio: number | null = null;
    let anterior: SyntaxNode | null = null;
    for (const item of no.getChildren('ListItem')) {
      if (anterior && temLinhaEmBranco(anterior.to, item.from)) justa = false;
      anterior = item;
      if (ordenada && inicio === null) {
        const marca = item.getChild('ListMark');
        const numero = marca ? Number.parseInt(fatia(marca.from, marca.to), 10) : Number.NaN;
        inicio = Number.isInteger(numero) && numero >= 0 && numero < 1_000_000_000 ? numero : 1;
      }
      let tarefa: boolean | null = null;
      const blocos: Bloco[] = [];
      let blocoAnterior: SyntaxNode | null = null;
      for (let filho = item.firstChild; filho; filho = filho.nextSibling) {
        if (filho.name === 'ListMark') continue;
        if (blocoAnterior && temLinhaEmBranco(blocoAnterior.to, filho.from)) justa = false;
        blocoAnterior = filho;
        if (filho.name === 'Task') {
          const marca = filho.getChild('TaskMarker');
          tarefa = marca ? /x/i.test(fatia(marca.from, marca.to)) : false;
          blocos.push({ tipo: 'paragrafo', filhos: aparar(trechosDe(filho, marca ? marca.to : filho.from, filho.to, nivel + 1)) });
        } else blocos.push(...blocoDe(filho, nivel + 1));
      }
      itens.push({ tarefa, blocos });
    }
    return { tipo: 'lista', ordenada, inicio, justa, itens };
  }

  /** O bloco de um nó (ou nenhum, para o que é só definição ou marca). O que não está na lista vira texto. */
  function blocoDe(no: SyntaxNode, nivel: number): Bloco[] {
    const nome = no.name;
    if (nivel > PROFUNDIDADE_MAXIMA) return [{ tipo: 'literal', texto: fatia(no.from, no.to) }];
    if (nome === 'Paragraph') return [{ tipo: 'paragrafo', filhos: aparar(trechosDe(no, no.from, no.to, nivel)) }];
    const atx = /^ATXHeading([1-6])$/.exec(nome);
    if (atx) {
      const marcas = no.getChildren('HeaderMark');
      const abre = marcas[0];
      const fecha = marcas.length > 1 ? marcas[marcas.length - 1] : undefined;
      return [titulo(Number(atx[1]), aparar(trechosDe(no, abre ? abre.to : no.from, fecha ? fecha.from : no.to, nivel)))];
    }
    const setext = /^SetextHeading([12])$/.exec(nome);
    if (setext) {
      const marca = no.getChild('HeaderMark');
      return [titulo(Number(setext[1]), aparar(trechosDe(no, no.from, marca ? marca.from : no.to, nivel)))];
    }
    if (nome === 'Blockquote') return [{ tipo: 'citacao', blocos: blocosDe(no, nivel + 1) }];
    if (nome === 'BulletList') return [lista(no, false, nivel)];
    if (nome === 'OrderedList') return [lista(no, true, nivel)];
    if (nome === 'FencedCode') {
      const info = no.getChild('CodeInfo');
      return [{ tipo: 'codigo', linguagem: info ? (fatia(info.from, info.to).trim().split(/\s+/)[0] ?? '') : '', texto: textoDoCodigo(no) }];
    }
    if (nome === 'CodeBlock') return [{ tipo: 'codigo', linguagem: '', texto: textoDoCodigo(no) }];
    if (nome === 'HorizontalRule') return [{ tipo: 'linha' }];
    if (nome === 'Table') {
      const cabecalho = no.getChild('TableHeader');
      const divisor = no.getChild('TableDelimiter');
      return [
        {
          tipo: 'tabela',
          alinhamentos: divisor ? alinhamentosDe(fatia(divisor.from, divisor.to)) : [],
          cabecalho: cabecalho ? celulasDe(cabecalho, nivel) : [],
          linhas: no.getChildren('TableRow').map((linha) => celulasDe(linha, nivel)),
        },
      ];
    }
    if (nome === 'LinkReference' || MARCAS.has(nome)) return [];
    // HTML em bloco, comentário, instrução de processamento e o que mais o analisador vier a ter: texto (D-066, R-11.3).
    return [{ tipo: 'literal', texto: fatia(no.from, no.to) }];
  }

  function blocosDe(no: SyntaxNode, nivel: number): Bloco[] {
    const blocos: Bloco[] = [];
    for (let filho = no.firstChild; filho; filho = filho.nextSibling) blocos.push(...blocoDe(filho, nivel));
    return blocos;
  }

  return { blocos: blocosDe(arvore.topNode, 0) };
}
