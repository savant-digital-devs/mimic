import { describe, expect, it } from 'vitest';
import { alinharLadoALado, contarLinhas, lerDiff, linhasDaArvore } from './diff';

const TRECHO = ['@@ -10,4 +10,5 @@', ' antes', '-velha um', '-velha dois', '+nova um', '+nova dois', '+nova tres', ' depois'].join('\n');

describe('lerDiff', () => {
  it('numera as linhas antigas e novas a partir do cabeçalho do trecho', () => {
    const linhas = lerDiff(TRECHO);
    expect(linhas[1]).toMatchObject({ tipo: 'contexto', antiga: 10, nova: 10, texto: 'antes' });
    expect(linhas[2]).toMatchObject({ tipo: 'remocao', antiga: 11, nova: null });
    expect(linhas[4]).toMatchObject({ tipo: 'adicao', antiga: null, nova: 11 });
    expect(linhas[7]).toMatchObject({ tipo: 'contexto', antiga: 13, nova: 14, texto: 'depois' });
  });

  it('trata o arquivo novo como só adições a partir da linha 1', () => {
    const linhas = lerDiff(['@@ -0,0 +1,2 @@', '+um', '+dois'].join('\n'));
    expect(linhas.map((l) => l.nova)).toEqual([null, 1, 2]);
  });
});

describe('contarLinhas', () => {
  it('conta adições e remoções', () => {
    expect(contarLinhas(lerDiff(TRECHO))).toEqual({ adicoes: 3, remocoes: 2 });
  });
});

describe('alinharLadoALado', () => {
  it('pareia remoções com adições e deixa o vazio do lado menor', () => {
    const pares = alinharLadoALado(lerDiff(TRECHO));
    expect(pares).toHaveLength(6);
    expect(pares[2]).toMatchObject({ esquerda: { texto: 'velha um' }, direita: { texto: 'nova um' } });
    expect(pares[4]).toMatchObject({ esquerda: null, direita: { texto: 'nova tres' } });
  });
});

describe('linhasDaArvore', () => {
  it('emite cada pasta uma vez, antes dos arquivos dela', () => {
    const linhas = linhasDaArvore(['src/b/dois.ts', 'src/b/um.ts', 'raiz.md', 'src/a/tres.ts']);
    expect(linhas.map((l) => `${l.nivel}:${l.tipo}:${l.nome}`)).toEqual([
      '0:arquivo:raiz.md',
      '0:pasta:src',
      '1:pasta:a',
      '2:arquivo:tres.ts',
      '1:pasta:b',
      '2:arquivo:dois.ts',
      '2:arquivo:um.ts',
    ]);
  });
});
