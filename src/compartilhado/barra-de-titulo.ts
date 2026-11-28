import { NEUTRO, PALETA, resolverCor, type NomeDoTema } from './estilo/tokens';
import type { CorDeProjeto } from './projetos/cores';

// Fonte única do tingimento da barra de título (plano 03, tarefa 10; auditoria I-3 e M-8). O processo principal usa o
// resultado nos controles do sistema (`setTitleBarOverlay`) e a interface na variável `--barra-titulo`: os dois lados
// pintam o mesmo hexadecimal, sem depender do arredondamento de `color-mix`. TS puro: sem DOM e sem Electron. Com workspaces
// (F-17, R-17.16), a cor e o tema são os do workspace ativo: o fundo e o símbolo saem das superfícies do tema.

/** Altura da barra de título e da sobreposição dos controles da janela, em px (tokens.md, `--altura-titulo`). */
export const ALTURA_DA_BARRA_DE_TITULO = 38;

export interface CoresDaBarraDeTitulo {
  /** `--pc` a 4 % sobre o `--painel` do tema (o derivado `--titulo-fundo`), em #rrggbb. */
  fundo: string;
  /** Símbolo dos controles (minimizar, maximizar, fechar): o `--esmaecido` do tema, como no mockup, com 4,5:1 sobre o fundo. */
  simbolo: string;
}

/**
 * Cor da barra de título pela cor e pelo tema do workspace ativo (R-17.16); `null` (sem workspace) usa o destaque neutro
 * (R-06.1, tokens.md), e sem workspace o tema é o padrão.
 */
export function corDaBarraDeTitulo(cor: CorDeProjeto | null, tema: NomeDoTema): CoresDaBarraDeTitulo {
  const pc = cor === null ? NEUTRO : PALETA[cor].hex;
  return { fundo: resolverCor('--titulo-fundo', pc, tema), simbolo: resolverCor('--esmaecido', pc, tema) };
}
