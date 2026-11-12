import { describe, expect, it } from 'vitest';
import { iniciais } from './regras';

describe('CA-07.5: iniciais do projeto', () => {
  it('CA-07.5: ignora pontuação e símbolos no começo do nome', () => {
    expect(iniciais('.github')).toBe('GI');
    expect(iniciais('_old')).toBe('OL');
    expect(iniciais('x')).toBe('X');
    expect(iniciais('my app')).toBe('MY');
  });

  it('CA-07.5: usa maiúsculas e trata a forma decomposta como a composta', () => {
    expect(iniciais('Loja')).toBe('LO');
    expect(iniciais('ação')).toBe('AÇ');
    expect(iniciais('ação')).toBe('AÇ');
  });

  it('CA-07.5: sem alfanumérico, usa os dois primeiros grafemas visíveis; emoji composto é um grafema', () => {
    expect(iniciais('🚀🔥')).toBe('🚀🔥');
    expect(iniciais('👨‍👩‍👧x')).toBe('X');
    expect(iniciais('👨‍👩‍👧')).toBe('👨‍👩‍👧');
  });

  it('CA-07.5: ß vira SS (aceito) e nome sem grafema visível dá texto vazio', () => {
    expect(iniciais('ßa')).toBe('SSA');
    expect(iniciais('   ')).toBe('');
  });
});
