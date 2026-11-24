import { describe, expect, it } from 'vitest';
import { ALTURA_DA_BARRA_DE_TITULO, corDaBarraDeTitulo } from './barra-de-titulo';
import { PARES } from './estilo/pares-de-contraste';
import { CHAVES_DA_PALETA, ESPACOS, NEUTRO, PALETA, TOKENS, contraste, misturar, resolverCor } from './estilo/tokens';

// Plano 03, tarefa 10, passo 1: a cor da barra de título (interface e controles do sistema) sai de uma fonte só.

const CASOS = [...CHAVES_DA_PALETA.map((chave) => ({ nome: PALETA[chave].nome, cor: chave, pc: PALETA[chave].hex })), { nome: 'neutro', cor: null, pc: NEUTRO }];
const HEX = /^#[0-9a-f]{6}$/;

/** Mínimo exigido pela tabela de pares para o par (frente, fundo) tingido sobre a barra de título. */
const minimoDe = (frente: string, fundo = '--titulo-fundo'): number => {
  const par = PARES.find((p) => p.frente === frente && p.fundo === fundo && p.porCorDeProjeto);
  if (!par) throw new Error(`Sem par ${frente} sobre ${fundo} em PARES.`);
  return par.minimo;
};

describe('corDaBarraDeTitulo', () => {
  for (const { nome, cor, pc } of CASOS) {
    describe(nome, () => {
      const { fundo, simbolo } = corDaBarraDeTitulo(cor);

      it('fundo é --pc a 4 % sobre --painel, em #rrggbb, igual ao derivado --titulo-fundo', () => {
        expect(fundo).toMatch(HEX);
        expect(fundo).toBe(misturar(pc, TOKENS['--painel']!, 0.04));
        expect(fundo).toBe(resolverCor('--titulo-fundo', pc));
      });

      it('símbolo dos controles com 4,5:1 sobre o fundo', () => {
        expect(simbolo).toMatch(HEX);
        expect(contraste(simbolo, fundo)).toBeGreaterThanOrEqual(4.5);
        // Nunca abaixo do mínimo da tabela de pares para o ícone dos controles de janela.
        expect(contraste(simbolo, fundo)).toBeGreaterThanOrEqual(minimoDe('--esmaecido'));
      });

      it('texto, nome do projeto e anel de foco sobre o fundo ficam no mínimo de PARES', () => {
        expect(contraste(TOKENS['--texto']!, fundo)).toBeGreaterThanOrEqual(minimoDe('--texto'));
        expect(contraste(TOKENS['--esmaecido']!, fundo)).toBeGreaterThanOrEqual(minimoDe('--esmaecido'));
        expect(contraste(TOKENS['--foco']!, fundo)).toBeGreaterThanOrEqual(minimoDe('--foco'));
        expect(contraste(TOKENS['--borda-controle']!, fundo)).toBeGreaterThanOrEqual(minimoDe('--borda-controle'));
      });
    });
  }

  it('sem projeto é o neutro de tokens.md (#141417)', () => {
    expect(corDaBarraDeTitulo(null).fundo).toBe('#141417');
  });

  it('cada cor da paleta dá um fundo próprio, diferente do neutro', () => {
    const fundos = CASOS.map((c) => corDaBarraDeTitulo(c.cor).fundo);
    expect(new Set(fundos).size).toBe(CASOS.length);
  });

  it('a altura da sobreposição dos controles é a da barra de título (--altura-titulo)', () => {
    expect(`${ALTURA_DA_BARRA_DE_TITULO}px`).toBe(ESPACOS['--altura-titulo']);
  });
});
