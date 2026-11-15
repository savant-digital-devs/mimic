// O `EditorState` do CodeMirror 6 de cada aba de texto (R-03.2, R-03.3): linguagem pela extensão, cores fixas pelos tokens
// (D-063: o código não é tingido pelo projeto; só o cursor leva `--pc`), indentação detectada, histórico de desfazer próprio
// (o estado fica guardado por aba, então o histórico sobrevive à troca de aba e de projeto), fechamento de pares, numeração de
// linha, marcador de caractere invisível e a busca da aba. Tudo que é cor ou medida sai de `var(--token)`.
//
// Estilos e a política de conteúdo (D-176): o CodeMirror monta as regras dele por folha de estilo construída
// (`adoptedStyleSheets`, CSSOM) e, onde isso não existe, por um `<style>` com o nonce de `EditorView.cspNonce`. Nada aqui usa
// atributo `style` nem relaxa a política.
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentLess, indentMore, isolateHistory } from '@codemirror/commands';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { json } from '@codemirror/lang-json';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import { sql } from '@codemirror/lang-sql';
import { yaml } from '@codemirror/lang-yaml';
import { HighlightStyle, indentOnInput, indentUnit, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
import { powerShell } from '@codemirror/legacy-modes/mode/powershell';
import { shell } from '@codemirror/legacy-modes/mode/shell';
import { EditorSelection, EditorState, Transaction, type Extension, type TransactionSpec } from '@codemirror/state';
import { EditorView, highlightActiveLine, highlightActiveLineGutter, highlightSpecialChars, keymap, lineNumbers, type Command, type KeyBinding } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { caractereInvisivel, editorDe } from '../../compartilhado/textos';
import { lerNonce } from '../seguranca/nonce-de-estilos';
import type { Indentacao } from './indentacao';
import type { IdDeLinguagem } from './linguagens';
import { extensaoDeLocalizar } from './localizar';

/** Largura com que uma tabulação é desenhada em arquivo indentado por tabulação (provisório, D-178). */
const LARGURA_DA_TABULACAO = 4;

function linguagem(id: IdDeLinguagem): Extension {
  switch (id) {
    case 'typescript':
      return javascript({ typescript: true });
    case 'tsx':
      return javascript({ typescript: true, jsx: true });
    case 'javascript':
      return javascript();
    case 'jsx':
      return javascript({ jsx: true });
    case 'json':
      return json();
    case 'html':
      return html();
    case 'css':
      return css();
    case 'markdown':
      return markdown();
    case 'sql':
      return sql();
    case 'yaml':
      return yaml();
    case 'python':
      return python();
    case 'shell':
      return StreamLanguage.define(shell);
    case 'powershell':
      return StreamLanguage.define(powerShell);
    case 'texto':
      return [];
  }
}

/** As cinco cores fixas do realce (tokens.md, "Realce de sintaxe"); o que não entra aqui fica em `--texto`. */
const realce = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier, t.self, t.attributeName, t.heading, t.processingInstruction], color: 'var(--sintaxe-palavra)' },
  { tag: [t.string, t.special(t.string), t.regexp, t.attributeValue, t.character, t.url, t.link], color: 'var(--sintaxe-texto)' },
  { tag: [t.comment, t.meta, t.documentMeta], color: 'var(--sintaxe-comentario)', fontStyle: 'italic' },
  { tag: [t.number, t.bool, t.null, t.atom, t.unit, t.color, t.escape, t.monospace], color: 'var(--sintaxe-numero)' },
  { tag: [t.typeName, t.className, t.namespace, t.tagName, t.standard(t.name)], color: 'var(--sintaxe-tipo)' },
  { tag: t.heading, fontWeight: 'var(--peso-forte)' },
  { tag: t.strong, fontWeight: 'var(--peso-forte)' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through' },
]);

