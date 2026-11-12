import { CHAVES_DA_PALETA, type ChaveDaCor } from '../estilo/tokens';

// As 8 cores de projeto (D-071) são as chaves da PALETA; os valores hexadecimais moram só em estilo/tokens.ts.
export const CORES_DE_PROJETO: readonly [ChaveDaCor, ...ChaveDaCor[]] = CHAVES_DA_PALETA as [ChaveDaCor, ...ChaveDaCor[]];
export type CorDeProjeto = ChaveDaCor;
