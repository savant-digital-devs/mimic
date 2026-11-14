import { describe, expect, it } from 'vitest';
import { caminhoEscondido, escondidoNaArvore, nomeDoTemporario, PADRAO_DO_TEMPORARIO } from './escondidos';

describe('CA-02.1: nomes escondidos da árvore', () => {
  it('.git e .GIT escondem, .github .gitignore e git não, o temporário .~mimic-<16 hex>.tmp esconde e .~mimic-123.tmp e x.tmp não, e caminhoEscondido pega .git em qualquer componente', () => {
    expect(escondidoNaArvore('.git')).toBe(true);
    expect(escondidoNaArvore('.GIT')).toBe(true);
    expect(escondidoNaArvore('.Git')).toBe(true);
    for (const visivel of ['.github', '.gitignore', 'git', '.git.bak', 'a.git']) expect(escondidoNaArvore(visivel), visivel).toBe(false);

    expect(escondidoNaArvore('.~mimic-0123456789abcdef.tmp')).toBe(true);
    expect(escondidoNaArvore('.~MIMIC-0123456789ABCDEF.TMP')).toBe(true);
    for (const visivel of ['.~mimic-123.tmp', 'x.tmp', '.~mimic-0123456789abcdeg.tmp', '.~mimic-0123456789abcdef0.tmp', 'a.~mimic-0123456789abcdef.tmp']) {
      expect(escondidoNaArvore(visivel), visivel).toBe(false);
    }

    expect(caminhoEscondido('a\\.git\\HEAD')).toBe(true);
    expect(caminhoEscondido('.git')).toBe(true);
    expect(caminhoEscondido('.git\\index')).toBe(true);
    expect(caminhoEscondido('a/b/.GIT/x')).toBe(true);
    expect(caminhoEscondido('src\\.~mimic-0123456789abcdef.tmp')).toBe(true);
    expect(caminhoEscondido('src\\.github\\workflows\\ci.yml')).toBe(false);
    expect(caminhoEscondido('src\\a.ts')).toBe(false);
    expect(caminhoEscondido('')).toBe(false);
  });

  it('nomeDoTemporario monta o nome reservado e recusa o que não for 16 dígitos hexadecimais', () => {
    const nome = nomeDoTemporario('0123456789abcdef');
    expect(nome).toBe('.~mimic-0123456789abcdef.tmp');
    expect(PADRAO_DO_TEMPORARIO.test(nome)).toBe(true);
    expect(escondidoNaArvore(nome)).toBe(true);
    for (const ruim of ['123', '0123456789abcdeg', '0123456789abcdef0', '', '../../x']) expect(() => nomeDoTemporario(ruim), ruim).toThrow(RangeError);
  });
});
