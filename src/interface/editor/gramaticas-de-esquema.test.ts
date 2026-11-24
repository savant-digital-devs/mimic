import { StringStream, type StreamParser } from '@codemirror/language';
import { describe, expect, it } from 'vitest';
import { graphqlEmFluxo, prismaEmFluxo } from './gramaticas-de-esquema';

function marcar<Estado>(analisador: StreamParser<Estado>, linhas: readonly string[]): [string, string][][] {
  const estado = analisador.startState?.(2) ?? ({} as Estado);
  return linhas.map((linha) => {
    const fluxo = new StringStream(linha, 2, 2);
    const achados: [string, string][] = [];
    while (!fluxo.eol()) {
      fluxo.start = fluxo.pos;
      const marca = analisador.token(fluxo, estado);
      if (marca !== null) achados.push([fluxo.current(), marca]);
    }
    return achados;
  });
}

describe('realce de GraphQL (D-265)', () => {
  it('palavras da linguagem, tipos, variáveis, diretivas, números e comentário', () => {
    const [linha] = marcar(graphqlEmFluxo, ['query Buscar($id: ID!) @cached { usuario(id: 1.5) } # fim']);
    expect(linha).toEqual(
      expect.arrayContaining([
        ['query', 'keyword'],
        ['$id', 'variableName'],
        ['ID', 'typeName'],
        ['@cached', 'meta'],
        ['1.5', 'number'],
        ['# fim', 'comment'],
      ]),
    );
  });

  it('texto entre aspas, e o bloco de três aspas atravessa linhas', () => {
    const linhas = marcar(graphqlEmFluxo, ['type A { campo(a: "oi"): Int }', '"""', 'descrição que ocupa', 'várias linhas """ type B']);
    expect(linhas[0]).toEqual(expect.arrayContaining([['"oi"', 'string']]));
    expect(linhas[1]).toEqual([['"""', 'string']]);
    expect(linhas[2]).toEqual([['descrição que ocupa', 'string']]);
    expect(linhas[3]?.[0]).toEqual(['várias linhas """', 'string']);
    expect(linhas[3]).toEqual(expect.arrayContaining([['type', 'keyword']]));
  });

  it('true, false e null são valores', () => {
    const [linha] = marcar(graphqlEmFluxo, ['{ a(b: true, c: null) }']);
    expect(linha).toEqual(expect.arrayContaining([['true', 'atom'], ['null', 'atom']]));
  });
});

describe('realce de Prisma (D-265)', () => {
  it('blocos, tipos, atributos, texto e comentário', () => {
    const linhas = marcar(prismaEmFluxo, ['model Usuario {', '  id    Int    @id @default(autoincrement()) // chave', '  nome  String? @map("name")', '}']);
    expect(linhas[0]).toEqual(expect.arrayContaining([['model', 'keyword'], ['Usuario', 'typeName']]));
    expect(linhas[1]).toEqual(
      expect.arrayContaining([
        ['Int', 'typeName'],
        ['@id', 'meta'],
        ['@default', 'meta'],
        ['// chave', 'comment'],
      ]),
    );
    expect(linhas[2]).toEqual(expect.arrayContaining([['String', 'typeName'], ['@map', 'meta'], ['"name"', 'string']]));
  });

  it('atributo de bloco com dois arrobas e os blocos datasource e generator', () => {
    const linhas = marcar(prismaEmFluxo, ['  @@unique([a, b])', 'datasource db {', 'generator client {']);
    expect(linhas[0]).toEqual(expect.arrayContaining([['@@unique', 'meta']]));
    expect(linhas[1]).toEqual(expect.arrayContaining([['datasource', 'keyword']]));
    expect(linhas[2]).toEqual(expect.arrayContaining([['generator', 'keyword']]));
  });
});
