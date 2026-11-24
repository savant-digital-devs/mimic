// O realce de GraphQL e de Prisma (R-03.2, D-265): nenhuma das duas tem gramática nos pacotes que o Mimic já usa, então cada
// uma é um analisador de fluxo pequeno, só com o que o realce de cinco cores distingue (palavra, texto, comentário, número e
// tipo). Os nomes das marcas são os que `StreamLanguage` conhece.
import type { StreamParser } from '@codemirror/language';

const PALAVRAS_DO_GRAPHQL = new Set([
  'query',
  'mutation',
  'subscription',
  'fragment',
  'on',
  'type',
  'interface',
  'union',
  'enum',
  'input',
  'scalar',
  'schema',
  'extend',
  'directive',
  'implements',
  'repeatable',
]);
const VALORES = new Set(['true', 'false', 'null']);

interface EstadoDoGraphql {
  emBloco: boolean;
}

export const graphqlEmFluxo: StreamParser<EstadoDoGraphql> = {
  name: 'graphql',
  startState: () => ({ emBloco: false }),
  token(fluxo, estado) {
    if (estado.emBloco) {
      while (!fluxo.eol()) {
        if (fluxo.match('"""')) {
          estado.emBloco = false;
          break;
        }
        fluxo.next();
      }
      return 'string';
    }
    if (fluxo.eatSpace()) return null;
    if (fluxo.eat('#')) {
      fluxo.skipToEnd();
      return 'comment';
    }
    if (fluxo.match('"""')) {
      estado.emBloco = true;
      return graphqlEmFluxo.token(fluxo, estado);
    }
    if (fluxo.eat('"')) {
      while (!fluxo.eol()) {
        const caractere = fluxo.next();
        if (caractere === '\\') fluxo.next();
        else if (caractere === '"') break;
      }
      return 'string';
    }
    if (fluxo.match(/^-?\d+(\.\d+)?([eE][+-]?\d+)?/)) return 'number';
    if (fluxo.match(/^\$[_A-Za-z]\w*/)) return 'variableName';
    if (fluxo.match(/^@[_A-Za-z]\w*/)) return 'meta';
    if (fluxo.match(/^[_A-Za-z]\w*/)) {
      const palavra = fluxo.current();
      if (PALAVRAS_DO_GRAPHQL.has(palavra)) return 'keyword';
      if (VALORES.has(palavra)) return 'atom';
      return /^[A-Z]/.test(palavra) ? 'typeName' : null;
    }
    fluxo.next();
    return null;
  },
};

const PALAVRAS_DO_PRISMA = new Set(['model', 'enum', 'type', 'view', 'datasource', 'generator']);

export const prismaEmFluxo: StreamParser<null> = {
  name: 'prisma',
  startState: () => null,
  token(fluxo) {
    if (fluxo.eatSpace()) return null;
    if (fluxo.match('//')) {
      fluxo.skipToEnd();
      return 'comment';
    }
    if (fluxo.eat('"')) {
      while (!fluxo.eol()) {
        const caractere = fluxo.next();
        if (caractere === '\\') fluxo.next();
        else if (caractere === '"') break;
      }
      return 'string';
    }
    if (fluxo.match(/^-?\d+(\.\d+)?/)) return 'number';
    if (fluxo.match(/^@@?[_A-Za-z][\w.]*/)) return 'meta';
    if (fluxo.match(/^[_A-Za-z]\w*/)) {
      const palavra = fluxo.current();
      if (PALAVRAS_DO_PRISMA.has(palavra)) return 'keyword';
      if (VALORES.has(palavra)) return 'atom';
      return /^[A-Z]/.test(palavra) ? 'typeName' : null;
    }
    fluxo.next();
    return null;
  },
};
