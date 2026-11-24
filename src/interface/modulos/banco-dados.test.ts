import { describe, expect, it } from 'vitest';
import {
  ENV_DE_EXEMPLO,
  ESQUEMAS_DE_EXEMPLO,
  LIMITE_MAXIMO_DE_LINHAS,
  criarConexao,
  ehComandoDeEscrita,
  executarConsulta,
  formularioVazio,
  lerDatabaseUrl,
  resumirSql,
  sugerirConsulta,
  validarFormulario,
  type Ambiente,
} from './banco-dados';

const conexaoEm = (ambiente: Ambiente) => ({ ambiente, esquemas: ESQUEMAS_DE_EXEMPLO, nome: 'loja@exemplo' });

describe('ehComandoDeEscrita', () => {
  it.each(['update clientes set ativo = false', 'DELETE FROM pedidos', 'drop table clientes', 'insert into produtos (nome) values (\'x\')', 'alter table clientes add column x int', 'TRUNCATE pedidos'])(
    'detecta %s',
    (sql) => {
      expect(ehComandoDeEscrita(sql)).toBe(true);
    },
  );

  it.each(['select * from clientes', 'SELECT nome FROM clientes WHERE nome = \'update\'', '  -- delete tudo\nselect 1', '/* drop */ select 1', 'select * from pedidos;'])('deixa passar %s', (sql) => {
    expect(ehComandoDeEscrita(sql)).toBe(false);
  });

  it('pega a escrita escondida depois de um ponto e vírgula', () => {
    expect(ehComandoDeEscrita('select 1; delete from clientes')).toBe(true);
  });

  it('pega a escrita dentro de uma CTE', () => {
    expect(ehComandoDeEscrita('with x as (select 1) delete from clientes')).toBe(true);
    expect(ehComandoDeEscrita('with x as (select 1) select * from x')).toBe(false);
  });

  it('não confunde nome de coluna que contém a palavra', () => {
    expect(ehComandoDeEscrita('select updated_at, deleted from clientes')).toBe(false);
  });

  it('trata texto vazio como leitura', () => {
    expect(ehComandoDeEscrita('   ')).toBe(false);
  });
});

describe('executarConsulta', () => {
  it('devolve todas as colunas e respeita o limit', () => {
    const r = executarConsulta('select * from clientes limit 3', conexaoEm('local'));
    expect(r.tipo).toBe('linhas');
    if (r.tipo !== 'linhas') return;
    expect(r.linhas).toHaveLength(3);
    expect(r.colunas).toEqual(['id', 'nome', 'email', 'cidade', 'criado_em', 'ativo']);
    expect(r.tempoMs).toBeGreaterThan(0);
  });

  it('aceita o esquema qualificado e ignora maiúsculas, ponto e vírgula e quebras de linha', () => {
    const r = executarConsulta('SELECT id,\n  acao\nFROM auditoria.eventos\nLIMIT 2;', conexaoEm('local'));
    expect(r).toMatchObject({ tipo: 'linhas', colunas: ['id', 'acao'] });
    if (r.tipo === 'linhas') expect(r.linhas).toHaveLength(2);
  });

  it('ordena de forma decrescente', () => {
    const r = executarConsulta('select id from pedidos order by id desc limit 1', conexaoEm('local'));
    expect(r.tipo === 'linhas' && r.linhas[0]?.id).toBe(1018);
  });

  it('conta as linhas da tabela', () => {
    const r = executarConsulta('select count(*) from public.clientes', conexaoEm('local'));
    expect(r.tipo === 'linhas' && r.linhas[0]?.count).toBe(12);
  });

  it('limita ao máximo mesmo com limit maior', () => {
    const r = executarConsulta('select * from pedidos limit 99999', conexaoEm('local'));
    expect(r.tipo === 'linhas' && r.linhas.length <= LIMITE_MAXIMO_DE_LINHAS).toBe(true);
  });

  it('avisa quando a tabela não existe', () => {
    expect(executarConsulta('select * from fantasma', conexaoEm('local'))).toEqual({ tipo: 'erro', mensagem: 'A tabela "fantasma" não existe em loja@exemplo.' });
  });

  it('avisa quando a coluna não existe', () => {
    expect(executarConsulta('select cpf from clientes', conexaoEm('local'))).toEqual({ tipo: 'erro', mensagem: 'A coluna "cpf" não existe na tabela "clientes".' });
  });

  it('avisa quando a consulta está vazia ou fora do que a prévia entende', () => {
    expect(executarConsulta('   ', conexaoEm('local')).tipo).toBe('erro');
    expect(executarConsulta('select * from clientes where id = 1', conexaoEm('local')).tipo).toBe('erro');
  });

  it('bloqueia escrita em produção e simula em ambientes de desenvolvimento', () => {
    expect(executarConsulta('delete from clientes', conexaoEm('producao'))).toEqual({ tipo: 'erro', mensagem: 'Produção é somente leitura: o comando não foi executado.' });
    expect(executarConsulta('delete from clientes', conexaoEm('desenvolvimento')).tipo).toBe('afetadas');
  });

  it('é determinística', () => {
    const sql = 'select * from produtos order by preco';
    expect(executarConsulta(sql, conexaoEm('local'))).toEqual(executarConsulta(sql, conexaoEm('local')));
  });
});

