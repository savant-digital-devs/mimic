import { describe, expect, it } from 'vitest';
import { entreAspas, textoSeguro } from './comando-no-terminal';

// D-258: o texto que vai ao PowerShell fica sempre literal.

describe('entreAspas', () => {
  it('dobra a aspa simples e as tipográficas que o PowerShell também lê como aspa', () => {
    expect(entreAspas("it's")).toBe("'it''s'");
    expect(entreAspas('a’b')).toBe("'a’’b'");
    expect(entreAspas('‘x‚‛')).toBe("'‘‘x‚‚‛‛'");
    expect(entreAspas('$env:PATH `n')).toBe("'$env:PATH `n'");
  });
});

describe('textoSeguro', () => {
  it('recusa vazio, longo demais e controle (quebra de linha viraria outro comando)', () => {
    expect(textoSeguro('git')).toBe(true);
    expect(textoSeguro('')).toBe(false);
    expect(textoSeguro('a'.repeat(4_097))).toBe(false);
    expect(textoSeguro('a\rb')).toBe(false);
    expect(textoSeguro('a\nb')).toBe(false);
    expect(textoSeguro('a\u0000')).toBe(false);
  });
});
