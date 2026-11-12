import { resolve, sep } from 'node:path';

export const ESQUEMA = 'app';
export const HOST = 'bundle';

/**
 * Converte um endereço `app://bundle/...` no caminho do arquivo dentro de `raiz`, ou devolve null se o
 * endereço não for do pacote ou tentar sair dele (subida de pasta, contrabarra, unidade, UNC, byte nulo).
 */
export function resolverCaminhoDoBundle(raiz: string, url: string): string | null {
  let endereco: URL;
  try {
    endereco = new URL(url);
  } catch {
    return null;
  }
  if (endereco.protocol !== `${ESQUEMA}:` || endereco.hostname !== HOST) return null;

  let caminho: string;
  try {
    caminho = decodeURIComponent(endereco.pathname);
  } catch {
    return null;
  }
  if (caminho === '/') caminho = '/index.html';
  if (!caminho.startsWith('/') || /[\\:\0]/.test(caminho)) return null;

  const partes = caminho.slice(1).split('/');
  if (partes.some((parte) => parte === '' || parte === '.' || parte === '..')) return null;

  const base = resolve(raiz);
  const alvo = resolve(base, ...partes);
  return alvo.startsWith(base + sep) ? alvo : null;
}
