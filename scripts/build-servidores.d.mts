export interface TrocaDeBinario {
  de: string | RegExp;
  por: string;
  binario: string;
}

export interface ServidorProprio {
  id: string;
  entrada: string;
  arquivo: string;
  licenca?: string;
  apelidos?: Readonly<Record<string, string>>;
  embutir?: readonly { arquivo: string; trocas: readonly TrocaDeBinario[] }[];
}

export interface ServidorDeTerceiros {
  id: string;
  pasta: string;
}

export const SERVIDORES_PROPRIOS: readonly ServidorProprio[];
export const SERVIDORES_DE_TERCEIROS: readonly ServidorDeTerceiros[];
export function construirServidores(pastaDoBuild: string): Promise<unknown>;
