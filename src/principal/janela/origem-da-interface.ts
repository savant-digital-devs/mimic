import { enderecoDesenvolvimento } from './endereco-desenvolvimento';
import { mesmaOrigem } from './mesma-origem';

/** Na interface empacotada só o app://bundle/ é destino de navegação; em desenvolvimento, também o servidor do Vite. */
export function destinoPermitido(url: string): boolean {
  if (url.startsWith('app://bundle/')) return true;
  const desenvolvimento = enderecoDesenvolvimento();
  if (desenvolvimento === undefined) return false;
  return mesmaOrigem(url, desenvolvimento);
}

/** A URL é de um quadro da própria interface? É a única origem que pode usar os canais do principal. */
export function remetenteDaInterface(url: string | undefined): boolean {
  return url !== undefined && destinoPermitido(url);
}
