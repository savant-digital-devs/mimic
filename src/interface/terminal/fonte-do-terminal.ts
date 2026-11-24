// D-263: a fonte do terminal.

/** O terminal usa 1 px a mais que o editor (texto de terminal é lido corrido) e linhas um pouco mais altas. */
export const ACRESCIMO_DA_FONTE_DO_TERMINAL = 1;
export const ALTURA_DA_LINHA_DO_TERMINAL = 1.2;

/** A fonte como o canvas guarda: sem espaço nas pontas (este Chromium recusa `" 400 14px x"` e fica em `10px sans-serif`). */
export function fonteSemEspacosNasPontas(valor: unknown): unknown {
  return typeof valor === 'string' ? valor.trim() : valor;
}

let corrigida = false;

/**
 * O renderizador WebGL do xterm monta a fonte do atlas como `${italico} ${peso} ${tamanho}px ${familia}`; sem itálico o texto
 * começa com espaço, este Chromium recusa a atribuição inteira e as letras saíam em `10px sans-serif`, miúdas e espaçadas
 * dentro da célula medida com a JetBrains Mono. A correção tira os espaços das pontas antes de o canvas ler a fonte. Uma vez
 * por página; não muda nenhum valor que o canvas já aceitava.
 */
export function corrigirFonteDoCanvas(prototipo: { font: string } | undefined = globalThis.CanvasRenderingContext2D?.prototype): void {
  if (corrigida || !prototipo) return;
  const descritor = Object.getOwnPropertyDescriptor(prototipo, 'font');
  if (!descritor?.set || !descritor.get) return;
  const { get, set } = descritor;
  Object.defineProperty(prototipo, 'font', {
    configurable: true,
    enumerable: descritor.enumerable,
    get,
    set(this: unknown, valor: unknown) {
      set.call(this, fonteSemEspacosNasPontas(valor));
    },
  });
  corrigida = true;
}
