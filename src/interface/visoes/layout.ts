// Regras puras do layout da árvore e da área principal (R-06.5, parte sem o painel de contexto; R-02.13; CA-D.2; tabela "Layout em 800 px" de
// docs/produto/tokens.md). Sem DOM: a AreaPrincipal mede a largura e aplica o resultado.
import { DIVISORIA_MAXIMA, DIVISORIA_MINIMA, LARGURA_MAXIMA_DA_ARVORE, LARGURA_MINIMA_DA_ARVORE } from '../../compartilhado/projetos/interface-do-projeto';
import type { Visao } from '../estado/contrato';

export type Lado = 'editor' | 'terminal';
export type TeclaDaDivisoria = 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';

/** Medidas de tokens.md (cada largura inclui a borda da região). */
export const LARGURA_DA_BARRA_DE_PROJETOS = 54;
export const LARGURA_DA_ARVORE = 214;
export { LARGURA_MAXIMA_DA_ARVORE, LARGURA_MINIMA_DA_ARVORE };
export const AREA_MINIMA_EM_VISAO_UNICA = 320;
export const AREA_MINIMA_EM_DIVIDIR = 641;
/** Cada lado de Dividir tem no mínimo 320 px; entre eles fica a linha de 1 px da divisória (320 + 1 + 320 = 641). */
export const LADO_MINIMO = 320;
export const LINHA_DA_DIVISORIA = 1;
export const PASSO_DA_DIVISORIA = 16;

const limitar = (valor: number, minimo: number, maximo: number): number => Math.min(maximo, Math.max(minimo, valor));

/** Faixa da largura do editor em Dividir, numa área principal de `largura` px. */
function faixaDoEditor(largura: number): { minimo: number; maximo: number } {
  const maximo = largura - LINHA_DA_DIVISORIA - LADO_MINIMO;
  return { minimo: LADO_MINIMO, maximo: Math.max(LADO_MINIMO, maximo) };
}

/**
 * Largura do editor em Dividir, em px, para a fração gravada (`null` = o meio). Os limites de 320 px são aplicados aqui, na
 * tela, e não na gravação (M-5): reabrir com outra largura mantém a proporção dentro dos limites (CA-D.3).
 */
export function larguraDoEditor(fracao: number | null, largura: number): number {
  const { minimo, maximo } = faixaDoEditor(largura);
  return limitar(Math.round((fracao ?? 0.5) * largura), minimo, maximo);
}

/** Fração da largura do editor `px` numa área de `largura`, dentro da faixa que `projetos.guardarInterface` aceita. */
export function fracaoDe(px: number, largura: number): number {
  const { minimo, maximo } = faixaDoEditor(largura);
  return limitar(limitar(px, minimo, maximo) / largura, DIVISORIA_MINIMA, DIVISORIA_MAXIMA);
}

/**
 * A divisória pelo teclado (CA-D.2): setas em passos de 16 px, Home e End nos limites de 320 px de cada lado. Devolve a
 * fração nova (a que é gravada a cada tecla); além do limite, a mesma posição.
 */
export function posicaoDaDivisoria(fracao: number | null, tecla: TeclaDaDivisoria, largura: number): number {
  const { minimo, maximo } = faixaDoEditor(largura);
  const atual = larguraDoEditor(fracao, largura);
  const alvo = tecla === 'Home' ? minimo : tecla === 'End' ? maximo : atual + (tecla === 'ArrowRight' ? PASSO_DA_DIVISORIA : -PASSO_DA_DIVISORIA);
  return fracaoDe(alvo, largura);
}

/**
 * O lado da área principal a que a barra de título e a barra de status se referem (R-06.12, R-03.13): o da visão e, em
 * Dividir, o lado com foco (o último lembrado; sem nenhum, o editor).
 */
export function ladoEmDestaque(visao: Visao, ladoLembrado: Lado | null): Lado {
  return visao === 'dividir' ? (ladoLembrado ?? 'editor') : visao;
}

export interface Distribuicao {
  /** Largura da árvore em px, ou `null` quando ela não aparece (escondida pelo usuário ou sem espaço). */
  larguraDaArvore: number | null;
  /** Largura da área principal em px. */
  larguraDaArea: number;
  /** Lados da área principal na tela: o da visão, os dois em Dividir, ou só o lado com foco em Dividir sem espaço. */
  ladosVisiveis: Lado[];
}

