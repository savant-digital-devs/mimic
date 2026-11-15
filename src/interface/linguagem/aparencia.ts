// A aparência da inteligência de linguagem no editor (R-15.16 a R-15.18; tokens.md, "Inteligência de linguagem"): lista de
// sugestões, informação ao passar o mouse, sublinhados e marcas da margem. As regras padrão dos pacotes usam cores fixas e
// imagens embutidas; aqui tudo vem de `var(--token)`, e cada gravidade tem forma própria além da cor (R-06.2): erro
// ondulado e círculo na margem, aviso tracejado e triângulo, informação pontilhada e quadrado.
import { EditorView } from '@codemirror/view';

/** Itens visíveis na lista de sugestões antes de rolar (R-15.17). */
const ITENS_VISIVEIS = 10;

export const aparenciaDaInteligencia = EditorView.theme({
  // Sublinhados: `text-decoration` no lugar da imagem do pacote.
  '.cm-lintRange': { backgroundImage: 'none', paddingBottom: '0' },
  '.cm-lintRange-error': { textDecoration: 'underline wavy var(--erro)', textDecorationSkipInk: 'none', textUnderlineOffset: '3px' },
  '.cm-lintRange-warning': { textDecoration: 'underline dashed var(--aviso)', textDecorationSkipInk: 'none', textUnderlineOffset: '3px' },
  '.cm-lintRange-info, .cm-lintRange-hint': { textDecoration: 'underline dotted var(--esmaecido)', textDecorationSkipInk: 'none', textUnderlineOffset: '3px' },
  '.cm-lintRange-active': { backgroundColor: 'var(--selecao-texto)' },
  // Marcas da margem: formas desenhadas por CSS, sem a imagem embutida do pacote.
  '.cm-gutter-lint': { width: 'var(--espaco-6)' },
  '.cm-gutter-lint .cm-gutterElement': { padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  // `content: normal` desfaz a troca do elemento pela imagem que o pacote faz.
  '.cm-lint-marker': { content: 'normal', width: '8px', height: '8px' },
  '.cm-lint-marker-error': { backgroundColor: 'var(--erro)', borderRadius: '50%' },
  '.cm-lint-marker-warning': { backgroundColor: 'var(--aviso)', clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' },
  '.cm-lint-marker-info': { backgroundColor: 'var(--esmaecido)' },
  // Caixas flutuantes: sugestões, informação e a mensagem do problema (`--dialogo`, como os menus).
  '.cm-tooltip': {
    color: 'var(--texto)',
    backgroundColor: 'var(--dialogo)',
    border: '1px solid var(--borda-dialogo)',
    borderRadius: 'var(--raio)',
    fontFamily: 'var(--fonte-interface)',
    fontSize: 'var(--tamanho-pequeno)',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': {
    fontFamily: 'var(--fonte-codigo)',
    maxHeight: `calc(${ITENS_VISIVEIS} * (var(--altura-linha-codigo) + var(--espaco-1)))`,
    minWidth: '240px',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: 'var(--espaco-1) var(--espaco-4)', lineHeight: 'var(--altura-linha-codigo)' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li:hover': { backgroundColor: 'var(--sobre)' },
  // Item escolhido: fundo e a marca de 2 px `--pc` à esquerda (o segundo sinal, R-06.16).
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    color: 'var(--texto)',
    backgroundColor: 'var(--item-escolhido-fundo)',
    boxShadow: 'inset 2px 0 0 var(--pc)',
  },
  '.cm-completionIcon': { color: 'var(--sintaxe-tipo)', opacity: '1' },
  '.cm-completionDetail': { color: 'var(--fraco)', fontStyle: 'normal' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected] .cm-completionDetail': { color: 'var(--esmaecido)' },
  '.cm-completionMatchedText': { textDecoration: 'none', fontWeight: 'var(--peso-forte)' },
  '.cm-completionInfo': { padding: 'var(--espaco-3) var(--espaco-4)', maxWidth: '420px', maxHeight: '320px', overflow: 'auto' },
  // R-15.18: tamanho máximo com rolagem.
  '.cm-lsp-hover-tooltip': { maxWidth: '520px', maxHeight: '320px', overflow: 'auto', padding: 'var(--espaco-3) var(--espaco-4)' },
  '.cm-lsp-documentation code, .cm-lsp-documentation pre': { fontFamily: 'var(--fonte-codigo)', backgroundColor: 'var(--elevado)', borderRadius: 'var(--raio-pequeno)' },
  // R-15.17: "Carregando sugestões…" e "Nenhuma sugestão", junto do cursor.
  '.cm-aviso-da-inteligencia': { padding: 'var(--espaco-2) var(--espaco-4)', color: 'var(--esmaecido)' },
  // R-15.18: o parâmetro atual da ajuda de parâmetros em negrito e sublinhado.
  '.cm-lsp-signature-tooltip': { maxWidth: '520px', maxHeight: '320px', overflow: 'auto', padding: 'var(--espaco-3) var(--espaco-4)', fontFamily: 'var(--fonte-codigo)' },
  '.cm-lsp-active-parameter': { fontWeight: 'var(--peso-forte)', textDecoration: 'underline', textUnderlineOffset: '3px' },
  '.cm-lsp-signature-num': { color: 'var(--esmaecido)', fontFamily: 'var(--fonte-interface)' },
  '.cm-lsp-signature-documentation': { fontFamily: 'var(--fonte-interface)', marginTop: 'var(--espaco-2)' },
  '.cm-diagnostic': { padding: 'var(--espaco-3) var(--espaco-4)', borderLeft: '3px solid var(--esmaecido)', whiteSpace: 'pre-wrap' },
  '.cm-diagnostic-error': { borderLeftColor: 'var(--erro)' },
  '.cm-diagnostic-warning': { borderLeftColor: 'var(--aviso)' },
  '.cm-diagnosticSource': { color: 'var(--esmaecido)', opacity: '1' },
  // Fatia 14 (R-15.19): o campo de renomear junto ao símbolo e a lâmpada das correções na margem (uma gota desenhada por CSS,
  // na cor de aviso, sem imagem).
  '.cm-campo-de-renomear': { padding: 'var(--espaco-1)' },
  '.cm-campo-de-renomear__entrada': {
    minWidth: '200px',
    padding: 'var(--espaco-1) var(--espaco-2)',
    color: 'var(--texto)',
    backgroundColor: 'var(--elevado)',
    border: '1px solid var(--pc)',
    borderRadius: 'var(--raio-pequeno)',
    fontFamily: 'var(--fonte-codigo)',
    fontSize: 'var(--tamanho-pequeno)',
  },
  '.cm-margem-das-correcoes': { width: 'var(--espaco-6)' },
  '.cm-margem-das-correcoes .cm-gutterElement': { padding: '0', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  '.cm-lampada': { display: 'block', width: '8px', height: '10px', backgroundColor: 'var(--aviso)', borderRadius: '50% 50% 30% 30%', cursor: 'pointer' },
});
