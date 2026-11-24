import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PARES, type Par } from './pares-de-contraste';
import { CHAVES_DA_PALETA, DERIVADOS, ESPACOS, NEUTRO, PALETA, TIPOGRAFIA, TOKENS, contraste, cssDoDerivado, misturar, resolverCor } from './tokens';

// CA-06.4: calculado a partir dos tokens. Para cada uma das 8 cores (e para o destaque neutro, sem projeto): texto sobre
// superfícies tingidas com 4,5:1; ícones, indicadores e anel de foco com 3:1; texto do projeto inativo com 4,5:1. Cores
// fixas (número de linha, comentário, realce, 16 cores do terminal) com 4,5:1 sobre o fundo.

/** Superfícies que a cor do projeto tinge (R-06.1): cada uma precisa de ao menos uma linha em PARES. */
const SUPERFICIES_DE_R_06_1 = [
  'barra de título',
  'aba ativa do editor',
  'aba ativa do terminal',
  'seleção da árvore',
  'cursor do editor',
  'botão primário',
  'segmento escolhido do seletor',
  'chip de contexto',
  'link do preview',
];

const CORES = [...CHAVES_DA_PALETA.map((chave) => ({ nome: `${chave} ${PALETA[chave].nome}`, hex: PALETA[chave].hex })), { nome: 'neutro', hex: NEUTRO }];
const doCriterio = PARES.filter((par) => par.origem.startsWith('CA-06.4'));

function conferir(par: Par): string[] {
  const cores = par.porCorDeProjeto ? CORES : [{ nome: 'fixa', hex: NEUTRO }];
  return cores.flatMap(({ nome, hex }) => {
    const valor = contraste(resolverCor(par.frente, hex), resolverCor(par.fundo, hex));
    return valor >= par.minimo ? [] : [`${par.nome} (${nome}): ${valor.toFixed(2)} < ${par.minimo}`];
  });
}

describe('cálculo de cor', () => {
  it('contraste segue a fórmula da WCAG 2', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contraste('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contraste('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contraste('#ffffff', '#777777')).toBe(contraste('#777777', '#ffffff'));
  });

  it('misturar faz o mesmo que color-mix(in srgb, cor P%, base)', () => {
    expect(misturar('#ffffff', '#000000', 0.5)).toBe('#808080');
    expect(misturar('#E58F6A', '#08080a', 0.13)).toBe('#251a16');
    expect(misturar('#ff0000', '#0000ff', 1)).toBe('#ff0000');
    expect(misturar('#ff0000', '#0000ff', 0)).toBe('#0000ff');
    expect(misturar('#102030', '#000000', 0.5)).toBe('#081018');
  });

  it('resolverCor entende hexadecimal, a cor do projeto, tokens fixos e derivados', () => {
    expect(resolverCor('#ABCDEF', '#000000')).toBe('#abcdef');
    expect(resolverCor('--pc', '#E58F6A')).toBe('#e58f6a');
    expect(resolverCor('--fundo', '#E58F6A')).toBe(TOKENS['--fundo']);
    const titulo = DERIVADOS['--titulo-fundo'];
    expect(titulo).toBeDefined();
    expect(resolverCor('--titulo-fundo', '#E58F6A')).toBe(misturar('#E58F6A', resolverCor(titulo!.base, '#E58F6A'), titulo!.proporcao));
    expect(() => resolverCor('--nao-existe', '#000000')).toThrow();
  });
});

describe('paleta (D-071)', () => {
  it('tem as 8 cores, na ordem de atribuição, com os valores da decisão', () => {
    expect(CHAVES_DA_PALETA).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8']);
    expect(CHAVES_DA_PALETA.map((c) => [PALETA[c].nome, PALETA[c].hex.toUpperCase()])).toEqual([
      ['Índigo', '#8F9BFF'],
      ['Céu', '#6FB7D9'],
      ['Lilás', '#B9A3EE'],
      ['Menta', '#6FCFA5'],
      ['Âmbar', '#E2B55A'],
      ['Rosa', '#E58BB3'],
      ['Turquesa', '#5CC8C8'],
      ['Limão', '#B5CF6A'],
    ]);
  });
});

