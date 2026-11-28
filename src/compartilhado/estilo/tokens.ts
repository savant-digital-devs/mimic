/**
 * Tokens visuais do Mimic, tirados do mockup aprovado (docs/produto/mockups/telas-v1.html, D-080) e ajustados onde o
 * contraste pedia (R-06.16, D-087; antes e depois em docs/produto/tokens.md). Este módulo é a fonte dos valores que os
 * testes de contraste conferem; src/interface/estilo/tokens.css declara os mesmos valores para a interface, e um teste
 * compara os dois. Fica em src/compartilhado porque o processo principal também calcula cores (a da barra de título):
 * TS puro, sem DOM e sem importar de src/interface nem de src/principal.
 *
 * Toda cor que depende do projeto sai de `--pc`: a interface marca o elemento com `data-cor="c1"` … `"c8"` (a chave da
 * paleta, D-071) e tokens.css recalcula ali os derivados. Sem projeto, `--pc` é o destaque neutro.
 */

export type ChaveDaCor = 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'c6' | 'c7' | 'c8';

/** Paleta de 8 cores de projeto, na ordem de atribuição (D-071). Gravada como chave, nunca como valor. */
export const PALETA: Record<ChaveDaCor, { nome: string; hex: string }> = {
  c1: { nome: 'Índigo', hex: '#8f9bff' },
  c2: { nome: 'Céu', hex: '#6fb7d9' },
  c3: { nome: 'Lilás', hex: '#b9a3ee' },
  c4: { nome: 'Menta', hex: '#6fcfa5' },
  c5: { nome: 'Âmbar', hex: '#e2b55a' },
  c6: { nome: 'Rosa', hex: '#e58bb3' },
  c7: { nome: 'Turquesa', hex: '#5cc8c8' },
  c8: { nome: 'Limão', hex: '#b5cf6a' },
};

export const CHAVES_DA_PALETA = Object.keys(PALETA) as ChaveDaCor[];

/** Destaque sem projeto aberto (R-06.1: "sem projeto, o destaque é neutro"). É o valor de `--pc` no :root. */
export const NEUTRO = '#c2c4cb';

/** Cores fixas: não mudam com o projeto. O código e o terminal nunca são tingidos (D-063). */
export const TOKENS: Record<string, string> = {
  // Superfícies, da mais funda à mais alta (D-075: quase pretas).
  '--fundo': '#08080a',
  '--campo': '#060607',
  '--painel': '#0d0d10',
  '--dialogo': '#111115',
  '--elevado': '#131317',
  '--sobre': '#15151a',
  '--linha-atual': '#15151a',
  '--selecao-texto': '#283041',
  '--projeto-inativo-base': '#141417',
  // Linhas e bordas. `--linha` separa regiões (decorativa); bordas de controle e alças têm 3:1 (R-06.16).
  '--linha': '#1c1c21',
  '--borda-dialogo': '#2c2c34',
  '--borda-controle': '#6a6d78',
  '--alca': '#5f6169',
  // Texto: principal, esmaecido (detalhe, inclusive em item selecionado) e fraco (número de linha, atalho, fechar aba).
  '--texto': '#ededf0',
  '--esmaecido': '#a1a3aa',
  '--fraco': '#8b8e97',
  '--sobre-cor': '#0b0b0c',
  '--marca-texto': '#111111',
  // Anel de foco duplo (R-06.16): escuro por dentro, claro por fora.
  '--foco': '#f4f4f6',
  '--foco-interno': '#08080a',
  // Estados.
  '--ok': '#7fd38a',
  '--aviso': '#efc35f',
  '--erro': '#f08a7a',
  '--pilula-ok': '#1b2a1d',
  '--pilula-aviso': '#2a2412',
  '--faixa-aviso': '#1b160a',
  '--faixa-revisao': '#12161f',
  // Realce de sintaxe (fixo, D-063).
  '--sintaxe-palavra': '#8fb1ea',
  '--sintaxe-texto': '#c7cf9a',
  '--sintaxe-comentario': '#858994',
  '--sintaxe-numero': '#e3b98a',
  '--sintaxe-tipo': '#7fd0c4',
  // As 16 cores do terminal, todas com 4,5:1 sobre o fundo (CA-06.4), inclusive o "preto".
  '--terminal-ansi-preto': '#787b84',
  '--terminal-ansi-vermelho': '#f08a7a',
  '--terminal-ansi-verde': '#7fd38a',
  '--terminal-ansi-amarelo': '#efc35f',
  '--terminal-ansi-azul': '#8fb1ea',
  '--terminal-ansi-magenta': '#d4a3e6',
  '--terminal-ansi-ciano': '#7fd0c4',
  '--terminal-ansi-branco': '#d4d6dc',
  '--terminal-ansi-preto-brilhante': '#9a9ca3',
  '--terminal-ansi-vermelho-brilhante': '#ffaa9c',
  '--terminal-ansi-verde-brilhante': '#a6e8ae',
  '--terminal-ansi-amarelo-brilhante': '#f7d88f',
  '--terminal-ansi-azul-brilhante': '#b3cbf3',
  '--terminal-ansi-magenta-brilhante': '#e6c3f2',
  '--terminal-ansi-ciano-brilhante': '#a6e5db',
  '--terminal-ansi-branco-brilhante': '#f4f4f6',
};

