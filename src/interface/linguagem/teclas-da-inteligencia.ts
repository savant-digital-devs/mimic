// Teclas e avisos da inteligência de linguagem no editor (R-06.8, R-15.17, R-15.18, CA-15.21, CA-D.11), por cima das extensões
// do `@codemirror/lsp-client`, que não trazem: "Carregando sugestões…" e "Nenhuma sugestão" no pedido manual, a ordem do Esc
// (lista de sugestões, ajuda de parâmetros, informação, barra de localizar), a informação fechando ao rolar, Ctrl+K Ctrl+I
// para a informação e o erro no cursor sem o mouse, F8 e Shift+F8 entre os problemas, Ctrl+Shift+Espaço e Alt+seta na ajuda
// de parâmetros. Só entra no estado de aba com inteligência (aba somente leitura não tem nada disto, R-15.11).
import { closeCompletion, completionStatus, currentCompletions, startCompletion } from '@codemirror/autocomplete';
import { nextDiagnostic, previousDiagnostic } from '@codemirror/lint';
import { nextSignature, prevSignature, showSignatureHelp, signatureHelp } from '@codemirror/lsp-client';
import { Compartment, Prec, StateEffect, StateField, type Extension } from '@codemirror/state';
import { activateHover, closeHoverTooltips, EditorView, hasHoverTooltips, keymap, showTooltip, ViewPlugin, type Command, type Tooltip } from '@codemirror/view';
import type { EstadoDoServidor } from '../../compartilhado/linguagem/contrato';
import { CARREGANDO_SUGESTOES, NENHUMA_SUGESTAO } from '../../compartilhado/textos';

/** O aviso curto junto do cursor ("Carregando sugestões…", "Nenhuma sugestão"); some na próxima tecla ou movimento. */
const mostrarAviso = StateEffect.define<{ pos: number; texto: string } | null>();

const campoDoAviso = StateField.define<Tooltip | null>({
  create: () => null,
  update(atual, transacao) {
    for (const efeito of transacao.effects) {
      if (!efeito.is(mostrarAviso)) continue;
      const aviso = efeito.value;
      if (aviso === null) return null;
      return {
        pos: aviso.pos,
        above: false,
        create() {
          const dom = document.createElement('div');
          dom.className = 'cm-aviso-da-inteligencia';
          // Leitor de tela: o aviso é anunciado sem tirar o foco do texto.
          dom.setAttribute('role', 'status');
          dom.textContent = aviso.texto;
          return { dom };
        },
      };
    }
    return atual !== null && (transacao.docChanged || transacao.selection !== undefined) ? null : atual;
  },
  provide: (campo) => showTooltip.from(campo),
});

/** O aviso curto junto do cursor; também o das ações da fatia 14 ("Nenhuma referência encontrada", "Renomeando…"). */
export const avisar = (view: EditorView, texto: string | null): void => view.dispatch({ effects: mostrarAviso.of(texto === null ? null : { pos: view.state.selection.main.head, texto }) });

/**
 * Vigia do pedido manual de sugestões (R-15.17): depois de Ctrl+Espaço, quando nenhum pedido está em andamento e a lista não
 * tem nada, mostra "Nenhuma sugestão". Qualquer tecla que mude o texto ou o cursor encerra a espera.
 */
const vigiaDoPedido = ViewPlugin.fromClass(
  class {
    esperando = false;
    update(atualizacao: { view: EditorView; docChanged: boolean; selectionSet: boolean }) {
      if (!this.esperando) return;
      if (atualizacao.docChanged || atualizacao.selectionSet) {
        this.esperando = false;
        return;
      }
      const { state } = atualizacao.view;
      if (completionStatus(state) === 'pending') return;
      this.esperando = false;
      if (currentCompletions(state).length > 0) return;
      // Não se despacha dentro de uma atualização: o aviso entra logo depois.
      const view = atualizacao.view;
      queueMicrotask(() => avisar(view, NENHUMA_SUGESTAO));
    }
  },
);

/** Estados em que o servidor ainda vai responder: o pedido manual mostra "Carregando sugestões…" (R-15.17). */
const AINDA_INICIANDO: ReadonlySet<EstadoDoServidor> = new Set(['parado', 'iniciando', 'reiniciando']);

/**
 * A ajuda de parâmetros num compartimento: o pacote não exporta como fechá-la, e a spec pede que o Esc feche (R-15.18).
 * Reconfigurar o compartimento para vazio e de volta recria o campo dela sem nenhuma assinatura aberta.
 */
