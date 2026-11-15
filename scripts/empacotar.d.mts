export const ARTEFATOS: string[];
export const UNPACK: string;
export const UNPACK_DIR: string;
export function prepararAplicativo(artefato: string, raizBuilds: string, destino: string): void;
export function empacotar(opcoes?: { artefatos?: string[]; saida?: string; raizBuilds?: string }): Promise<
  Record<string, { pasta: string; executavel: string; argumentos: string[]; hashExecutavel: string; hashElectron: string; hashBuild: string; variante: string }>
>;
