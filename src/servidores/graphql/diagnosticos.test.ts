import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';
import { diagnosticosDoDocumento } from './diagnosticos';

const ESQUEMA = buildSchema('type Query { usuario(id: ID!): Usuario }\ntype Usuario { id: ID! nome: String }');

describe('problemas de um documento GraphQL (D-265)', () => {
  it('erro de sintaxe vale com ou sem esquema, na linha certa', () => {
    const texto = 'query {\n  usuario(id: 1 {\n    nome\n  }\n}';
    for (const esquema of [null, ESQUEMA]) {
      const problemas = diagnosticosDoDocumento(texto, esquema, []);
      expect(problemas).toHaveLength(1);
      expect(problemas[0]?.message).toMatch(/Syntax Error/);
      expect(problemas[0]?.range.start.line).toBe(1);
    }
  });

  it('consulta válida pelo esquema não tem problema', () => {
    expect(diagnosticosDoDocumento('{ usuario(id: 1) { nome } }', ESQUEMA, [])).toEqual([]);
  });

  it('campo que o esquema não tem é problema, apontado no campo', () => {
    const problemas = diagnosticosDoDocumento('{ usuario(id: 1) { apelido } }', ESQUEMA, []);
    expect(problemas.map((problema) => problema.message)).toEqual(['Cannot query field "apelido" on type "Usuario".']);
    expect(problemas[0]?.range.start.character).toBe(19);
  });

  it('sem esquema, a consulta só é conferida na sintaxe', () => {
    expect(diagnosticosDoDocumento('{ usuario(id: 1) { apelido } }', null, [])).toEqual([]);
  });

  it('documento só de definições de tipo não é conferido como consulta', () => {
    expect(diagnosticosDoDocumento('type Usuario { id: ID! }', ESQUEMA, [])).toEqual([]);
  });
});
