export function montarIco(quadros: Array<{ tamanho: number; png: Buffer }>): Buffer;
export function lerIco(buffer: Buffer): Array<{ largura: number; altura: number; bits: number; formato: 'png' | 'dib'; bytes: number }>;
export function decodificarPng(png: Buffer): { largura: number; altura: number; rgba: Buffer };
