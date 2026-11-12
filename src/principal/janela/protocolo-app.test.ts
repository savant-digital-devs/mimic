import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolverCaminhoDoBundle } from './caminho-bundle';

const raiz = resolve('C:/mimic/interface');

describe('resolverCaminhoDoBundle', () => {
  it('resolve o index.html e a raiz do pacote', () => {
    expect(resolverCaminhoDoBundle(raiz, 'app://bundle/index.html')).toBe(resolve(raiz, 'index.html'));
    expect(resolverCaminhoDoBundle(raiz, 'app://bundle/')).toBe(resolve(raiz, 'index.html'));
    expect(resolverCaminhoDoBundle(raiz, 'app://bundle/assets/main-1a2b.js')).toBe(resolve(raiz, 'assets', 'main-1a2b.js'));
  });

  it.each([
    ['barra codificada subindo pastas', 'app://bundle/..%2f..%2fsegredo'],
    ['contrabarra codificada subindo pastas', 'app://bundle/%5c..%5c..%5csegredo'],
    ['contrabarra literal', 'app://bundle/..\\..\\segredo'],
    ['caminho absoluto com unidade', 'app://bundle/C:/Windows/win.ini'],
    ['caminho absoluto com unidade codificada', 'app://bundle/C%3A%2FWindows%2Fwin.ini'],
    ['caminho UNC', 'app://bundle//servidor/compartilhado/segredo'],
    ['caminho UNC com contrabarras', 'app://bundle/%5c%5cservidor%5ccompartilhado%5csegredo'],
    ['codificação inválida', 'app://bundle/%E0%A4%A'],
    ['byte nulo', 'app://bundle/index.html%00.png'],
    ['host diferente de bundle', 'app://outro/index.html'],
    ['esquema diferente', 'http://bundle/index.html'],
  ])('devolve null para %s', (_descricao, url) => {
    expect(resolverCaminhoDoBundle(raiz, url)).toBeNull();
  });
});
