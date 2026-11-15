// Texto vindo de servidor de linguagem no perfil "externo" (R-15.10, CA-15.10): documentação, mensagem de problema, rótulo
// de sugestão. É texto ou Markdown, nunca HTML ativo: o HTML escrito pelo servidor aparece como texto, imagem some, link só
// `http` e `https`, e tudo tem tamanho limitado. A interface ainda passa o HTML que o cliente gera por uma lista de elementos
// permitidos (`interface/linguagem/html-seguro.ts`); aqui o conteúdo já sai sem o que não pode.

export const LIMITE_DA_DOCUMENTACAO = 20_000;
export const LIMITE_DA_MENSAGEM_DE_PROBLEMA = 2_000;
export const LIMITE_DO_ROTULO = 500;

export const cortar = (texto: string, limite: number): string => (texto.length > limite ? `${texto.slice(0, limite)}…` : texto);

/**
 * Uma passada só pelo texto. O primeiro grupo é o que fica como está: caractere escapado com barra, bloco de código (cerca
 * de crases ou de til, até a cerca igual ou o fim) e código em linha. Fora dele: o sinal de menor, a imagem e o link que não
 * é http nem https. As repetições que podem voltar atrás têm teto (300 no código em linha, 200 no texto do link): um texto
 * feito para isso não faz a expressão voltar atrás sem limite no laço do principal. O destino da imagem e do link não tem
 * teto (uma imagem `data:` passa de 1 KiB, e com teto ela escapava inteira, como a prova mostrou): ele vai até o `)` ou o fim
 * da linha, com o `)` opcional, então a expressão sempre casa ali e consome o trecho, sem voltar atrás.
 */
const A_LIMPAR = /(\\[\s\S]|(`{3,}|~{3,})[\s\S]*?(?:\2|$)|(`{1,2})(?!`)[^\n]{0,300}?\3(?!`))|<|!\[([^\]\n]{0,200})\]\([^)\n]*\)?|\[([^\]\n]{0,200})\]\((?!https?:\/\/)[^)\n]*\)?/gi;

/**
 * Markdown de servidor pronto para o cliente desenhar. Fora de trecho de código, o sinal de menor vira entidade (o HTML do
 * servidor aparece escrito, e nenhum elemento se forma), imagem some e link que não é http nem https perde o destino. O "e"
 * comercial fica: os servidores já mandam entidades (o CSS manda a sintaxe das propriedades assim). Blocos de código e
 * código em linha ficam como estão: o renderizador já os escapa, e escapar aqui mostraria a entidade no meio do código.
 */
export function markdownExterno(texto: string): string {
  const cortado = cortar(texto, LIMITE_DA_DOCUMENTACAO);
  // O caso comum não tem nada a limpar: nenhum sinal de menor, nenhuma imagem e só link http ou https.
  if (!cortado.includes('<') && !cortado.includes('![') && !/\]\((?!https?:\/\/)/i.test(cortado)) return cortado;
  return cortado.replace(A_LIMPAR, (achado: string, codigo: string | undefined, _cerca: string | undefined, _crases: string | undefined, imagem: string | undefined, link: string | undefined) => {
    if (codigo !== undefined) return codigo;
    if (achado === '<') return '&lt;';
    return imagem ?? link ?? '';
  });
}

const ehConteudoMarcado = (valor: unknown): valor is { kind: string; value: string } =>
  valor !== null && typeof valor === 'object' && typeof (valor as { kind?: unknown }).kind === 'string' && typeof (valor as { value?: unknown }).value === 'string';

/** Um valor de documentação do protocolo: texto simples (cortado) ou `{ kind, value }` (Markdown limpo ou texto cortado). */
export function limparDocumentacao(valor: unknown): unknown {
  if (typeof valor === 'string') return cortar(valor, LIMITE_DA_DOCUMENTACAO);
  if (ehConteudoMarcado(valor)) return valor.kind === 'markdown' ? { kind: 'markdown', value: markdownExterno(valor.value) } : { kind: 'plaintext', value: cortar(valor.value, LIMITE_DA_DOCUMENTACAO) };
  return undefined;
}

/** O conteúdo de uma informação ao passar o mouse: as três formas do protocolo (texto, trecho com linguagem, lista deles). */
export function limparConteudoDeHover(valor: unknown): unknown {
  if (typeof valor === 'string') return markdownExterno(valor);
  if (Array.isArray(valor)) return valor.slice(0, 20).map(limparConteudoDeHover);
  if (ehConteudoMarcado(valor)) return limparDocumentacao(valor);
  if (valor !== null && typeof valor === 'object' && typeof (valor as { value?: unknown }).value === 'string') {
    const { language, value } = valor as { language?: unknown; value: string };
    return { language: typeof language === 'string' ? cortar(language, 64) : '', value: cortar(value, LIMITE_DA_DOCUMENTACAO) };
  }
  return '';
}

/** A mensagem de um problema: texto simples, cortado. */
export const mensagemDeProblema = (texto: unknown): string => cortar(typeof texto === 'string' ? texto : '', LIMITE_DA_MENSAGEM_DE_PROBLEMA);
