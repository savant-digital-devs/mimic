import { describe, expect, it } from 'vitest';
import { NOMES_DOS_ESTADOS_DO_SERVIDOR } from '../textos';
import { ESTADOS_DO_SERVIDOR, estadoParaPedidos, piorEstado } from './contrato';

describe('estado dos servidores do arquivo (R-15.6, D-256, D-257)', () => {
  it('"carregando" tem nome na barra e fica entre "parado" e "iniciando"', () => {
    expect(ESTADOS_DO_SERVIDOR).toContain('carregando');
    expect(NOMES_DOS_ESTADOS_DO_SERVIDOR.carregando).toBe('carregando o projeto');
    expect(piorEstado(['pronto', 'carregando'])).toBe('carregando');
    // O ESLint ainda parado ao lado não esconde o carregamento do TypeScript.
    expect(piorEstado(['parado', 'carregando'])).toBe('carregando');
    expect(piorEstado(['carregando', 'iniciando'])).toBe('iniciando');
    expect(piorEstado([])).toBeNull();
  });

  it('para os pedidos, servidor fora de cena não segura os que estão de pé', () => {
    // TypeScript pronto, ESLint em modo restrito ou com erro: as ações do TypeScript valem.
    expect(estadoParaPedidos(['pronto', 'indisponivel'])).toBe('pronto');
    expect(estadoParaPedidos(['pronto', 'erro'])).toBe('pronto');
    expect(estadoParaPedidos(['carregando', 'parado-por-memoria'])).toBe('carregando');
    // Entre os de pé, vale o pior: um servidor ainda iniciando segura.
    expect(estadoParaPedidos(['pronto', 'iniciando', 'indisponivel'])).toBe('iniciando');
    // Nenhum de pé: o pior de todos (a ação avisa que a inteligência não está pronta).
    expect(estadoParaPedidos(['erro', 'indisponivel'])).toBe('erro');
    expect(estadoParaPedidos([])).toBeNull();
  });
});
