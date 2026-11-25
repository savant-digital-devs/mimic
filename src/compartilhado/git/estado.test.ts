import { describe, expect, it } from 'vitest';
import { ehRepositorio } from './estado';

describe('ehRepositorio (D-284)', () => {
  it('só os estados de um repositório lido valem para a busca automática', () => {
    expect(ehRepositorio({ tipo: 'branch', nome: 'main', aEnviar: 0, aPuxar: 0 })).toBe(true);
    expect(ehRepositorio({ tipo: 'so-local', nome: 'main' })).toBe(true);
    expect(ehRepositorio({ tipo: 'head-destacado', hash: 'abcdef1' })).toBe(true);
    expect(ehRepositorio(null)).toBe(false);
    expect(ehRepositorio({ tipo: 'sem-git' })).toBe(false);
    expect(ehRepositorio({ tipo: 'git-nao-encontrado' })).toBe(false);
    expect(ehRepositorio({ tipo: 'indisponivel', motivo: 'corrompido' })).toBe(false);
  });
});
