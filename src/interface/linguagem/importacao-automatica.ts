// Sugestões com importação automática (R-15.1, R-15.17, D-227). O servidor de TypeScript manda a sugestão de um símbolo de
// outro arquivo sem a linha de importação: ela vem quando o editor pede `completionItem/resolve` com o item escolhido. A
// fonte de sugestões do `@codemirror/lsp-client` 6.3.0 não faz esse pedido (só aplica `additionalTextEdits` que já vêm na
// lista). Esta fonte usa a do pacote e troca a aplicação das sugestões que o intermediário marcou com uma ficha: o texto
// entra na hora, como sempre, e a importação entra quando o servidor responder, no lugar certo mesmo que a pessoa já tenha
// continuado a digitar.
import { autocompletion, insertCompletionText, type Completion, type CompletionResult, type CompletionSource } from '@codemirror/autocomplete';
import { LSPPlugin, serverCompletionSource } from '@codemirror/lsp-client';
import { EditorState, StateEffect, StateField, type ChangeDesc, type Extension, type Text } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { ultimaListaDeSugestoes } from './cliente-do-projeto';

interface Posicao {
  line: number;
  character: number;
}
interface Edicao {
  range: { start: Posicao; end: Posicao };
  newText: string;
}
interface ItemComFicha {
  label: string;
  kind?: number;
  insertTextFormat?: number;
  additionalTextEdits?: unknown;
  data: { mimic: number };
}

const ehItemComFicha = (item: unknown): item is ItemComFicha => {
  const candidato = item as Partial<ItemComFicha> | null;
  return candidato !== null && typeof candidato === 'object' && typeof candidato.label === 'string' && typeof candidato.data?.mimic === 'number';
};

/**
 * Importações esperando a resposta do servidor: para cada uma, as mudanças do texto desde o instante em que a sugestão foi
 * aceita (com a própria inserção). É o que leva a posição da importação, calculada no texto de antes, ao texto de agora.
 */
const comecar = StateEffect.define<number>();
const terminar = StateEffect.define<number>();
const pendentes = StateField.define<ReadonlyMap<number, ChangeDesc>>({
  create: () => new Map(),
  update(mapa, transacao) {
    let novo: Map<number, ChangeDesc> | null = null;
    if (transacao.docChanged && mapa.size > 0) {
      novo = new Map();
      for (const [id, mudancas] of mapa) novo.set(id, mudancas.composeDesc(transacao.changes.desc));
    }
    for (const efeito of transacao.effects) {
      if (efeito.is(comecar)) (novo ??= new Map(mapa)).set(efeito.value, transacao.changes.desc);
      else if (efeito.is(terminar)) (novo ??= new Map(mapa)).delete(efeito.value);
    }
    return novo ?? mapa;
  },
});

/** Posição do protocolo no texto, ou `null` se ela não existe nele (o servidor via outro texto). */
function deslocamento(texto: Text, posicao: Posicao): number | null {
  if (posicao.line >= texto.lines) return null;
  const linha = texto.line(posicao.line + 1);
  return posicao.character > linha.length ? null : linha.from + posicao.character;
}

let proximaImportacao = 0;

/** Aplica a sugestão (o texto, já) e pede a importação dela; chegando, entra mapeada pelas mudanças desde então. */
function aplicarComImportacao(plugin: LSPPlugin, item: ItemComFicha, texto: string) {
  return (view: EditorView, _completion: Completion, from: number, to: number): void => {
    const id = ++proximaImportacao;
    const antes = view.state.doc;
    view.dispatch({ ...insertCompletionText(view.state, texto, from, to), effects: comecar.of(id) });
    const pedido = { label: item.label, ...(item.kind === undefined ? {} : { kind: item.kind }), data: item.data };
    void plugin.client.request<typeof pedido, { additionalTextEdits?: Edicao[] } | null>('completionItem/resolve', pedido).then(
      (resolvido) => {
        // A aba saiu do editor enquanto o servidor respondia: o estado de agora é o de outra aba, e a importação fica de fora.
        const mudancas = view.state.field(pendentes, false)?.get(id);
        if (!mudancas) return;
        const alteracoes = [];
        for (const edicao of resolvido?.additionalTextEdits ?? []) {
          const de = deslocamento(antes, edicao.range.start);
          const ate = deslocamento(antes, edicao.range.end);
          // Um trecho que a pessoa já mexeu não é sobrescrito: a importação fica de fora.
          if (de === null || ate === null || de > ate || mudancas.touchesRange(de, ate)) continue;
          alteracoes.push({ from: mudancas.mapPos(de, -1), to: mudancas.mapPos(ate, 1), insert: edicao.newText });
        }
        view.dispatch({ changes: alteracoes, effects: terminar.of(id), userEvent: 'input.complete' });
      },
      () => {
        if (view.state.field(pendentes, false)?.has(id)) view.dispatch({ effects: terminar.of(id) });
      },
    );
  };
}

/**
 * A fonte do pacote com a troca: cada opção cujo item tem ficha (e que o pacote aplicaria como texto simples) passa a pedir a
 * importação ao ser aceita. Item com trecho (`insertTextFormat` 2) ou com as edições já na lista fica como o pacote fez.
 */
const fonteComImportacao: CompletionSource = async (contexto) => {
  const resultado = (await serverCompletionSource(contexto)) as CompletionResult | null;
  const plugin = contexto.view ? LSPPlugin.get(contexto.view) : null;
  if (!resultado || !plugin) return resultado;
  const lista = ultimaListaDeSugestoes(plugin.client);
  if (!lista || lista.uri !== plugin.uri || lista.itens.length !== resultado.options.length) return resultado;
  const opcoes = resultado.options.map((opcao, i) => {
    const item = lista.itens[i];
    if (!ehItemComFicha(item) || item.insertTextFormat === 2 || item.additionalTextEdits !== undefined || opcao.displayLabel !== item.label) return opcao;
    if (opcao.apply !== undefined && typeof opcao.apply !== 'string') return opcao;
    return { ...opcao, apply: aplicarComImportacao(plugin, item, opcao.apply ?? opcao.label) };
  });
  return { ...resultado, options: opcoes };
};

/** No lugar de `serverCompletion()` do pacote: a mesma fonte, com a importação automática, e o campo das pendentes. */
export function sugestoesComImportacao(): Extension {
  return [autocompletion(), EditorState.languageData.of(() => [{ autocomplete: fonteComImportacao }]), pendentes];
}
