import { describe, expect, it } from 'vitest';
import { DocumentosGraphQL } from './documentos';

const TIPOS = 'type Query { usuario(id: ID!): Usuario }\ntype Usuario { id: ID! nome: String }';

describe('esquema montado dos documentos GraphQL do projeto (D-265)', () => {
  it('sem definição de tipo em nenhum documento, não há esquema', () => {
    const documentos = new DocumentosGraphQL();
    documentos.trocarDoDisco([{ endereco: 'file:///c%3A/p/consulta.graphql', texto: '{ usuario(id: 1) { nome } }' }]);
    expect(documentos.esquema()).toBeNull();
  });

  it('reúne os tipos de documentos diferentes num esquema só', () => {
    const documentos = new DocumentosGraphQL();
    documentos.trocarDoDisco([
      { endereco: 'file:///c%3A/p/consulta.graphql', texto: 'type Query { usuario(id: ID!): Usuario }' },
      { endereco: 'file:///c%3A/p/usuario.graphql', texto: 'type Usuario { id: ID! nome: String }' },
    ]);
    const esquema = documentos.esquema();
    expect(Object.keys(esquema?.getQueryType()?.getFields() ?? {})).toEqual(['usuario']);
    expect(Object.keys((esquema?.getType('Usuario') as { getFields(): object }).getFields())).toEqual(['id', 'nome']);
  });

  it('aplica as extensões de tipo, venham de onde vierem', () => {
    const documentos = new DocumentosGraphQL();
    documentos.trocarDoDisco([
      { endereco: 'file:///c%3A/p/a.graphql', texto: 'extend type Query { versao: String }' },
      { endereco: 'file:///c%3A/p/b.graphql', texto: TIPOS },
    ]);
    expect(Object.keys(documentos.esquema()?.getQueryType()?.getFields() ?? {})).toEqual(['usuario', 'versao']);
  });

  it('o texto aberto na aba vence o do disco, mesmo com a letra do drive em caixa diferente', () => {
    const documentos = new DocumentosGraphQL();
    documentos.trocarDoDisco([{ endereco: 'file:///C:/p/schema.gql', texto: 'type Query { antigo: Int }' }]);
    documentos.abrirOuAlterar('file:///c%3A/p/schema.gql', 'type Query { novo: Int }');
    expect(Object.keys(documentos.esquema()?.getQueryType()?.getFields() ?? {})).toEqual(['novo']);
  });

  it('fechar a aba volta ao texto do disco', () => {
    const documentos = new DocumentosGraphQL();
    documentos.trocarDoDisco([{ endereco: 'file:///c%3A/p/schema.gql', texto: 'type Query { antigo: Int }' }]);
    documentos.abrirOuAlterar('file:///c%3A/p/schema.gql', 'type Query { novo: Int }');
    documentos.fechar('file:///c%3A/p/schema.gql');
    expect(Object.keys(documentos.esquema()?.getQueryType()?.getFields() ?? {})).toEqual(['antigo']);
  });

  it('documento com erro de sintaxe fica de fora e o resto do esquema se mantém', () => {
    const documentos = new DocumentosGraphQL();
    documentos.trocarDoDisco([
      { endereco: 'file:///c%3A/p/bom.graphql', texto: TIPOS },
      { endereco: 'file:///c%3A/p/quebrado.graphql', texto: 'type Outro {' },
    ]);
    expect(documentos.esquema()?.getType('Usuario')).toBeDefined();
    expect(documentos.esquema()?.getType('Outro')).toBeUndefined();
  });

  it('tipo que usa um nome que ninguém define não monta o esquema', () => {
    const documentos = new DocumentosGraphQL();
    documentos.trocarDoDisco([{ endereco: 'file:///c%3A/p/a.graphql', texto: 'type Query { dono: Fantasma }' }]);
    expect(documentos.esquema()).toBeNull();
  });

  it('os fragmentos vêm dos outros documentos, nunca do próprio', () => {
    const documentos = new DocumentosGraphQL();
    documentos.trocarDoDisco([
      { endereco: 'file:///c%3A/p/a.graphql', texto: 'fragment Dados on Usuario { id }' },
      { endereco: 'file:///c%3A/p/b.graphql', texto: 'fragment Nome on Usuario { nome }' },
    ]);
    expect(documentos.fragmentosDeOutros('file:///C:/p/a.graphql').map((fragmento) => fragmento.name.value)).toEqual(['Nome']);
  });
});
