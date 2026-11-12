export const LIBERACOES: Record<string, string[]>;
export const ARQUIVOS_DO_CONTRATO: string[];
export const MARCAS_DE_IPC: Record<string, { seletores: string[] }>;
export function usosDeIpcNoTexto(texto: string, nomeDoArquivo?: string): string[];
export function usosDeIpcEm(arquivo: string): string[];
export function varrerUsosDeIpc(raiz: string, liberacoes: Record<string, string[]>): { arquivo: string; usos: string[] }[];
