// Estado de interface de cada projeto, gravado em `projetos.json` (formato 3). Puro: sem Node, sem DOM e sem zod, porque a
// interface importa daqui (D-139: o zod sonda `new Function` e a política de conteúdo proíbe eval). O esquema que lê o
// arquivo, com cada campo inválido voltando ao seu padrão, fica em `principal/dados/esquemas.ts`. Padrões do mockup aprovado.

export type Visao = 'editor' | 'terminal' | 'dividir';

/** D-292: o tema da interface do projeto (cores das superfícies, fontes e raios); a cor do projeto continua o destaque. */
export const TEMAS_DO_PROJETO = ['padrao', 'trabalho', 'free', 'pessoal'] as const;
export type TemaDoProjeto = (typeof TEMAS_DO_PROJETO)[number];

export interface InterfaceDoProjeto {
  visao: Visao;
  /** Árvore visível por visão. */
  arvore: { editor: boolean; terminal: boolean; dividir: boolean };
  /**
   * Fração da área principal ocupada pelo editor em Dividir, de 0,05 a 0,95; `null` = ainda não arrastada (metade).
   * Os limites de 320 px de cada lado são aplicados na tela, não na gravação (M-5).
   */
  divisoria: number | null;
  /**
   * Largura da árvore em px, de 160 a 480 (R-02.13); `null` = ainda não ajustada (os 214 px do mockup). É a largura pedida:
   * numa janela estreita a árvore encolhe ou se esconde na tela (R-06.5) e o valor gravado não muda.
   */
  larguraDaArvore: number | null;
  /** O painel de contexto está aberto neste projeto (R-16.2: lembrado por projeto). */
  painelAberto: boolean;
  /**
   * Largura do painel de contexto em px, de 280 a 520 (R-16.2); `null` = ainda não ajustada (os 318 px do mockup). Como a da
   * árvore, é a largura pedida: a janela estreita o encolhe ou o sobrepõe na tela sem mudar o valor gravado.
   */
  larguraDoPainel: number | null;
  /** D-292: o tema; ausente vale 'padrao'. */
  tema?: TemaDoProjeto;
}

export const DIVISORIA_MINIMA = 0.05;
export const DIVISORIA_MAXIMA = 0.95;
/** R-02.13: a faixa da largura da árvore, em px. O mínimo é o mesmo até onde ela encolhe sozinha (R-06.5). */
export const LARGURA_MINIMA_DA_ARVORE = 160;
export const LARGURA_MAXIMA_DA_ARVORE = 480;

export const INTERFACE_PADRAO: InterfaceDoProjeto = Object.freeze({
  visao: 'editor',
  arvore: Object.freeze({ editor: true, terminal: false, dividir: false }),
  divisoria: null,
  larguraDaArvore: null,
  painelAberto: false,
  larguraDoPainel: null,
}) as InterfaceDoProjeto;