describe('tokens.css e tokens.ts dizem o mesmo', () => {
  const css = readFileSync(resolve('src', 'interface', 'estilo', 'tokens.css'), 'utf8');
  const declaracoes = (seletor: RegExp): Map<string, string> => {
    const bloco = seletor.exec(css)?.[1] ?? '';
    return new Map([...bloco.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim().replace(/\s+/g, ' ')]));
  };

  it('cada token fixo (cor, tipografia, espaço) aparece no :root com o mesmo valor', () => {
    const raiz = declaracoes(/:root\s*\{([^}]*)\}/);
    for (const [nome, valor] of Object.entries({ ...TOKENS, ...TIPOGRAFIA, ...ESPACOS })) expect(raiz.get(nome), nome).toBe(valor);
  });

  it('todo derivado sai de --pc, declarado em :root e em [data-cor] (para valer onde a cor é trocada)', () => {
    const derivados = declaracoes(/:root,\s*\[data-cor\]\s*\{([^}]*)\}/);
    expect([...derivados.keys()].sort()).toEqual(Object.keys(DERIVADOS).sort());
    for (const [nome, derivado] of Object.entries(DERIVADOS)) {
      expect(derivados.get(nome), nome).toBe(cssDoDerivado(derivado));
      expect(cssDoDerivado(derivado)).toContain('var(--pc)');
    }
  });

  it('sem projeto, --pc é o neutro; cada chave da paleta tem seu seletor [data-cor]', () => {
    expect(declaracoes(/:root\s*\{([^}]*)\}/).get('--pc')).toBe(NEUTRO);
    for (const chave of CHAVES_DA_PALETA) {
      expect(declaracoes(new RegExp(`\\[data-cor='${chave}'\\]\\s*\\{([^}]*)\\}`)).get('--pc'), chave).toBe(PALETA[chave].hex);
    }
  });

  it('os módulos de src/compartilhado/estilo não importam de src/interface nem de src/principal', () => {
    for (const arquivo of ['tokens.ts', 'pares-de-contraste.ts']) {
      const fonte = readFileSync(resolve('src', 'compartilhado', 'estilo', arquivo), 'utf8');
      const origens = [...fonte.matchAll(/\bfrom\s+'([^']+)'/g)].map((m) => m[1]!);
      expect(origens.filter((origem) => /interface|principal/.test(origem)), arquivo).toEqual([]);
    }
  });

  it('toda mistura de cor em tokens.css parte de --pc', () => {
    const misturas = [...css.matchAll(/color-mix\(in srgb, (var\(--[\w-]+\))/g)].map((m) => m[1]);
    expect(misturas.length).toBeGreaterThan(0);
    expect(misturas.filter((cor) => cor !== 'var(--pc)')).toEqual([]);
  });
});

describe('CA-06.4: pares de contraste', () => {
  it('toda linha de PARES pertence a CA-06.4 ou a CA-06.14 (nenhuma fica sem conferência)', () => {
    const soltas = PARES.filter((par) => !par.origem.startsWith('CA-06.4') && !par.origem.startsWith('CA-06.14'));
    expect(soltas.map((par) => par.nome)).toEqual([]);
  });

  it('os nomes dos pares são únicos e toda referência existe', () => {
    expect(new Set(PARES.map((par) => par.nome)).size).toBe(PARES.length);
    for (const par of PARES) {
      expect(() => resolverCor(par.frente, NEUTRO), `${par.nome}: ${par.frente}`).not.toThrow();
      expect(() => resolverCor(par.fundo, NEUTRO), `${par.nome}: ${par.fundo}`).not.toThrow();
    }
  });

  it.each(SUPERFICIES_DE_R_06_1)('a superfície tingida "%s" (R-06.1) tem linha em PARES, por cor de projeto', (superficie) => {
    expect(doCriterio.some((par) => par.porCorDeProjeto && par.origem.includes(`R-06.1: ${superficie}`))).toBe(true);
  });

  it('os três indicadores (não salvo, em execução, alerta) e o texto do projeto inativo têm linha', () => {
    for (const marca of ['indicador: não salvo', 'indicador: em execução', 'indicador: alerta', 'projeto inativo', 'projeto indisponível']) {
      expect(doCriterio.some((par) => par.origem.includes(marca)), marca).toBe(true);
    }
    expect(doCriterio.find((par) => par.origem.includes('projeto inativo') && par.minimo === 4.5)?.porCorDeProjeto).toBe(true);
  });

  it('número de linha, comentário, cada cor de realce e as 16 cores do terminal têm 4,5:1 sobre o fundo', () => {
    const fixas = ['--fraco', '--sintaxe-comentario', ...Object.keys(TOKENS).filter((t) => t.startsWith('--sintaxe-') || t.startsWith('--terminal-ansi-'))];
    expect(Object.keys(TOKENS).filter((t) => t.startsWith('--terminal-ansi-'))).toHaveLength(16);
    for (const frente of fixas) {
      expect(doCriterio.some((par) => par.frente === frente && par.fundo === '--fundo' && par.minimo === 4.5 && !par.porCorDeProjeto), frente).toBe(true);
    }
  });

  it('texto tem 4,5:1, ícones e indicadores 3:1: cada par atinge o mínimo para as 8 cores e para o neutro', () => {
    expect(doCriterio.length).toBeGreaterThan(0);
    expect(doCriterio.flatMap(conferir)).toEqual([]);
  });
});
