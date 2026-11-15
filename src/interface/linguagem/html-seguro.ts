// O HTML que o cliente de linguagem gera a partir do Markdown dos servidores (documentação de sugestão, informação ao passar
// o mouse) passa por aqui antes de entrar na página (R-15.10, CA-15.10). É a segunda barreira: o principal já tirou do
// Markdown o que não pode (`principal/linguagem/texto-externo.ts`). Aqui só passam os elementos de texto de uma lista
// fechada, sem nenhum atributo além da classe do realce de código; o resto vira o texto que tinha dentro, e o que nem texto
// deve mostrar (script, estilo, quadro, objeto) some inteiro. Link vira texto: abrir endereço é do ponto único do principal,
// e a ligação com ele fica para a fatia seguinte.

const PERMITIDOS: ReadonlySet<string> = new Set([
  'P', 'BR', 'HR', 'CODE', 'PRE', 'EM', 'STRONG', 'B', 'I', 'DEL', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'SPAN', 'DIV',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD',
]);
const SOMEM: ReadonlySet<string> = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'FRAME', 'OBJECT', 'EMBED', 'TEMPLATE', 'SVG', 'MATH', 'LINK', 'META', 'BASE', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'IMG', 'VIDEO', 'AUDIO', 'SOURCE', 'NOSCRIPT']);
/** As classes do realce de código do CodeMirror (nomes gerados, sem espaço nem aspas). */
const CLASSE = /^[^\s"'<>=`]{1,40}( [^\s"'<>=`]{1,40}){0,5}$/;
const PROFUNDIDADE_MAXIMA = 40;

function copiar(origem: Node, destino: Node, documento: Document, nivel: number): void {
  if (nivel > PROFUNDIDADE_MAXIMA) return;
  for (const filho of Array.from(origem.childNodes)) {
    if (filho.nodeType === Node.TEXT_NODE) {
      destino.appendChild(documento.createTextNode(filho.textContent ?? ''));
      continue;
    }
    if (filho.nodeType !== Node.ELEMENT_NODE) continue;
    const elemento = filho as Element;
    const nome = elemento.tagName.toUpperCase();
    if (SOMEM.has(nome)) continue;
    if (!PERMITIDOS.has(nome)) {
      // Elemento fora da lista (inclusive o link): fica só o texto de dentro.
      copiar(elemento, destino, documento, nivel + 1);
      continue;
    }
    const novo = documento.createElement(nome.toLowerCase());
    const classe = elemento.getAttribute('class');
    if (classe !== null && CLASSE.test(classe)) novo.setAttribute('class', classe);
    copiar(elemento, novo, documento, nivel + 1);
    destino.appendChild(novo);
  }
}

/** O HTML reduzido aos elementos de texto permitidos. O documento usado para ler o HTML é inerte: nada nele carrega nem executa. */
export function htmlSeguro(html: string): string {
  const lido = new DOMParser().parseFromString(html, 'text/html');
  const limpo = document.implementation.createHTMLDocument('');
  const raiz = limpo.createElement('div');
  copiar(lido.body, raiz, limpo, 0);
  return raiz.innerHTML;
}
