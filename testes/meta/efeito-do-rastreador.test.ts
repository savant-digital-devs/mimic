import { describe, expect, it } from 'vitest';
import { contaComoEfeito, type MudancaResumida } from '../apoio/efeito';

// Decisão do rastreador, sem janela: que mudança do DOM depois de acionar um controle vale como efeito (o contrário é
// `sem-efeito`). Na fatia 02 o retorno de várias ações é um aviso em role=status ou role=alert: precisa contar.

const mudanca = (parcial: Partial<MudancaResumida>): MudancaResumida => ({
  tipo: 'childList',
  noTerminal: false,
  emRegiaoViva: false,
  naLinhaDeBase: false,
  acrescentouTexto: false,
  ...parcial,
});

describe('efeito do rastreador', () => {
  it('fora de região viva, qualquer mudança nova conta: filhos, atributo e texto', () => {
    expect(contaComoEfeito(mudanca({ tipo: 'childList' }))).toBe(true);
    expect(contaComoEfeito(mudanca({ tipo: 'attributes' }))).toBe(true);
    expect(contaComoEfeito(mudanca({ tipo: 'characterData' }))).toBe(true);
  });

  it('o terminal nunca conta, nem fora da linha de base', () => {
    for (const tipo of ['childList', 'attributes', 'characterData'] as const) {
      expect(contaComoEfeito(mudanca({ tipo, noTerminal: true, acrescentouTexto: true }))).toBe(false);
    }
  });

  it('o que já mudava sozinho na linha de base não conta, dentro ou fora de região viva', () => {
    expect(contaComoEfeito(mudanca({ naLinhaDeBase: true }))).toBe(false);
    expect(contaComoEfeito(mudanca({ naLinhaDeBase: true, emRegiaoViva: true, acrescentouTexto: true }))).toBe(false);
    expect(contaComoEfeito(mudanca({ naLinhaDeBase: true, emRegiaoViva: true, tipo: 'characterData' }))).toBe(false);
  });

  it('em região viva, aviso novo conta: nó com texto acrescentado e texto alterado fora da linha de base', () => {
    expect(contaComoEfeito(mudanca({ emRegiaoViva: true, acrescentouTexto: true }))).toBe(true);
    expect(contaComoEfeito(mudanca({ emRegiaoViva: true, tipo: 'characterData' }))).toBe(true);
  });

  it('em região viva, remoção, nó sem texto e atributo não contam', () => {
    expect(contaComoEfeito(mudanca({ emRegiaoViva: true, acrescentouTexto: false }))).toBe(false);
    expect(contaComoEfeito(mudanca({ emRegiaoViva: true, tipo: 'attributes' }))).toBe(false);
  });
});
