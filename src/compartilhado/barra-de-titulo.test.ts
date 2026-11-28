import { describe, expect, it } from 'vitest';
import { ALTURA_DA_BARRA_DE_TITULO, corDaBarraDeTitulo } from './barra-de-titulo';
import { PARES } from './estilo/pares-de-contraste';
import { TEMAS_DO_PROJETO } from './projetos/interface-do-projeto';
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
      const { fundo, simbolo } = corDaBarraDeTitulo(cor, 'padrao');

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
    expect(corDaBarraDeTitulo(null, 'padrao').fundo).toBe('#141417');
  });

  it('cada cor da paleta dá um fundo próprio, diferente do neutro', () => {
    const fundos = CASOS.map((c) => corDaBarraDeTitulo(c.cor, 'padrao').fundo);
    expect(new Set(fundos).size).toBe(CASOS.length);
  });

  it('a altura da sobreposição dos controles é a da barra de título (--altura-titulo)', () => {
    expect(`${ALTURA_DA_BARRA_DE_TITULO}px`).toBe(ESPACOS['--altura-titulo']);
  });
});

// Plano 18a, tarefa 15 (F-17, R-17.16, CA-17.30): a janela usa o tema do workspace ativo; a barra de título calcula o fundo e o
// símbolo dos controles sobre as superfícies do tema, e o contraste vale para as 8 cores em cada um dos 4 temas.
describe('CA-17.30: contraste das 8 cores nos 4 temas e fundo da barra por tema', () => {
  const CORES_E_NEUTRO = CASOS;

  it('cada par de PARES atinge o mínimo para as 8 cores e o neutro em cada um dos 4 temas', () => {
    // Todo par, também o "fixo", é conferido com cada cor: no Free o próprio painel leva a cor do workspace.
    const falhas = TEMAS_DO_PROJETO.flatMap((tema) =>
      PARES.flatMap((par) =>
        CORES_E_NEUTRO.flatMap(({ nome, pc }) => {
          const valor = contraste(resolverCor(par.frente, pc, tema), resolverCor(par.fundo, pc, tema));
          return valor >= par.minimo ? [] : [`${tema} · ${par.nome} (${nome}): ${valor.toFixed(2)} < ${par.minimo}`];
        }),
      ),
    );
    expect(falhas).toEqual([]);
  });

  it('o fundo da barra é --pc a 4 % sobre o --painel do tema, e o símbolo dos controles é o --esmaecido do tema com 4,5:1', () => {
    for (const tema of TEMAS_DO_PROJETO) {
      for (const { nome, cor, pc } of CORES_E_NEUTRO) {
        const { fundo, simbolo } = corDaBarraDeTitulo(cor, tema);
        expect(fundo, `${tema} ${nome}`).toMatch(HEX);
        expect(fundo, `${tema} ${nome}`).toBe(misturar(pc, resolverCor('--painel', pc, tema), 0.04));
        expect(simbolo, `${tema} ${nome}`).toBe(resolverCor('--esmaecido', pc, tema));
        expect(contraste(simbolo, fundo), `${tema} ${nome}`).toBeGreaterThanOrEqual(4.5);
        expect(contraste(resolverCor('--texto', pc, tema), fundo), `${tema} ${nome}`).toBeGreaterThanOrEqual(4.5);
        expect(contraste(resolverCor('--foco', pc, tema), fundo), `${tema} ${nome}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('a mesma cor dá um fundo próprio em cada tema; o padrão é o de antes dos temas', () => {
    for (const { nome, cor } of CORES_E_NEUTRO) {
      const fundos = TEMAS_DO_PROJETO.map((tema) => corDaBarraDeTitulo(cor, tema).fundo);
      expect(new Set(fundos).size, nome).toBe(TEMAS_DO_PROJETO.length);
      expect(corDaBarraDeTitulo(cor, 'padrao').fundo, nome).toBe(resolverCor('--titulo-fundo', cor === null ? NEUTRO : PALETA[cor].hex));
    }
    // Free: o painel do tema já leva 3 % de --pc (temas.css), e a barra mistura mais 4 % por cima.
    expect(corDaBarraDeTitulo('c1', 'free').fundo).toBe(misturar(PALETA.c1.hex, misturar(PALETA.c1.hex, '#0f0c19', 0.03), 0.04));
    expect(corDaBarraDeTitulo('c1', 'trabalho').fundo).toBe(misturar(PALETA.c1.hex, '#0e1117', 0.04));
  });
});
