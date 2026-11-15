// Regras puras do layout da árvore e da área principal (R-06.5, parte sem o painel de contexto; R-02.13; CA-D.2; tabela "Layout em 800 px" de
// docs/produto/tokens.md). Sem DOM: a AreaPrincipal mede a largura e aplica o resultado.
import { DIVISORIA_MAXIMA, DIVISORIA_MINIMA, LARGURA_MAXIMA_DA_ARVORE, LARGURA_MINIMA_DA_ARVORE } from '../../compartilhado/projetos/interface-do-projeto';
import { LARGURA_DO_PAINEL, LARGURA_MAXIMA_DO_PAINEL, LARGURA_MINIMA_DO_PAINEL } from '../../compartilhado/contexto/contrato';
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

export interface DistribuicaoComPainel extends Distribuicao {
  /** Largura do painel de contexto em px, ou `null` com ele fechado. */
  larguraDoPainel: number | null;
  /** O painel não coube ao lado da área principal e fica por cima dela, à direita (R-06.5). */
  painelSobreposto: boolean;
}

export interface OpcoesComPainel extends OpcoesDaDistribuicao {
  painelAberto: boolean;
  /** A largura que a pessoa deu ao painel (R-16.2, `interface.larguraDoPainel`); `null` ou ausente, os 318 px. */
  larguraDoPainel?: number | null;
}

/**
 * R-06.5 com o painel de contexto (tabela "Layout em 800 px" de tokens.md). Quando não cabe, cede nesta ordem: a árvore
 * encolhe até 160 px; o painel encolhe até 280 px; a árvore se esconde (e o painel volta à largura que couber, até a pedida);
 * o painel passa a sobrepor a área principal, na largura dele; por último, Dividir mostra só o lado com foco. As larguras
 * gravadas não mudam com nada disso.
 */
export function distribuirComPainel(larguraDaJanela: number, escala: number, opcoes: OpcoesComPainel): DistribuicaoComPainel {
  const semPainel = distribuir(larguraDaJanela, escala, opcoes);
  if (!opcoes.painelAberto) return { ...semPainel, larguraDoPainel: null, painelSobreposto: false };
  const { resto, minimo } = espacoDaVisao(larguraDaJanela, escala, opcoes.visao);
  const painel = limitar(opcoes.larguraDoPainel ?? LARGURA_DO_PAINEL, LARGURA_MINIMA_DO_PAINEL, LARGURA_MAXIMA_DO_PAINEL);
  const arvore = limitar(opcoes.larguraDaArvore ?? LARGURA_DA_ARVORE, LARGURA_MINIMA_DA_ARVORE, LARGURA_MAXIMA_DA_ARVORE);
  const lados = (area: number): Lado[] => {
    if (opcoes.visao !== 'dividir') return [opcoes.visao];
    return area >= AREA_MINIMA_EM_DIVIDIR ? ['editor', 'terminal'] : [opcoes.ladoComFoco ?? 'editor'];
  };
  const lado = (larguraDaArvore: number | null, larguraDoPainel: number): DistribuicaoComPainel => {
    const larguraDaArea = resto - (larguraDaArvore ?? 0) - larguraDoPainel;
    return { larguraDaArvore, larguraDaArea, ladosVisiveis: lados(larguraDaArea), larguraDoPainel, painelSobreposto: false };
  };
  if (opcoes.arvoreVisivel) {
    // Tudo cabe; senão a árvore encolhe até 160 px; senão o painel encolhe até 280 px com a árvore em 160.
    if (resto - arvore - painel >= minimo) return lado(arvore, painel);
    if (resto - painel - minimo >= LARGURA_MINIMA_DA_ARVORE) return lado(resto - painel - minimo, painel);
    if (resto - LARGURA_MINIMA_DA_ARVORE - minimo >= LARGURA_MINIMA_DO_PAINEL) return lado(LARGURA_MINIMA_DA_ARVORE, resto - LARGURA_MINIMA_DA_ARVORE - minimo);
  }
  // A árvore se esconde (ou já estava escondida) e o painel fica com o que couber, até a largura pedida.
  const semArvore = Math.min(painel, resto - minimo);
  if (semArvore >= LARGURA_MINIMA_DO_PAINEL) return lado(null, semArvore);
  // Nem assim: o painel sobrepõe a área principal, e ela se distribui como se ele não estivesse lá.
  return { ...semPainel, larguraDoPainel: Math.min(painel, Math.max(LARGURA_MINIMA_DO_PAINEL, resto)), painelSobreposto: true };
}

/**
 * Até onde o painel pode ir agora, em px: os 520 de R-16.2 ou o que sobra depois da árvore na tela e do mínimo da área
 * principal, o que for menor (nunca menos que 280). É o limite do arrasto, de Home e do `aria-valuemax` da divisória dele.
 */
export function maximoDoPainel(larguraDaJanela: number, escala: number, visao: Visao, larguraDaArvoreNaTela: number | null, sobreposto: boolean): number {
  const { resto, minimo } = espacoDaVisao(larguraDaJanela, escala, visao);
  const cabe = sobreposto ? resto : resto - minimo - (larguraDaArvoreNaTela ?? 0);
  return Math.max(LARGURA_MINIMA_DO_PAINEL, Math.min(LARGURA_MAXIMA_DO_PAINEL, cabe));
}

/** A largura do painel pedida pelo arrasto, presa entre 280 px e o máximo de agora, em px inteiros (é o que se grava). */
export function larguraDoPainelNaFaixa(px: number, maximo: number): number {
  return Math.round(limitar(px, LARGURA_MINIMA_DO_PAINEL, Math.max(LARGURA_MINIMA_DO_PAINEL, maximo)));
}

/**
 * A divisória do painel pelo teclado: o painel fica à direita dela, então a seta para a esquerda o alarga e a para a direita
 * o estreita, em passos de 16 px; Home vai ao máximo de agora e End aos 280 px.
 */
export function posicaoDaDivisoriaDoPainel(atual: number, tecla: TeclaDaDivisoria, maximo: number): number {
  const alvo = tecla === 'Home' ? maximo : tecla === 'End' ? LARGURA_MINIMA_DO_PAINEL : atual + (tecla === 'ArrowLeft' ? PASSO_DA_DIVISORIA : -PASSO_DA_DIVISORIA);
  return larguraDoPainelNaFaixa(alvo, maximo);
}
