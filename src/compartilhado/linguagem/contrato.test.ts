import { describe, expect, it } from 'vitest';
import { NOMES_DOS_ESTADOS_DO_SERVIDOR } from '../textos';
import { ESTADOS_DO_SERVIDOR, estadoParaPedidos, linguagemDoProtocolo, piorEstado } from './contrato';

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

describe('linguagem do protocolo pelo nome do arquivo (R-15.3, D-265)', () => {
  it('Dockerfile vale pelo nome, sem extensão, com sufixo de ambiente ou com a extensão', () => {
    for (const nome of ['Dockerfile', 'dockerfile', 'Dockerfile.dev', 'Dockerfile.prod', 'api.Dockerfile', 'api.dockerfile', 'Containerfile']) {
      expect(linguagemDoProtocolo(nome), nome).toBe('dockerfile');
    }
  });

  it('só o nome inteiro conta: nome que apenas começa ou termina parecido com Dockerfile não é Dockerfile', () => {
    for (const nome of ['Dockerfiles', 'MeuDockerfile', 'Dockerfile.md.bak', 'docker-compose.yml', '.dockerignore']) {
      expect(linguagemDoProtocolo(nome), nome).not.toBe('dockerfile');
    }
    expect(linguagemDoProtocolo('docker-compose.yml')).toBe('yaml');
    expect(linguagemDoProtocolo('.dockerignore')).toBeNull();
  });

  it('Prisma, GraphQL, Markdown e shell valem pela extensão', () => {
    expect(linguagemDoProtocolo('schema.prisma')).toBe('prisma');
    expect(linguagemDoProtocolo('consultas.graphql')).toBe('graphql');
    expect(linguagemDoProtocolo('schema.gql')).toBe('graphql');
    expect(linguagemDoProtocolo('schema.graphqls')).toBe('graphql');
    expect(linguagemDoProtocolo('LEIAME.md')).toBe('markdown');
    expect(linguagemDoProtocolo('notas.markdown')).toBe('markdown');
    expect(linguagemDoProtocolo('instalar.sh')).toBe('shellscript');
    expect(linguagemDoProtocolo('entrada.bash')).toBe('shellscript');
  });

  it('o que já tinha servidor continua igual', () => {
    expect(linguagemDoProtocolo('app.tsx')).toBe('typescriptreact');
    expect(linguagemDoProtocolo('config.yml')).toBe('yaml');
    expect(linguagemDoProtocolo('semextensao')).toBeNull();
  });
});
