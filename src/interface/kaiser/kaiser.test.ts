import { describe, expect, it } from 'vitest';
import { ehPasta, perguntaCompleta, sugestoesDoKaiser } from './kaiser';

describe('perguntaCompleta', () => {
  it('cita o arquivo com @ e barra normal, e as linhas da seleção', () => {
    expect(perguntaCompleta('Explique', { projetoId: 'p', relativo: 'src\\app.ts' })).toBe('Sobre @src/app.ts: Explique');
    expect(perguntaCompleta('Explique', { projetoId: 'p', relativo: 'a.ts', selecao: { inicio: 3, fim: 9 } })).toBe('Sobre @a.ts (linhas 3 a 9): Explique');
    expect(perguntaCompleta('Resuma', { projetoId: 'p' })).toBe('Resuma');
  });
});

describe('sugestoesDoKaiser', () => {
  it('muda com o alvo', () => {
    expect(sugestoesDoKaiser({ relativo: 'a.ts' }, false)[0]).toBe('Explique este arquivo');
    expect(sugestoesDoKaiser({ relativo: 'src' }, true)[0]).toBe('Explique esta pasta');
    expect(sugestoesDoKaiser({ relativo: 'a.ts', selecao: { inicio: 1, fim: 2 } }, false)[0]).toBe('Explique este trecho');
    expect(sugestoesDoKaiser({}, false)[0]).toBe('Resuma este projeto');
  });
});

describe('ehPasta', () => {
  it('pasta não tem extensão no último nome', () => {
    expect(ehPasta('src\\modulos')).toBe(true);
    expect(ehPasta('src\\app.ts')).toBe(false);
    expect(ehPasta(undefined)).toBe(false);
  });
});
