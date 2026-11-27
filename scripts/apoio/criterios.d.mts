export type TipoDeClausula = 'unitario' | 'integracao' | 'e2e' | 'entrada-real' | 'artefato-diario' | 'longo' | 'manual';
export interface Clausula {
  texto: string;
  tipo: TipoDeClausula;
  arquivo: string;
  titulo: string;
  fatia: number;
  parcial?: string;
  lacuna?: string;
}
export interface Criterio {
  fechaNaFatia: number;
  clausulas: Clausula[];
}
export type Manifesto = Record<string, Criterio>;
export interface EstadoDasFatias {
  descricao: string;
  fatias: Record<string, { nome: string; fechada: boolean; auditoria: string | null }>;
}
export type Resultado = 'passou' | 'pulado' | 'falhou';
export interface TesteDoCodigo {
  titulo: string;
  pulado: boolean;
  temAssercao: boolean;
}
export interface Problema {
  codigo: string;
  ca: string;
  titulo?: string;
  arquivo?: string;
  detalhe?: string;
  /** Só aviso: não reprova (no modo normal, cláusula de grupo que só roda na entrega e não rodou). */
  aviso?: true;
}
export type ModoDaVerificacao = 'normal' | 'entrega';
export interface Auditoria {
  nome: string;
  texto: string;
}
export interface EntradaDaConferencia {
  ids: Map<string, string>;
  manifesto: Manifesto;
  fechadas: Set<number>;
  lerFonte(arquivo: string): string | null;
  resultados: Map<string, Resultado> | null;
  auditorias: Auditoria[];
  pulados: Set<string>;
  /** Padrão: 'entrega' (o mais estrito). */
  modo?: ModoDaVerificacao;
}
export interface LinhaDaMatriz {
  ca: string;
  fechaNaFatia: number | null;
  clausula: string;
  tipo: string;
  teste: string;
  fatia: number | null;
  resultado: string;
  parcial: string;
}
export const TIPOS_DE_CLAUSULA: readonly TipoDeClausula[];
/** Fatias de 1 a 20 (00-indice.md; 18 a 20 pela D-310): estado.json e MIMIC_FATIA_FECHANDO não aceitam outro número. */
export const NUMERO_DE_FATIAS: number;
export const MODOS_DA_VERIFICACAO: readonly ModoDaVerificacao[];
export const TIPOS_SO_NA_ENTREGA: readonly TipoDeClausula[];
/** IDs dos critérios da spec (`- CA-xx.n texto` ou `- CA-xx.n: texto`), na ordem da spec, com o texto. */
export function idsDaSpec(textoDaSpec: string): Map<string, string>;
export function fatiasDoIndice(textoDoIndice: string, ids: Map<string, string>): Map<string, number>;
export function lerEstadoDasFatias(texto: string): EstadoDasFatias;
export function lerFatiasFechadas(textoDoEstado: string, ambiente: Record<string, string | undefined>): Set<number>;
export function testesDoCodigo(codigo: string, nomeDoArquivo?: string): TesteDoCodigo[];
export function lerResultados(pasta: string, raiz: string): Map<string, Resultado>;
export function lerAuditorias(pasta: string): Auditoria[];
export function conferirCobertura(entrada: EntradaDaConferencia): Problema[];
export function descreverProblema(problema: Problema): string;
export function montarMatriz(entrada: Omit<EntradaDaConferencia, 'fechadas' | 'pulados' | 'resultados'> & { resultados: Map<string, Resultado> }): LinhaDaMatriz[];