const compartimentoDaAjuda = new Compartment();
const ajudaDeParametros = (): Extension => signatureHelp({ keymap: false });

/** A ajuda de parâmetros está na tela (o campo dela é interno do pacote: a caixa desenhada é o sinal). */
const ajudaAberta = (view: EditorView): boolean => view.dom.querySelector('.cm-lsp-signature-tooltip') !== null;

const fecharAjuda = (view: EditorView): void => {
  view.dispatch({ effects: compartimentoDaAjuda.reconfigure([]) });
  view.dispatch({ effects: compartimentoDaAjuda.reconfigure(ajudaDeParametros()) });
};

/**
 * Esc (R-15.18): a lista de sugestões fecha antes, pela tecla do próprio pacote de sugestões (precedência mais alta); depois a
 * ajuda de parâmetros; depois a informação (a do mouse, a de Ctrl+K Ctrl+I e o aviso curto). Sem nada disso, a tecla segue
 * para a barra de localizar (`AreaDoEditor`).
 */
const esc: Command = (view) => {
  if (completionStatus(view.state) === 'active') return closeCompletion(view);
  if (ajudaAberta(view)) {
    fecharAjuda(view);
    return true;
  }
  const temAviso = (view.state.field(campoDoAviso, false) ?? null) !== null;
  if (hasHoverTooltips(view.state) || temAviso) {
    view.dispatch({ effects: [closeHoverTooltips, mostrarAviso.of(null)] });
    return true;
  }
  return false;
};

/**
 * Ctrl+K Ctrl+I (R-06.8, CA-15.21): a informação no cursor, sem o mouse. Abre as mesmas caixas do mouse (a do servidor e a do
 * problema, juntas), que ficam até a próxima edição ou movimento do cursor, ou até Esc.
 */
const informacaoNoCursor: Command = (view) => {
  activateHover(view, view.state.selection.main.head, 1, { until: (transacao) => transacao.docChanged || transacao.selection !== undefined });
  return true;
};

/** R-15.18: a informação fecha ao rolar. O evento é do elemento que rola, não do conteúdo. */
const fecharAoRolar = ViewPlugin.define((view) => {
  const aoRolar = (): void => {
    if (hasHoverTooltips(view.state)) view.dispatch({ effects: closeHoverTooltips });
  };
  view.scrollDOM.addEventListener('scroll', aoRolar, { passive: true });
  return { destroy: () => view.scrollDOM.removeEventListener('scroll', aoRolar) };
});

export interface OpcoesDasTeclas {
  /** O pior estado dos servidores da aba que este editor mostra; `null` se não se sabe ainda. */
  estadoDoServidor(view: EditorView): EstadoDoServidor | null;
}

export function teclasDaInteligencia(opcoes: OpcoesDasTeclas): Extension {
  /** Ctrl+Espaço (R-15.17): com o servidor ainda iniciando, o aviso; senão o pedido, vigiado para o "Nenhuma sugestão". */
  const pedirSugestoes: Command = (view) => {
    const estado = opcoes.estadoDoServidor(view);
    if (estado === null || AINDA_INICIANDO.has(estado)) {
      avisar(view, CARREGANDO_SUGESTOES);
      return true;
    }
    const vigia = view.plugin(vigiaDoPedido);
    if (vigia) vigia.esperando = true;
    return startCompletion(view);
  };

  return [
    campoDoAviso,
    vigiaDoPedido,
    fecharAoRolar,
    compartimentoDaAjuda.of(ajudaDeParametros()),
    // Precedência mais alta e antes das extensões do pacote de sugestões: Ctrl+Espaço é desta camada, não do pacote.
    Prec.highest(keymap.of([{ key: 'Ctrl-Space', run: pedirSugestoes }])),
    Prec.high(
      keymap.of([
        { key: 'Escape', run: esc },
        { key: 'Mod-k Mod-i', run: informacaoNoCursor, preventDefault: true },
        { key: 'F8', run: nextDiagnostic, preventDefault: true },
        { key: 'Shift-F8', run: previousDiagnostic, preventDefault: true },
        { key: 'Mod-Shift-Space', run: showSignatureHelp, preventDefault: true },
        // Só com a ajuda aberta (sem ela as funções devolvem falso e Alt+seta segue sendo mover a linha).
        { key: 'Alt-ArrowUp', run: prevSignature },
        { key: 'Alt-ArrowDown', run: nextSignature },
      ]),
    ),
  ];
}
