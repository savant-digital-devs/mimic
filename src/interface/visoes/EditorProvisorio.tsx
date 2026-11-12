import { DICAS_DO_EDITOR, VISAO_EDITOR } from '../../compartilhado/textos';

/**
 * O editor desta fatia, até a fatia 06: sem aba, a orientação de R-03.12 com os atalhos principais, só como texto (D-104:
 * nada aqui é botão). A caixa é focável para o editor ser uma região de F6 e o destino da troca de visão (R-06.13).
 */
export function EditorProvisorio() {
  return (
    <div className="editor-provisorio" role="group" tabIndex={0} aria-label={VISAO_EDITOR} data-foco="editor" data-foco-inicial>
      <ul className="editor-provisorio__dicas">
        {DICAS_DO_EDITOR.map(({ acao, atalho }) => (
          <li key={atalho} className="editor-provisorio__dica">
            <span>{acao}</span>
            <kbd className="atalho">{atalho}</kbd>
          </li>
        ))}
      </ul>
    </div>
  );
}
