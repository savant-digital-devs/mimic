export const NOME_CONFIGURACAO_DE_TESTE: string;
export interface CopiaAberta {
  pid: number | undefined;
  abriu: boolean;
  titulo: string | undefined;
  nativos: { nodePty: string; parcelWatcher: string } | undefined;
  tempoMs: number;
  saiu: { codigo: number | null } | undefined;
  erroDeInicio: string | undefined;
  fechar(): Promise<{ codigoDeSaida: number | null }>;
}
export function tituloDaJanela(pid: number): string | undefined;
export function lerLog(pastaDados: string): Array<Record<string, unknown>>;
export function arvoreDeProcessos(pidRaiz: number): number[];
export function abrirCopia(opcoes: {
  executavel: string;
  argumentos?: string[];
  pastaDados: string;
  configuracao?: boolean;
  env?: Record<string, string>;
  limiteMs?: number;
}): Promise<CopiaAberta>;