export interface OpcoesDaDistribuicao {
  visao: Visao;
  /** A árvore que o usuário deixou visível nesta visão (`interface.arvore[visao]`). */
  arvoreVisivel: boolean;
  /** O lado com foco em Dividir (o último lembrado); padrão, o editor. */
  ladoComFoco?: Lado;
  /** A largura que a pessoa deu à árvore (R-02.13, `interface.larguraDaArvore`); `null` ou ausente, os 214 px. */
  larguraDaArvore?: number | null;
}

/** O que sobra para árvore e área principal, em px CSS, e o mínimo da área principal na visão. */
function espacoDaVisao(larguraDaJanela: number, escala: number, visao: Visao): { resto: number; minimo: number } {
  return {
    resto: Math.floor(larguraDaJanela / escala) - LARGURA_DA_BARRA_DE_PROJETOS,
    minimo: visao === 'dividir' ? AREA_MINIMA_EM_DIVIDIR : AREA_MINIMA_EM_VISAO_UNICA,
  };
}

/**
 * Até onde a árvore pode ir agora, em px: os 480 de R-02.13 ou o que sobra depois do mínimo da área principal, o que for
 * menor. É o limite do arrasto, de End e do `aria-valuemax` da divisória da árvore. Abaixo de 160 a árvore não cabe.
 */
export function maximoDaArvore(larguraDaJanela: number, escala: number, visao: Visao): number {
  const { resto, minimo } = espacoDaVisao(larguraDaJanela, escala, visao);
  return Math.min(LARGURA_MAXIMA_DA_ARVORE, resto - minimo);
}

/** A largura da árvore pedida pelo arrasto, presa entre 160 px e o máximo de agora, em px inteiros (é o que se grava). */
export function larguraDaArvoreNaFaixa(px: number, maximo: number): number {
  return Math.round(limitar(px, LARGURA_MINIMA_DA_ARVORE, Math.max(LARGURA_MINIMA_DA_ARVORE, maximo)));
}

/** A divisória da árvore pelo teclado: setas em passos de 16 px, Home nos 160 px e End no máximo de agora. */
export function posicaoDaDivisoriaDaArvore(atual: number, tecla: TeclaDaDivisoria, maximo: number): number {
  const alvo = tecla === 'Home' ? LARGURA_MINIMA_DA_ARVORE : tecla === 'End' ? maximo : atual + (tecla === 'ArrowRight' ? PASSO_DA_DIVISORIA : -PASSO_DA_DIVISORIA);
  return larguraDaArvoreNaFaixa(alvo, maximo);
}

/**
 * R-06.5 sem o painel: a área principal tem no mínimo 320 px em visão única e 641 px em Dividir. Quando não cabe, a árvore
 * encolhe da largura pedida (R-02.13; 214 px sem ajuste) até 160 px, depois se esconde sozinha (e volta ao alargar); a largura
 * gravada não muda com isso. Se ainda não couber, Dividir mostra só o lado com foco,
 * e o seletor continua marcando Dividir. `larguraDaJanela / escala` é a largura em px CSS (com escala de 150 %, 800 px de
 * janela dão 533 px de página).
 */
export function distribuir(larguraDaJanela: number, escala: number, opcoes: OpcoesDaDistribuicao): Distribuicao {
  const { resto, minimo } = espacoDaVisao(larguraDaJanela, escala, opcoes.visao);
  const pedida = limitar(opcoes.larguraDaArvore ?? LARGURA_DA_ARVORE, LARGURA_MINIMA_DA_ARVORE, LARGURA_MAXIMA_DA_ARVORE);
  let larguraDaArvore: number | null = null;
  if (opcoes.arvoreVisivel) {
    if (resto - pedida >= minimo) larguraDaArvore = pedida;
    else if (resto - LARGURA_MINIMA_DA_ARVORE >= minimo) larguraDaArvore = resto - minimo;
  }
  const larguraDaArea = resto - (larguraDaArvore ?? 0);
  let ladosVisiveis: Lado[];
  if (opcoes.visao === 'editor') ladosVisiveis = ['editor'];
  else if (opcoes.visao === 'terminal') ladosVisiveis = ['terminal'];
  else ladosVisiveis = larguraDaArea >= AREA_MINIMA_EM_DIVIDIR ? ['editor', 'terminal'] : [opcoes.ladoComFoco ?? 'editor'];
  return { larguraDaArvore, larguraDaArea, ladosVisiveis };
}
