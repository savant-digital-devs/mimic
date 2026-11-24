import { describe, expect, it } from 'vitest';
import { lerMarkdown, trechos } from './markdown';

// D-264: o Markdown das respostas vira dados para React (nunca HTML).

describe('trechos', () => {
  it('código, negrito e itálico; dentro do código nada é lido', () => {
    expect(trechos('use `**x**` e **forte** e *leve*')).toEqual([
      { tipo: 'texto', texto: 'use ' },
      { tipo: 'codigo', texto: '**x**' },
      { tipo: 'texto', texto: ' e ' },
      { tipo: 'forte', texto: 'forte' },
      { tipo: 'texto', texto: ' e ' },
      { tipo: 'enfase', texto: 'leve' },
    ]);
  });

  it('HTML fica como texto', () => {
    expect(trechos('<img src=x onerror=alert(1)>')).toEqual([{ tipo: 'texto', texto: '<img src=x onerror=alert(1)>' }]);
  });
});

describe('lerMarkdown', () => {
  it('parágrafos, títulos e listas', () => {
    const blocos = lerMarkdown('# Título\n\nlinha 1\nlinha 2\n\n- a\n- b\n1. c');
    expect(blocos.map((b) => b.tipo)).toEqual(['titulo', 'paragrafo', 'lista', 'lista']);
    expect(blocos[1]).toMatchObject({ tipo: 'paragrafo', linhas: [[{ tipo: 'texto', texto: 'linha 1' }], [{ tipo: 'texto', texto: 'linha 2' }]] });
    expect(blocos[2]).toMatchObject({ tipo: 'lista', ordenada: false });
    expect(blocos[3]).toMatchObject({ tipo: 'lista', ordenada: true });
  });

  it('bloco de código fechado e o ainda aberto (resposta chegando)', () => {
    expect(lerMarkdown('```ts\nconst a = 1;\n```\nfim')).toEqual([
      { tipo: 'codigo', linguagem: 'ts', texto: 'const a = 1;', aberto: false },
      { tipo: 'paragrafo', linhas: [[{ tipo: 'texto', texto: 'fim' }]] },
    ]);
    expect(lerMarkdown('```\nmeio')).toEqual([{ tipo: 'codigo', linguagem: '', texto: 'meio', aberto: true }]);
  });
});
