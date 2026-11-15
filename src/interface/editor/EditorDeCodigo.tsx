import { useLayoutEffect, useRef, type RefObject } from 'react';
import type { StateEffect } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tamanhoDaFonte } from '../estado/tamanho-da-fonte';
import { estadoDoEditor } from './fonte-do-editor';

interface Propriedades {
  /** A aba de texto na tela. Trocar de aba troca o estado do mesmo editor, sem recriá-lo. */
  abaId: string;
  /** Onde o editor fica à disposição de quem manda nele (localizar, ir para linha, menu de contexto). */
  vista: RefObject<EditorView | null>;
  /** A pessoa tentou alterar uma aba somente leitura (R-03.5): quem recebe destaca a faixa. */
  aoTentarEditar(): void;
}

/** O número da primeira linha visível do editor (a do topo da área rolada). */
const linhaNoTopo = (view: EditorView): number => view.state.doc.lineAt(view.lineBlockAtHeight(view.scrollDOM.scrollTop).from).number;

/** Leva a linha ao topo da área visível (a última, se o texto encolheu). */
const levarAoTopo = (view: EditorView, linha: number): void => {
  const destino = view.state.doc.line(Math.min(Math.max(1, linha), view.state.doc.lines));
  view.dispatch({ effects: EditorView.scrollIntoView(destino.from, { y: 'start', yMargin: 0 }) });
};

/**
 * O editor de texto (CodeMirror 6): um só para a área inteira. Cada aba tem o próprio `EditorState`, guardado no armazém
 * (`estado-do-editor.ts`) com o texto, o cursor e o histórico de desfazer; ao trocar de aba ou de projeto este componente
 * guarda a rolagem da que sai e põe o estado e a rolagem da que entra (R-03.3, CA-03.17). Toda transação passa por aqui e
 * vai ao armazém, que decide se a aba está suja. A recarga do disco da aba que está na tela (R-03.8) também passa por aqui,
 * para manter a primeira linha visível. O texto do arquivo entra como texto no documento, nunca como HTML.
 */
export function EditorDeCodigo({ abaId, vista, aoTentarEditar }: Propriedades) {
  const armazem = estadoDoEditor();
  const caixa = useRef<HTMLDivElement>(null);
  /** A aba cujo estado está no editor agora (a propriedade muda antes de o estado ser trocado). */
  const naTela = useRef(abaId);
  const tentar = useRef(aoTentarEditar);
  tentar.current = aoTentarEditar;

  const voltarRolagem = (view: EditorView, id: string) => {
    const rolagem = armazem.rolagemDe(id);
    if (rolagem !== undefined) {
      view.dispatch({ effects: rolagem as StateEffect<unknown> });
      return;
    }
    // Sem a rolagem guardada (o texto foi recarregado com a aba fora da tela): volta pela primeira linha visível.
    const linha = armazem.linhaNoTopoDe(id);
    if (linha !== undefined) levarAoTopo(view, linha);
  };

  const guardarRolagem = (view: EditorView, id: string) => armazem.guardarRolagem(id, view.scrollSnapshot(), linhaNoTopo(view));

  /** Diz ao armazém qual aba está na tela e como mexer nela. */
  const ligar = (view: EditorView, id: string) =>
    armazem.ligarVista({
      abaId: id,
      recarregar: (transacao) => {
        const topo = linhaNoTopo(view);
        view.dispatch(transacao);
        levarAoTopo(view, topo);
      },
      trocarEstado: (estado) => view.setState(estado),
      despachar: (transacao) => view.dispatch(transacao),
    });

  useLayoutEffect(() => {
    const pai = caixa.current;
    if (!pai) return;
    const view = new EditorView({
      parent: pai,
      state: armazem.estadoDe(naTela.current),
      dispatchTransactions: (transacoes, editor) => {
        editor.update(transacoes);
        armazem.receberEstado(naTela.current, editor.state);
      },
    });
    vista.current = view;
    ligar(view, naTela.current);
    voltarRolagem(view, naTela.current);
    // Somente leitura: o CodeMirror já não altera o texto; a tentativa de digitar, colar ou apagar destaca a faixa.
    const aoEntrada = () => {
      if (view.state.readOnly) tentar.current();
    };
    view.contentDOM.addEventListener('beforeinput', aoEntrada);
    // O tamanho da fonte vem do token (R-03.4): mudou, o editor mede as linhas de novo.
    const pararFonte = tamanhoDaFonte().assinar(() => view.requestMeasure());
    return () => {
      pararFonte();
      guardarRolagem(view, naTela.current);
      armazem.ligarVista(null);
      view.destroy();
      vista.current = null;
    };
    // Um editor por montagem; a troca de aba é o efeito abaixo.
  }, [armazem, vista]);

  useLayoutEffect(() => {
    const view = vista.current;
    if (!view || naTela.current === abaId) return;
    guardarRolagem(view, naTela.current);
    naTela.current = abaId;
    const estado = armazem.estadoDe(abaId);
    if (!estado) return;
    view.setState(estado);
    ligar(view, abaId);
    voltarRolagem(view, abaId);
  });

  // A região do editor recebe o foco no conteúdo (`data-foco-inicial`, posto pelo estado); a caixa só o hospeda.
  return <div ref={caixa} className="editor-de-codigo" />;
}
