import { describe, expect, it } from 'vitest';
import { quadroPrincipalDaInterface } from './remetente';

const evento = (senderFrame: { url: string; parent: unknown } | null) => ({ sender: { send: () => undefined, postMessage: () => undefined }, senderFrame });

describe('quadroPrincipalDaInterface', () => {
  it('aceita o quadro de topo servido por app://bundle/', () => {
    expect(quadroPrincipalDaInterface(evento({ url: 'app://bundle/index.html', parent: null }))).toBe(true);
  });

  it.each([
    ['subquadro da própria interface', { url: 'app://bundle/index.html', parent: {} }],
    ['página de outra origem', { url: 'https://exemplo.com/', parent: null }],
    ['file://', { url: 'file:///C:/x/index.html', parent: null }],
    ['esquema parecido', { url: 'app://outro/index.html', parent: null }],
    ['about:blank', { url: 'about:blank', parent: null }],
    ['sem quadro (já destruído)', null],
  ])('recusa %s', (_nome, quadro) => {
    expect(quadroPrincipalDaInterface(evento(quadro))).toBe(false);
  });
});
