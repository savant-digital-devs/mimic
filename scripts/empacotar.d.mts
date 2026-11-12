export const ARTEFATOS: string[];
export const VARIANTES: string[];
export function empacotar(opcoes?: { artefatos?: string[]; variante?: string; saida?: string; raizBuilds?: string }): Promise<
  Record<string, { pasta: string; executavel: string; argumentos: string[]; hashExecutavel: string; hashBuild: string; variante: string; travas: Record<string, boolean> }>
>;