describe('lerDatabaseUrl', () => {
  it('lê o DATABASE_URL de exemplo', () => {
    expect(lerDatabaseUrl(ENV_DE_EXEMPLO)).toEqual({
      tipo: 'postgresql',
      host: 'db.interno.exemplo',
      porta: '5432',
      banco: 'loja',
      usuario: 'loja_app',
      senha: 'segredo@exemplo',
      ssl: true,
      ambiente: 'desenvolvimento',
    });
  });

  it('usa a porta padrão, reconhece o ambiente local e o de produção', () => {
    expect(lerDatabaseUrl('DATABASE_URL=mysql://root:x@localhost/app')).toMatchObject({ tipo: 'mysql', porta: '3306', ambiente: 'local', ssl: false });
    expect(lerDatabaseUrl('export DATABASE_URL=postgres://u:p@prod-db.exemplo:5432/loja')).toMatchObject({ ambiente: 'producao' });
  });

  it('lê SQLite e MongoDB Atlas', () => {
    expect(lerDatabaseUrl('DATABASE_URL=file:./dev.db')).toMatchObject({ tipo: 'sqlite', host: './dev.db' });
    expect(lerDatabaseUrl('DATABASE_URL=mongodb+srv://u:p@cluster.exemplo.net/loja')).toMatchObject({ tipo: 'mongodb', ssl: true, banco: 'loja' });
  });

  it('devolve null sem a variável, com protocolo desconhecido ou com valor quebrado', () => {
    expect(lerDatabaseUrl('OUTRA=1')).toBeNull();
    expect(lerDatabaseUrl('DATABASE_URL=ftp://x/y')).toBeNull();
    expect(lerDatabaseUrl('DATABASE_URL=postgresql://')).toBeNull();
    expect(lerDatabaseUrl('DATABASE_URL=')).toBeNull();
  });
});

describe('validarFormulario e criarConexao', () => {
  it('pede os campos obrigatórios', () => {
    expect(Object.keys(validarFormulario(formularioVazio('postgresql'))).sort()).toEqual(['banco', 'usuario']);
    expect(validarFormulario({ ...formularioVazio('postgresql'), porta: '99999', banco: 'x', usuario: 'y' }).porta).toBeDefined();
  });

  it('SQLite só exige o caminho do arquivo', () => {
    expect(validarFormulario(formularioVazio('sqlite'))).toEqual({ host: 'Informe o caminho do arquivo.' });
    expect(validarFormulario({ ...formularioVazio('sqlite'), host: './dev.db' })).toEqual({});
  });

  it('monta o nome da conexão quando não é informado', () => {
    const conexao = criarConexao({ ...formularioVazio('postgresql'), banco: 'loja', usuario: 'app', host: 'db.exemplo' }, 'c1');
    expect(conexao).toMatchObject({ id: 'c1', nome: 'loja@db.exemplo', ambiente: 'local' });
  });

  it('o formulário vazio do Cloud SQL aponta para o proxy local', () => {
    expect(formularioVazio('cloudsql')).toMatchObject({ host: '127.0.0.1', porta: '5432' });
  });
});

describe('sugerirConsulta', () => {
  it('escolhe a tabela citada, no singular ou no plural, mesmo com acento', () => {
    expect(sugerirConsulta('Me mostre os pedidos recentes', ESQUEMAS_DE_EXEMPLO)).toEqual({ sql: 'select * from public.pedidos limit 20', tabela: 'public.pedidos', reconhecida: true });
    expect(sugerirConsulta('lista de eventos de auditoria', ESQUEMAS_DE_EXEMPLO).tabela).toBe('auditoria.eventos');
  });

  it('conta quando o pedido pergunta quantos', () => {
    expect(sugerirConsulta('quantos clientes temos?', ESQUEMAS_DE_EXEMPLO).sql).toBe('select count(*) from public.clientes');
  });

  it('cai na primeira tabela e avisa que não reconheceu', () => {
    expect(sugerirConsulta('algo qualquer', ESQUEMAS_DE_EXEMPLO)).toMatchObject({ tabela: 'public.clientes', reconhecida: false });
  });
});

describe('resumirSql', () => {
  it('junta as linhas e corta com reticências', () => {
    expect(resumirSql('select *\n  from clientes')).toBe('select * from clientes');
    expect(resumirSql('x'.repeat(20), 10)).toBe(`${'x'.repeat(9)}…`);
  });
});
