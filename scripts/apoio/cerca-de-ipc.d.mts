export const ARQUIVOS_DO_CONTRATO: string[];
export function usosDeIpcEm(arquivo: string): string[];
export function varrerUsosDeIpc(raiz: string, permitidos: string[]): { arquivo: string; usos: string[] }[];
