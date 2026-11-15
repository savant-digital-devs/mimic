// Imagens do preview de Markdown (R-11.5, D-051): o que pode ser mostrado e por qual endereço. Puro: sem Node e sem DOM, porque
// a interface monta o endereço e o principal o lê de volta.
//
// D-051 manda exibir arquivo do projeto por outro esquema e outra origem, nunca por `app://` (a origem da interface) nem por
// `file://`. O endereço leva só os ids do projeto e da pasta e o caminho relativo: nenhum caminho absoluto (D-050). Quem
// confere o projeto, o confinamento, o tipo e o tamanho é o principal, a cada pedido.

export const ESQUEMA_DAS_IMAGENS = 'mimic-projeto';
/** O único "servidor" do esquema; qualquer outro é recusado. */
export const HOST_DAS_IMAGENS = 'imagem';

/** R-11.5: imagem acima disto não é carregada. */
export const LIMITE_DA_IMAGEM_BYTES = 5 * 1_048_576;

/** R-11.5: os tipos aceitos, pela extensão, e o tipo de conteúdo com que cada um é entregue (sempre imagem, inclusive o SVG). */
const TIPOS_POR_EXTENSAO: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

/** O tipo de conteúdo da imagem pelo nome do arquivo, ou `null` se a extensão não é de um tipo aceito. */
export function tipoDaImagem(relativo: string): string | null {
  const nome = relativo.slice(Math.max(relativo.lastIndexOf('\\'), relativo.lastIndexOf('/')) + 1);
  const ponto = nome.lastIndexOf('.');
  if (ponto <= 0) return null;
  return TIPOS_POR_EXTENSAO[nome.slice(ponto + 1).toLowerCase()] ?? null;
}

/** O endereço de uma imagem do projeto: `mimic-projeto://imagem/<projeto>/<pasta>/<relativo>`, cada trecho codificado. */
export function enderecoDaImagem(projetoId: string, pastaId: string, relativo: string): string {
  const trechos = [projetoId, pastaId, ...relativo.split(/[\\/]/).filter((trecho) => trecho !== '')];
  return `${ESQUEMA_DAS_IMAGENS}://${HOST_DAS_IMAGENS}/${trechos.map(encodeURIComponent).join('/')}`;
}

export interface ImagemPedida {
  projetoId: string;
  pastaId: string;
  /** Relativo à pasta do projeto, com `\`. Ainda não confiável: o principal o valida e confina. */
  relativo: string;
}

/**
 * Lê de volta um endereço de imagem. `null` para tudo o que não tem exatamente a forma de `enderecoDaImagem`: outro esquema ou
 * servidor, usuário, porta, consulta ou fragmento, codificação quebrada, trecho vazio, `.`, `..` ou com barra dentro.
 */
export function lerEnderecoDaImagem(endereco: string): ImagemPedida | null {
  let url: URL;
  try {
    url = new URL(endereco);
  } catch {
    return null;
  }
  if (url.protocol !== `${ESQUEMA_DAS_IMAGENS}:` || url.hostname !== HOST_DAS_IMAGENS) return null;
  if (url.username !== '' || url.password !== '' || url.port !== '' || url.search !== '' || url.hash !== '') return null;
  const trechos: string[] = [];
  for (const cru of url.pathname.split('/').slice(1)) {
    let trecho: string;
    try {
      trecho = decodeURIComponent(cru);
    } catch {
      return null;
    }
    if (trecho === '' || trecho === '.' || trecho === '..' || /[\\/\0]/.test(trecho)) return null;
    trechos.push(trecho);
  }
  const [projetoId, pastaId, ...caminho] = trechos;
  if (projetoId === undefined || pastaId === undefined || caminho.length === 0) return null;
  return { projetoId, pastaId, relativo: caminho.join('\\') };
}
