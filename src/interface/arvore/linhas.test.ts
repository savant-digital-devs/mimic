import { describe, expect, it } from 'vitest';
import { LIMITE_DA_PASTA, type LinkDoItem, type ListagemDaPasta } from '../../compartilhado/arvore/contrato';
import type { ArvoreDoProjeto, LeituraDaPasta } from './estado-da-arvore';
import { achatar, SUFIXO_DO_ESTADO, SUFIXO_DO_MAIS } from './linhas';

// Plano 04, tarefa 6 (dívida D-143): o achatamento da árvore em linhas, na ordem da tela.

/** `nome/` é pasta; `nome@<link>` leva a marca de link. */
function lista(nomes: string[], total = nomes.length): ListagemDaPasta {
  const saida: ListagemDaPasta = { total, nomes: [], tipos: [], links: [] };
  for (const bruto of nomes) {
    const [semLink, link] = bruto.split('@') as [string, LinkDoItem | undefined];
    const pasta = semLink.endsWith('/') || (link !== undefined && bruto.endsWith('/'));
    const nome = semLink.replace(/\/$/, '');
    saida.nomes.push(nome);
    saida.tipos.push(pasta ? 'pasta' : 'arquivo');
    saida.links.push((link?.replace(/\/$/, '') as LinkDoItem | undefined) ?? 'nao');
  }
  return saida;
}

const lida = (listagem: ListagemDaPasta): LeituraDaPasta => ({ tipo: 'lida', listagem });

function arvore(abertas: string[], leituras: Record<string, LeituraDaPasta>): ArvoreDoProjeto {
  return { abertas: new Set(['', ...abertas]), leituras: new Map(Object.entries(leituras)), selecionado: null, rolagem: 0, observacao: 'ativa' };
}

const resumo = (a: ArvoreDoProjeto) => achatar(a).map((l) => [l.chave, l.nivel, l.indicePai, l.posicao, l.irmaos, l.papel]);

describe('CA-02.2: linhas da árvore', () => {
  it('raiz com a aberta e b.ts dá as linhas com níveis, posição e irmãos certos', () => {
    const a = arvore(['a', 'a\\d'], {
      '': lida(lista(['a/', 'b.ts'])),
      a: lida(lista(['c.ts', 'd/', 'e.ts'])),
      'a\\d': lida(lista(['f.ts'])),
    });
    expect(resumo(a)).toEqual([
      ['a', 0, -1, 1, 2, 'item'],
      ['a\\c.ts', 1, 0, 1, 3, 'item'],
      ['a\\d', 1, 0, 2, 3, 'item'],
      ['a\\d\\f.ts', 2, 2, 1, 1, 'item'],
      ['a\\e.ts', 1, 0, 3, 3, 'item'],
      ['b.ts', 0, -1, 2, 2, 'item'],
    ]);
    const [pastaA, , pastaD, , , arquivoB] = achatar(a);
    expect(pastaA).toMatchObject({ nome: 'a', tipo: 'pasta', expansivel: true, aberta: true, lendo: false });
    expect(pastaD).toMatchObject({ nome: 'd', aberta: true });
    expect(arquivoB).toMatchObject({ nome: 'b.ts', tipo: 'arquivo', expansivel: false, aberta: false, link: 'nao' });
  });
});

describe('CA-02.4: linhas da árvore', () => {
  it('50.001 itens dão 50.000 linhas e uma linha mais com resto 1', () => {
    const nomes = Array.from({ length: LIMITE_DA_PASTA }, (_, i) => `f${i}.ts`);
    const linhas = achatar(arvore([], { '': lida(lista(nomes, LIMITE_DA_PASTA + 1)) }));
    expect(linhas).toHaveLength(LIMITE_DA_PASTA + 1);
    expect(linhas.filter((l) => l.papel === 'item')).toHaveLength(50_000);
    const mais = linhas.at(-1)!;
    expect(mais).toMatchObject({ chave: SUFIXO_DO_MAIS, papel: 'mais', resto: 1, nivel: 0, indicePai: -1, posicao: 50_001, irmaos: 50_001 });
    expect(linhas[0]).toMatchObject({ posicao: 1, irmaos: 50_001 });
  });
});

describe('CA-C.4: linhas da árvore', () => {
  it('pasta aberta vazia dá linha vazia, negada dá linha negada e pasta lendo sem anterior dá só a linha dela', () => {
    const a = arvore(['v', 'n', 'l'], {
      '': lida(lista(['l/', 'n/', 'v/'])),
      v: lida(lista([])),
      n: { tipo: 'erro', codigo: 'ACESSO_NEGADO' },
      l: { tipo: 'lendo', desde: 0, anterior: null },
    });
    const linhas = achatar(a);
    expect(linhas.map((l) => l.chave)).toEqual(['l', 'n', `n${SUFIXO_DO_ESTADO}`, 'v', `v${SUFIXO_DO_ESTADO}`]);
    expect(linhas[0]).toMatchObject({ papel: 'item', aberta: true, lendo: true });
    expect(linhas[2]).toMatchObject({ papel: 'estado', estado: 'negada', codigo: 'ACESSO_NEGADO', nivel: 1, indicePai: 1, posicao: 1, irmaos: 1 });
    expect(linhas[4]).toMatchObject({ papel: 'estado', estado: 'vazia', nivel: 1, indicePai: 3 });
    expect(linhas[4]!.codigo).toBeUndefined();
  });
});

