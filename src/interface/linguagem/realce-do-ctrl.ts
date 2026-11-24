// D-268: com Ctrl apertado, a palavra sob o mouse vira um "link" (sublinhada, cursor de mão), como no VS Code: avisa que o
// Ctrl+clique vai para a definição (R-15.2). Só desenha: quem navega é o mousedown de acoes-da-inteligencia.ts.
import { RangeSet, StateEffect, StateField, type EditorState } from '@codemirror/state';
import { Decoration, EditorView, ViewPlugin, type DecorationSet } from '@codemirror/view';

const marcar = StateEffect.define<{ de: number; ate: number } | null>();
const MARCA = Decoration.mark({ class: 'cm-ir-para' });

/** O trecho que o Ctrl+clique pegaria na posição (uma palavra de código), ou `null`. */
export function trechoDoLink(estado: EditorState, pos: number): { de: number; ate: number } | null {
  const palavra = estado.wordAt(pos);
  if (!palavra || palavra.empty) return null;
  return { de: palavra.from, ate: palavra.to };
}

const campo = StateField.define<DecorationSet>({
  create: () => RangeSet.empty,
  update(valor, transacao) {
    for (const efeito of transacao.effects) {
      if (efeito.is(marcar)) return efeito.value ? RangeSet.of([MARCA.range(efeito.value.de, efeito.value.ate)]) : RangeSet.empty;
    }
    return transacao.docChanged ? RangeSet.empty : valor;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const plugin = ViewPlugin.fromClass(
  class {
    private x = -1;
    private y = -1;
    private ctrl = false;
    private atual: string | null = null;
    private readonly aoTeclar = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey;
      if (ctrl !== this.ctrl) {
        this.ctrl = ctrl;
        this.atualizar();
      }
    };
    private readonly aoSair = () => {
      this.ctrl = false;
      this.atualizar();
    };

    constructor(private readonly view: EditorView) {
      window.addEventListener('keydown', this.aoTeclar);
      window.addEventListener('keyup', this.aoTeclar);
      window.addEventListener('blur', this.aoSair);
      view.dom.addEventListener('mousemove', this.aoMover);
      view.dom.addEventListener('mouseleave', this.aoDeixar);
    }

    private readonly aoMover = (e: MouseEvent) => {
      this.x = e.clientX;
      this.y = e.clientY;
      this.ctrl = e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey;
      this.atualizar();
    };

    private readonly aoDeixar = () => {
      this.x = -1;
      this.atualizar();
    };

    private atualizar() {
      const pos = this.ctrl && this.x >= 0 ? this.view.posAtCoords({ x: this.x, y: this.y }) : null;
      const trecho = pos === null ? null : trechoDoLink(this.view.state, pos);
      const chave = trecho ? `${trecho.de}:${trecho.ate}` : null;
      if (chave === this.atual) return;
      this.atual = chave;
      this.view.dom.classList.toggle('cm-com-ctrl', trecho !== null);
      this.view.dispatch({ effects: marcar.of(trecho) });
    }

    destroy() {
      window.removeEventListener('keydown', this.aoTeclar);
      window.removeEventListener('keyup', this.aoTeclar);
      window.removeEventListener('blur', this.aoSair);
      this.view.dom.removeEventListener('mousemove', this.aoMover);
      this.view.dom.removeEventListener('mouseleave', this.aoDeixar);
    }
  },
);

export const realceDoCtrl = [campo, plugin];