/** A aparência do editor pelos tokens: `.code` e `.ln` do mockup, linha do cursor `--linha-atual`, cursor `--pc`. */
const tema = EditorView.theme(
  {
    '&': { height: '100%', color: 'var(--texto)', backgroundColor: 'var(--fundo)', fontSize: 'var(--tamanho-codigo)' },
    '&.cm-focused': { outline: 'none' },
    '.cm-scroller': { fontFamily: 'var(--fonte-codigo)', lineHeight: 'var(--altura-linha-codigo)', overflow: 'auto' },
    '.cm-content': { padding: 'var(--espaco-5) 0', caretColor: 'var(--pc)' },
    '.cm-line': { padding: '0 var(--espaco-7) 0 0' },
    '.cm-content ::selection, .cm-line::selection': { backgroundColor: 'var(--selecao-texto)' },
    '.cm-gutters': { color: 'var(--fraco)', backgroundColor: 'var(--fundo)', border: 'none' },
    '.cm-lineNumbers .cm-gutterElement': { minWidth: '40px', padding: '0 var(--espaco-7) 0 var(--espaco-4)' },
    '.cm-activeLine': { backgroundColor: 'var(--linha-atual)' },
    '.cm-activeLineGutter': { color: 'var(--texto)', backgroundColor: 'var(--linha-atual)' },
    // R-04.5: as ocorrências com contorno (3:1) e a atual com fundo cheio e contorno claro.
    '.cm-ocorrencia': { outline: '1px solid var(--borda-controle)', borderRadius: 'var(--espaco-1)' },
    '.cm-ocorrencia-atual': { outline: '1px solid var(--texto)', backgroundColor: 'var(--selecao-texto)' },
    // CA-03.18: o marcador do caractere invisível, como na árvore (`--fraco`).
    '.cm-invisivel': { color: 'var(--fraco)' },
  },
  { dark: true },
);

const BARRA = String.fromCharCode(0x5c);

/**
 * Caracteres de controle, de largura zero e de inversão de direção (R-03.3, CA-03.18), os mesmos da árvore
 * (`arvore/nome-visivel.ts`). O U+200D entre dois pictogramas faz parte do emoji composto e não é marcado. Tabulação e
 * quebra de linha ficam de fora. A expressão é montada pelos códigos, para o próprio caractere invisível não ficar neste
 * arquivo.
 */
const u = (codigo: number): string => `${BARRA}u{${codigo.toString(16)}}`;
const de = (inicio: number, fim: number): string => `${u(inicio)}-${u(fim)}`;
const ZWJ = u(0x200d);
const PICTOGRAMA = `${BARRA}p{Extended_Pictographic}`;
const INVISIVEIS = new RegExp(
  `[${de(0x00, 0x08)}${de(0x0b, 0x1f)}${de(0x7f, 0x9f)}${u(0xad)}${u(0x61c)}${de(0x200b, 0x200c)}${de(0x200e, 0x200f)}${de(0x2028, 0x2029)}` +
    `${de(0x202a, 0x202e)}${de(0x2060, 0x2064)}${de(0x2066, 0x2069)}${u(0xfeff)}]` +
    `|${ZWJ}(?!${PICTOGRAMA})|(?<![${PICTOGRAMA}${u(0xfe0f)}${de(0x1f3fb, 0x1f3ff)}])${ZWJ}`,
  'gu',
);

/** O marcador: texto no lugar do caractere (nunca HTML), com o código para o leitor de tela. */
function marcador(codigo: number): HTMLElement {
  const nome = `U+${codigo.toString(16).toUpperCase().padStart(4, '0')}`;
  const elemento = document.createElement('span');
  elemento.className = 'cm-invisivel';
  elemento.textContent = codigo <= 0x1f ? String.fromCodePoint(0x2400 + codigo) : codigo === 0x7f ? '␡' : `⟨${nome}⟩`;
  elemento.setAttribute('aria-label', caractereInvisivel(nome));
  return elemento;
}

/** Tab (CA-03.16): sem seleção, insere a indentação do arquivo no cursor (espaços até a próxima parada); com seleção, recua as linhas. */
function inserirIndentacao(indentacao: Indentacao): Command {
  return (view) => {
    const { state } = view;
    if (state.readOnly) return false;
    if (state.selection.ranges.some((faixa) => !faixa.empty)) return indentMore(view);
    view.dispatch(
      state.changeByRange((faixa) => {
        let texto = '\t';
        if (indentacao.tipo === 'espacos') {
          const linha = state.doc.lineAt(faixa.head);
          const coluna = faixa.head - linha.from;
          texto = ' '.repeat(indentacao.n - (coluna % indentacao.n));
        }
        return { changes: { from: faixa.head, insert: texto }, range: EditorSelection.cursor(faixa.head + texto.length) };
      }),
      { scrollIntoView: true, userEvent: 'input' },
    );
    return true;
  };
}

