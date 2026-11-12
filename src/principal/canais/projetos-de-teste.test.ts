import { describe, expect, it } from 'vitest';
import { lerProjetosDeTeste, NOME_DA_VARIAVEL_DE_PROJETOS } from './projetos-de-teste';

const com = (valor: unknown) => ({ [NOME_DA_VARIAVEL_DE_PROJETOS]: typeof valor === 'string' ? valor : JSON.stringify(valor) });

describe('lerProjetosDeTeste', () => {
  it('sem a variável, não há projeto nenhum', () => {
    expect(lerProjetosDeTeste({}).size).toBe(0);
  });

  it('lê projetoId -> pastaId -> raiz absoluta', () => {
    const projetos = lerProjetosDeTeste(com({ p1: { pasta1: 'C:\\Projetos\\um', pasta2: 'D:\\dois' }, p2: { a: '\\\\servidor\\compartilhado\\tres' } }));
    expect(projetos.get('p1')?.get('pasta1')).toBe('C:\\Projetos\\um');
    expect(projetos.get('p1')?.get('pasta2')).toBe('D:\\dois');
    expect(projetos.get('p2')?.get('a')).toBe('\\\\servidor\\compartilhado\\tres');
    expect(projetos.get('p3')).toBeUndefined();
  });

  it.each([
    ['JSON inválido', '{nao e json'],
    ['não é objeto', '[]'],
    ['pasta com raiz relativa', { p1: { a: 'relativa\\x' } }],
    ['pasta com raiz vazia', { p1: { a: '' } }],
    ['pasta que não é texto', { p1: { a: 3 } }],
    ['projeto que não é objeto', { p1: 'C:\\x' }],
  ])('recusa %s com erro (o teste não pode rodar com um registro quebrado)', (_nome, valor) => {
    expect(() => lerProjetosDeTeste(com(valor))).toThrow(NOME_DA_VARIAVEL_DE_PROJETOS);
  });
});