/** Derivados da cor do projeto: `color-mix(in srgb, var(--pc) P%, var(base))`. */
export interface Derivado {
  base: string;
  proporcao: number;
}

export const DERIVADOS: Record<string, Derivado> = {
  '--titulo-fundo': { base: '--painel', proporcao: 0.04 },
  '--aba-ativa-fundo': { base: '--fundo', proporcao: 0.08 },
  '--arvore-selecao-fundo': { base: '--painel', proporcao: 0.18 },
  '--item-escolhido-fundo': { base: '--fundo', proporcao: 0.2 },
  '--chip-borda': { base: '--linha', proporcao: 0.65 },
  '--projeto-inativo-fundo': { base: '--projeto-inativo-base', proporcao: 0.3 },
};

/**
 * D-292 e R-17.16: os temas da janela (o do workspace ativo). Cada um troca só as cores daqui (o resto é o de TOKENS);
 * `derivados` são superfícies do tema que já levam a cor do workspace (Free tinge o painel). src/interface/estilo/temas.css
 * declara os mesmos valores e um teste compara os dois. Os nomes são os de `TEMAS_DO_PROJETO` (sem importar de lá: este módulo
 * não depende de outro).
 */
export type NomeDoTema = 'padrao' | 'trabalho' | 'free' | 'pessoal';

export const TEMAS: Record<NomeDoTema, { cores: Record<string, string>; derivados: Record<string, Derivado> }> = {
  padrao: { cores: {}, derivados: {} },
  trabalho: {
    cores: {
      '--fundo': '#0a0c10',
      '--campo': '#080a0d',
      '--painel': '#0e1117',
      '--dialogo': '#12161d',
      '--elevado': '#151a22',
      '--sobre': '#181e27',
      '--linha-atual': '#151a22',
      '--projeto-inativo-base': '#12161d',
      '--linha': '#1d2430',
      '--borda-dialogo': '#2b3442',
      '--texto': '#e6eaf0',
      '--esmaecido': '#9aa4b2',
      '--fraco': '#8a94a2',
      '--foco-interno': '#0a0c10',
    },
    derivados: {},
  },
  free: {
    cores: {
      '--fundo': '#0a0812',
      '--campo': '#08060f',
      '--dialogo': '#14101f',
      '--elevado': '#171226',
      '--sobre': '#1b152c',
      '--linha-atual': '#171226',
      '--projeto-inativo-base': '#15111f',
      '--linha': '#241d36',
      '--borda-dialogo': '#352a50',
      // CA-17.30: a alça do padrão (#5f6169) dá 2,99:1 sobre o painel do Free com o neutro; um tom acima volta aos 3:1.
      '--alca': '#62646c',
      '--texto': '#efeaf9',
      '--esmaecido': '#aba3bf',
      '--fraco': '#968dab',
      '--foco-interno': '#0a0812',
    },
    derivados: { '--painel': { base: '#0f0c19', proporcao: 0.03 } },
  },
  pessoal: {
    cores: {
      '--fundo': '#0d0a08',
      '--campo': '#0a0806',
      '--painel': '#13100d',
      '--dialogo': '#18140f',
      '--elevado': '#1b1611',
      '--sobre': '#201a14',
      '--linha-atual': '#1b1611',
      '--projeto-inativo-base': '#18140f',
      '--linha': '#2a221a',
      '--borda-dialogo': '#3a3026',
      '--texto': '#f2ece4',
      '--esmaecido': '#b2a799',
      '--fraco': '#9c9184',
      '--foco-interno': '#0d0a08',
    },
    derivados: {},
  },
};