/**
 * As teclas padrão do CodeMirror menos as que são do Mimic com o foco no editor: Ctrl+Shift+K é o painel de contexto
 * ("apagar linha" não existe na v1, R-06.8), e as combinações com Ctrl+Alt ficam de fora porque AltGr chega como Ctrl+Alt
 * no Windows (R-06.7). Ctrl+/ (comentar linha), Ctrl+Z e Ctrl+Y vêm daqui e do histórico.
 */
const TECLAS_FORA = new Set(['Shift-Mod-k', 'Mod-Alt-\\']);
const teclasPadrao: readonly KeyBinding[] = defaultKeymap.filter((tecla) => tecla.key === undefined || !TECLAS_FORA.has(tecla.key));

/**
 * A transação que troca o texto da aba pelo que está no disco (R-03.8, D-056): o texto inteiro, como um passo próprio do
 * histórico de desfazer (Ctrl+Z devolve o texto anterior de uma vez, sem se juntar à digitação vizinha), com o cursor na
 * mesma linha e coluna se ainda existirem, senão no fim do arquivo. Vale também em aba somente leitura (não é edição da pessoa).
 */
export function montarRecarga(estado: EditorState, texto: string): TransactionSpec {
  const novo = estado.toText(texto);
  const cabeca = estado.selection.main.head;
  const linhaAntiga = estado.doc.lineAt(cabeca);
  const coluna = cabeca - linhaAntiga.from;
  let cursor = novo.length;
  if (linhaAntiga.number <= novo.lines) {
    const linha = novo.line(linhaAntiga.number);
    if (coluna <= linha.length) cursor = linha.from + coluna;
  }
  return {
    changes: { from: 0, to: estado.doc.length, insert: novo },
    selection: EditorSelection.cursor(cursor),
    annotations: [isolateHistory.of('full'), Transaction.addToHistory.of(true), Transaction.userEvent.of('mimic.recarga')],
  };
}

export interface OpcoesDoEstado {
  texto: string;
  nome: string;
  linguagem: IdDeLinguagem;
  indentacao: Indentacao;
  somenteLeitura: boolean;
}

/** O estado inicial de uma aba de texto. As quebras do `texto` já são `\n` (D-171): não há `lineSeparator`. */
export function criarEstadoDeTexto(opcoes: OpcoesDoEstado): EditorState {
  const nonce = lerNonce();
  const tabulacao = opcoes.indentacao.tipo === 'tabulacao';
  return EditorState.create({
    doc: opcoes.texto,
    extensions: [
      nonce === undefined ? [] : EditorView.cspNonce.of(nonce),
      EditorState.readOnly.of(opcoes.somenteLeitura),
      EditorState.tabSize.of(opcoes.indentacao.tipo === 'espacos' ? opcoes.indentacao.n : LARGURA_DA_TABULACAO),
      indentUnit.of(tabulacao ? '\t' : ' '.repeat(opcoes.indentacao.tipo === 'espacos' ? opcoes.indentacao.n : 2)),
      // R-03.3: sem quebra visual de linha, exceto em Markdown.
      opcoes.linguagem === 'markdown' ? EditorView.lineWrapping : [],
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      highlightSpecialChars({ specialChars: INVISIVEIS, render: (codigo) => marcador(codigo) }),
      history(),
      indentOnInput(),
      closeBrackets(),
      linguagem(opcoes.linguagem),
      syntaxHighlighting(realce),
      extensaoDeLocalizar,
      keymap.of([...closeBracketsKeymap, { key: 'Tab', run: inserirIndentacao(opcoes.indentacao), shift: indentLess }, ...historyKeymap, ...teclasPadrao]),
      tema,
      // O conteúdo é o alvo do foco da região "editor" (F6, troca de visão, abrir arquivo): `data-foco` e `tabindex`.
      EditorView.contentAttributes.of({ 'data-foco': 'codigo', 'data-foco-inicial': '', tabindex: '0', 'aria-label': editorDe(opcoes.nome) }),
    ],
  });
}