describe('linhas da árvore', () => {
  it('FORA_DO_PROJETO dá a linha fora e outro erro dá a linha erro com o código', () => {
    const linhas = achatar(
      arvore(['f', 'e'], {
        '': lida(lista(['e/', 'f/'])),
        f: { tipo: 'erro', codigo: 'FORA_DO_PROJETO' },
        e: { tipo: 'erro', codigo: 'TEMPO_ESGOTADO' },
      }),
    );
    expect(linhas.filter((l) => l.papel === 'estado').map((l) => [l.chave, l.estado, l.codigo])).toEqual([
      [`e${SUFIXO_DO_ESTADO}`, 'erro', 'TEMPO_ESGOTADO'],
      [`f${SUFIXO_DO_ESTADO}`, 'fora', 'FORA_DO_PROJETO'],
    ]);
  });

  it('pasta lendo com a listagem anterior mostra a anterior e marca lendo; vazia cortada (total > 0) não é vazia', () => {
    const linhas = achatar(
      arvore(['a', 'c'], {
        '': lida(lista(['a/', 'c/'])),
        a: { tipo: 'lendo', desde: 0, anterior: lista(['x.ts']) },
        c: lida(lista([], 3)),
      }),
    );
    expect(linhas.map((l) => [l.chave, l.papel])).toEqual([
      ['a', 'item'],
      ['a\\x.ts', 'item'],
      ['c', 'item'],
      [`c${SUFIXO_DO_MAIS}`, 'mais'],
    ]);
    expect(linhas[0]!.lendo).toBe(true);
    expect(linhas[3]).toMatchObject({ resto: 3, nivel: 1, indicePai: 2, posicao: 1, irmaos: 1 });
  });

  it('linha mais de subpasta fica no nível dela, depois dos itens, e conta nos irmãos', () => {
    const linhas = achatar(arvore(['a'], { '': lida(lista(['a/', 'z.ts'])), a: lida(lista(['b.ts', 'c.ts'], 7)) }));
    expect(linhas.map((l) => [l.chave, l.nivel, l.posicao, l.irmaos])).toEqual([
      ['a', 0, 1, 2],
      ['a\\b.ts', 1, 1, 3],
      ['a\\c.ts', 1, 2, 3],
      [`a${SUFIXO_DO_MAIS}`, 1, 3, 3],
      ['z.ts', 0, 2, 2],
    ]);
    expect(linhas[3]!.resto).toBe(5);
  });

  it('pasta fechada não desce mesmo com leitura guardada, link quebrado não é expansível e link de pasta é', () => {
    const linhas = achatar(
      arvore([], {
        '': lida(lista(['a/', 'q@quebrado/', 'j@dentro/', 'k@fora/', 'n@nao-conferido/', 't.ts@fora'])),
        a: lida(lista(['x.ts'])),
      }),
    );
    expect(linhas.map((l) => [l.chave, l.expansivel, l.link])).toEqual([
      ['a', true, 'nao'],
      ['q', false, 'quebrado'],
      ['j', true, 'dentro'],
      ['k', true, 'fora'],
      ['n', true, 'nao-conferido'],
      ['t.ts', false, 'fora'],
    ]);
  });

  it('link quebrado em abertas não vira aberta nem desce', () => {
    const linhas = achatar(arvore(['q'], { '': lida(lista(['q@quebrado/'])), q: lida(lista(['x.ts'])) }));
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({ aberta: false, expansivel: false });
  });

  it('pasta aberta sem leitura e raiz sem leitura ou com erro não dão linha de estado', () => {
    expect(achatar(arvore(['a'], { '': lida(lista(['a/'])) })).map((l) => l.chave)).toEqual(['a']);
    expect(achatar(arvore([], {}))).toEqual([]);
    expect(achatar(arvore([], { '': { tipo: 'erro', codigo: 'ACESSO_NEGADO' } }))).toEqual([]);
    expect(achatar(arvore([], { '': lida(lista([])) }))).toEqual([]);
  });

  it('a lista é reaproveitada com as mesmas abertas e leituras e refeita quando uma delas troca', () => {
    const base = arvore(['a'], { '': lida(lista(['a/'])), a: lida(lista(['x.ts'])) });
    const primeira = achatar(base);
    // Outro retrato com as mesmas coleções (troca de seleção): a mesma lista.
    expect(achatar({ ...base, selecionado: 'a' })).toBe(primeira);
    const semA = new Set(['']);
    const fechada = achatar({ ...base, abertas: semA });
    expect(fechada).not.toBe(primeira);
    expect(fechada.map((l) => l.chave)).toEqual(['a']);
    const outrasLeituras = achatar({ ...base, leituras: new Map(base.leituras) });
    expect(outrasLeituras).not.toBe(primeira);
    expect(outrasLeituras).toEqual(primeira);
  });
});
