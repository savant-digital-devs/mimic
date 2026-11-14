import { describe, expect, it } from 'vitest';
import { ehAPropriaRaiz, pastaMaeDoRelativo, pastaMaeRelativa, relativoDoEvento } from './caminho-do-evento';

describe('CA-02.3: pasta-mãe do evento', () => {
  it('raiz C:\\p e evento C:\\P\\src\\a.ts dão src, C:\\p\\a.ts dá vazio, C:\\p-outro\\a.ts dá null e a própria raiz dá vazio (a raiz como pasta suja)', () => {
    expect(pastaMaeRelativa('C:\\p', 'C:\\P\\src\\a.ts')).toBe('src');
    expect(pastaMaeRelativa('C:\\p', 'C:\\p\\a.ts')).toBe('');
    expect(pastaMaeRelativa('C:\\p', 'C:\\p-outro\\a.ts')).toBeNull();
    expect(pastaMaeRelativa('C:\\p', 'C:\\p')).toBe('');
    expect(pastaMaeRelativa('C:\\p', 'c:\\P\\')).toBe('');
  });

  it('relativoDoEvento: relativo com barra invertida, sem diferenciar caixa no prefixo e preservando a caixa do resto', () => {
    expect(relativoDoEvento('C:\\p', 'C:\\p\\src\\App.TSX')).toBe('src\\App.TSX');
    expect(relativoDoEvento('C:\\Proj', 'c:\\proj\\Src\\a.ts')).toBe('Src\\a.ts');
    expect(relativoDoEvento('C:\\p\\', 'C:\\p\\a.ts')).toBe('a.ts');
    expect(relativoDoEvento('C:/p', 'C:/p/src/a.ts')).toBe('src\\a.ts');
    expect(relativoDoEvento('C:\\p', 'C:\\p\\src\\')).toBe('src');
  });

  it('relativoDoEvento: fora da raiz, prefixo parecido, a própria raiz e raiz vazia dão null', () => {
    expect(relativoDoEvento('C:\\p', 'C:\\p-outro\\a.ts')).toBeNull();
    expect(relativoDoEvento('C:\\p', 'C:\\pa.ts')).toBeNull();
    expect(relativoDoEvento('C:\\p', 'D:\\p\\a.ts')).toBeNull();
    expect(relativoDoEvento('C:\\p', 'C:\\p')).toBeNull();
    expect(relativoDoEvento('C:\\p', 'C:\\p\\')).toBeNull();
    expect(relativoDoEvento('C:\\p', 'C:\\')).toBeNull();
    expect(relativoDoEvento('', 'C:\\p\\a.ts')).toBeNull();
  });

  it('ehAPropriaRaiz: só a raiz (com ou sem barra final, qualquer caixa); filho e prefixo parecido não', () => {
    expect(ehAPropriaRaiz('C:\\p', 'C:\\p')).toBe(true);
    expect(ehAPropriaRaiz('C:\\p', 'c:\\P\\')).toBe(true);
    expect(ehAPropriaRaiz('C:\\p\\', 'C:/p')).toBe(true);
    expect(ehAPropriaRaiz('C:\\p', 'C:\\p\\a')).toBe(false);
    expect(ehAPropriaRaiz('C:\\p', 'C:\\pa')).toBe(false);
    expect(ehAPropriaRaiz('', '')).toBe(false);
  });

  it('pastaMaeDoRelativo: a mãe com barra invertida, e vazio direto na raiz', () => {
    expect(pastaMaeDoRelativo('a.ts')).toBe('');
    expect(pastaMaeDoRelativo('src\\a.ts')).toBe('src');
    expect(pastaMaeDoRelativo('src\\app\\main.ts')).toBe('src\\app');
  });
});
