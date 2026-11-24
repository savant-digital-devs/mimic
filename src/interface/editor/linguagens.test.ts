import { describe, expect, it } from 'vitest';
import { linguagemDoArquivo, nomeDaLinguagem } from './linguagens';

describe('linguagem do editor pelo nome do arquivo (R-03.2, D-265)', () => {
  it('Dockerfile vale pelo nome inteiro, com sufixo de ambiente ou com a extensão', () => {
    for (const nome of ['Dockerfile', 'Dockerfile.dev', 'api.Dockerfile', 'api.dockerfile', 'Containerfile']) {
      expect(linguagemDoArquivo(nome), nome).toBe('dockerfile');
    }
    expect(nomeDaLinguagem('dockerfile')).toBe('Dockerfile');
  });

  it('Prisma e GraphQL valem pela extensão', () => {
    expect(linguagemDoArquivo('schema.prisma')).toBe('prisma');
    expect(linguagemDoArquivo('consulta.graphql')).toBe('graphql');
    expect(linguagemDoArquivo('schema.gql')).toBe('graphql');
    expect(linguagemDoArquivo('schema.graphqls')).toBe('graphql');
    expect(nomeDaLinguagem('prisma')).toBe('Prisma');
    expect(nomeDaLinguagem('graphql')).toBe('GraphQL');
  });

  it('o que já tinha linguagem continua igual e o resto é texto simples', () => {
    expect(linguagemDoArquivo('app.tsx')).toBe('tsx');
    expect(linguagemDoArquivo('LEIAME.md')).toBe('markdown');
    expect(linguagemDoArquivo('instalar.sh')).toBe('shell');
    expect(linguagemDoArquivo('Dockerfiles')).toBe('texto');
    expect(linguagemDoArquivo('.dockerignore')).toBe('texto');
  });
});