/** Tipografia (R-06.6, D-071): Sora na interface, JetBrains Mono no código e no terminal, embutidas. */
export const TIPOGRAFIA: Record<string, string> = {
  '--fonte-interface': "'Sora', system-ui, 'Segoe UI', sans-serif",
  '--fonte-codigo': "'JetBrains Mono', ui-monospace, Consolas, monospace",
  '--tamanho-interface': '12.5px',
  '--tamanho-pequeno': '11.5px',
  '--tamanho-rotulo': '10.5px',
  '--tamanho-titulo': '13.5px',
  '--tamanho-destaque': '16px',
  '--tamanho-codigo': '13px',
  '--altura-linha-interface': '1.5',
  '--altura-linha-codigo': '1.62',
  '--peso-normal': '400',
  '--peso-medio': '500',
  '--peso-forte': '600',
};

/** Espaços, raios e medidas fixas da casca. */
export const ESPACOS: Record<string, string> = {
  '--espaco-1': '2px',
  '--espaco-2': '4px',
  '--espaco-3': '6px',
  '--espaco-4': '8px',
  '--espaco-5': '10px',
  '--espaco-6': '12px',
  '--espaco-7': '16px',
  '--espaco-8': '20px',
  '--raio-pequeno': '4px',
  '--raio': '6px',
  '--raio-medio': '8px',
  '--raio-grande': '10px',
  '--raio-dialogo': '12px',
  '--altura-titulo': '38px',
  '--altura-abas': '34px',
  '--altura-status': '26px',
  '--icone-projeto': '36px',
  '--largura-barra-projetos': '54px',
  '--largura-arvore': '214px',
  '--largura-painel': '318px',
};

/** Larguras, em px, que regem quem cede em janela estreita (R-06.5). */
export const LARGURAS = {
  janelaMinima: 800,
  barraDeProjetos: 54,
  arvore: 214,
  arvoreMinima: 160,
  painel: 318,
  painelMinimo: 280,
  areaMinima: 320,
  areaMinimaDividir: 641,
} as const;

function canais(hex: string): [number, number, number] {
  const limpo = /^#([0-9a-f]{6})$/i.exec(hex)?.[1];
  if (!limpo) throw new Error(`Cor inválida: ${hex}`);
  return [0, 2, 4].map((i) => Number.parseInt(limpo.slice(i, i + 2), 16)) as [number, number, number];
}

function luminancia(hex: string): number {
  const [r, g, b] = canais(hex).map((valor) => {
    const c = valor / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste da WCAG 2 entre duas cores hexadecimais (#rrggbb), de 1 a 21. */
export function contraste(a: string, b: string): number {
  const [clara, escura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (clara + 0.05) / (escura + 0.05);
}

/** O mesmo que `color-mix(in srgb, cor P%, base)`, com `proporcao` = P / 100. Devolve #rrggbb. */
export function misturar(cor: string, base: string, proporcao: number): string {
  const a = canais(cor);
  const b = canais(base);
  return `#${a.map((valor, i) => Math.round(valor * proporcao + b[i]! * (1 - proporcao)).toString(16).padStart(2, '0')).join('')}`;
}

/** Texto CSS de um derivado, como aparece em tokens.css. */
export function cssDoDerivado(derivado: Derivado): string {
  return `color-mix(in srgb, var(--pc) ${Math.round(derivado.proporcao * 1000) / 10}%, var(${derivado.base}))`;
}

/**
 * Resolve `#rrggbb`, `--pc` (a cor dada) ou um token fixo ou derivado para #rrggbb minúsculo, no tema dado (sem tema, o
 * padrão): o tema troca as superfícies e o texto, e os derivados da cor saem das superfícies do tema (temas.css).
 */
export function resolverCor(referencia: string, pc: string, tema: NomeDoTema = 'padrao'): string {
  if (referencia.startsWith('#')) return `#${canais(referencia).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  if (referencia === '--pc') return resolverCor(pc, pc);
  const doTema = TEMAS[tema];
  const derivado = doTema.derivados[referencia] ?? (doTema.cores[referencia] ? undefined : DERIVADOS[referencia]);
  if (derivado) return misturar(resolverCor(pc, pc), resolverCor(derivado.base, pc, tema), derivado.proporcao);
  const fixo = doTema.cores[referencia] ?? TOKENS[referencia];
  if (fixo) return resolverCor(fixo, pc);
  throw new Error(`Token de cor desconhecido: ${referencia}`);
}
