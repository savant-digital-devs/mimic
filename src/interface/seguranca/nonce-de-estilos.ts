// O xterm cria elementos <style> em tempo de execução (dimensões, cores do tema) e não tem opção de nonce. A política
// de conteúdo não aceita estilo inline sem nonce (style-src 'self' 'nonce-…'), então todo <style> criado pela página
// nasce com o nonce desta carga, que o protocolo app:// grava no <meta name="mimic-nonce">.
// A folha de estilos do xterm (xterm.css) vai no pacote, como arquivo, e passa por 'self'.

/** Nonce desta carga de página, ou `undefined` se o marcador não foi trocado (servidor de desenvolvimento). */
export function lerNonce(documento: Document = document): string | undefined {
  const conteudo = documento.querySelector<HTMLMetaElement>('meta[name="mimic-nonce"]')?.content;
  return conteudo && !conteudo.startsWith('__') ? conteudo : undefined;
}

/** Faz todo <style> criado depois desta chamada receber o nonce. Chamar antes de qualquer biblioteca de interface. */
export function aplicarNonceNosEstilos(documento: Document = document): void {
  const nonce = lerNonce(documento);
  if (!nonce) return;
  const original = documento.createElement.bind(documento) as (tag: string, opcoes?: ElementCreationOptions) => HTMLElement;
  documento.createElement = ((tag: string, opcoes?: ElementCreationOptions) => {
    const elemento = original(tag, opcoes);
    if (tag.toLowerCase() === 'style') elemento.setAttribute('nonce', nonce);
    return elemento;
  }) as Document['createElement'];
}
