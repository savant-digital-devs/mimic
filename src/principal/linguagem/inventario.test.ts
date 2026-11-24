import { describe, expect, it } from 'vitest';
import { linguagemDoProtocolo } from '../../compartilhado/linguagem/contrato';
import type { ArquivosDaLinguagem } from '../arquivos/servidores-de-linguagem';
import { SERVIDORES, type ContextoDoComando, type DefinicaoDeServidor } from './inventario';

const ARQUIVOS: ArquivosDaLinguagem = {
  pasta: 'C:\\mimic\\linguagem',
  node: 'C:\\mimic\\linguagem\\node.exe',
  servidores: {
    dockerfile: 'C:\\mimic\\linguagem\\dockerfile.cjs',
    prisma: 'C:\\mimic\\linguagem\\prisma.cjs',
    graphql: 'C:\\mimic\\linguagem\\graphql.cjs',
    bash: 'C:\\mimic\\linguagem\\bash.cjs',
  },
  terceiros: {},
};

const contexto = (raizDoProjeto: string | null): ContextoDoComando => ({ arquivos: ARQUIVOS, raizDoProjeto, typescriptDoProjeto: null, confiavel: false, programas: null });

const definicao = (id: string): DefinicaoDeServidor => {
  const achada = SERVIDORES.find((servidor) => servidor.id === id);
  if (achada === undefined) throw new Error(`servidor ${id} fora do inventário`);
  return achada;
};

const NOVOS = ['dockerfile', 'prisma', 'graphql', 'bash'];

describe('servidores de linguagem do inventário (R-15.3, D-265)', () => {
  it('Dockerfile, Prisma, GraphQL e shell estão no inventário, sem repetir id', () => {
    const ids = SERVIDORES.map((servidor) => servidor.id);
    for (const id of NOVOS) expect(ids).toContain(id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('cada linguagem dos servidores novos tem um arquivo que o editor manda a ele', () => {
    const arquivosDeExemplo = ['Dockerfile', 'schema.prisma', 'schema.graphql', 'instalar.sh'];
    const atendidas = new Set(arquivosDeExemplo.map((nome) => linguagemDoProtocolo(nome)));
    for (const id of NOVOS) {
      for (const linguagem of definicao(id).linguagens) expect(atendidas, `${id}: ${linguagem}`).toContain(linguagem);
    }
  });

  it('nenhum servidor novo exige confiança: todos rodam em pasta restrita, sem executar código da pasta', () => {
    for (const id of NOVOS) {
      expect(definicao(id).exigeConfianca, id).toBe(false);
      expect(definicao(id).mudaComConfianca, id).toBeUndefined();
    }
  });

  it('só Dockerfile é compartilhado entre projetos; os outros leem a pasta do projeto e são um por projeto', () => {
    expect(definicao('dockerfile').escopo).toBe('compartilhado');
    for (const id of ['prisma', 'graphql', 'bash']) expect(definicao(id).escopo, id).toBe('projeto');
  });

  it('o comando é o node embutido sob o modelo de permissões, com o arquivo do servidor e o protocolo por entrada padrão', () => {
    for (const id of NOVOS) {
      const { executavel, args } = definicao(id).comando(contexto('C:\\projetos\\app'));
      expect(executavel, id).toBe(ARQUIVOS.node);
      expect(args, id).toContain('--permission');
      expect(args, id).toContain(ARQUIVOS.servidores[id]);
      expect(args.at(-1), id).toBe('--stdio');
      expect(args, id).toContain('--allow-fs-read=C:\\mimic\\linguagem\\*');
    }
  });

  it('nenhum servidor novo recebe permissão de escrita, de processo filho nem de abrir a rede', () => {
    for (const id of NOVOS) {
      const { args } = definicao(id).comando(contexto('C:\\projetos\\app'));
      for (const argumento of args) expect(argumento, id).not.toMatch(/^--allow-(fs-write|child-process|net|addons|wasi|inspector)/);
    }
  });

  it('Dockerfile lê só `linguagem/`, nunca a pasta do projeto', () => {
    const { args } = definicao('dockerfile').comando(contexto(null));
    expect(args.filter((argumento) => argumento.startsWith('--allow-fs-read='))).toEqual(['--allow-fs-read=C:\\mimic\\linguagem\\*']);
  });

  it('o que lê a pasta do projeto a libera nas duas grafias da letra da unidade, porque o endereço do protocolo traz a minúscula', () => {
    for (const id of ['prisma', 'graphql', 'bash']) {
      const leituras = definicao(id)
        .comando(contexto('C:\\projetos\\app'))
        .args.filter((argumento) => argumento.startsWith('--allow-fs-read='));
      expect(leituras, id).toEqual(
        expect.arrayContaining([
          '--allow-fs-read=C:\\projetos\\app',
          '--allow-fs-read=C:\\projetos\\app\\*',
          '--allow-fs-read=c:\\projetos\\app',
          '--allow-fs-read=c:\\projetos\\app\\*',
        ]),
      );
    }
  });

  it('um projeto já com a letra minúscula não repete a liberação', () => {
    const { args } = definicao('graphql').comando(contexto('c:\\projetos\\app'));
    expect(args.filter((argumento) => argumento === '--allow-fs-read=c:\\projetos\\app')).toHaveLength(1);
    expect(args).toContain('--allow-fs-read=C:\\projetos\\app\\*');
  });

  it('o shell só roda no `node` em `--liftoff-only`: sem isso o analisador WebAssembly passa de 570 MiB', () => {
    expect(definicao('bash').comando(contexto('C:\\projetos\\app')).args).toContain('--liftoff-only');
  });

  it('o shell responde a configuração sem ShellCheck, sem shfmt e sem consulta de rede', () => {
    expect(definicao('bash').configuracao('bashIde', null)).toMatchObject({ shellcheckPath: '', explainshellEndpoint: '', shfmt: { path: '' } });
    expect(definicao('bash').configuracao('outra', null)).toBeNull();
  });

  it('o Dockerfile responde a configuração do validador e do formatador, e a Prisma, a dela', () => {
    expect(definicao('dockerfile').configuracao('docker.languageserver.diagnostics', null)).toMatchObject({ deprecatedMaintainer: 'warning', instructionCasing: 'warning' });
    expect(definicao('dockerfile').configuracao('docker.languageserver.formatter', null)).toEqual({ ignoreMultilineInstructions: false });
    expect(definicao('prisma').configuracao('prisma', null)).toEqual({ enableDiagnostics: true });
    expect(definicao('graphql').configuracao('graphql', null)).toBeNull();
  });

  it('todo servidor novo tem teto de memória acima de zero', () => {
    for (const id of NOVOS) expect(definicao(id).tetoDeMemoriaBytes, id).toBeGreaterThan(0);
  });
});
