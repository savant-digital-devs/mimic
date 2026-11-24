export type TipoDeBanco = 'postgresql' | 'mysql' | 'sqlserver' | 'sqlite' | 'cloudsql' | 'mongodb';
export type Ambiente = 'local' | 'desenvolvimento' | 'producao';
export type MatizDoBanco = 'ceu' | 'ambar' | 'rosa' | 'turquesa' | 'menta' | 'limao';
export type Valor = string | number | boolean | null;
export type Linha = Readonly<Record<string, Valor>>;

export interface DescricaoDoTipo {
  id: TipoDeBanco;
  rotulo: string;
  sigla: string;
  matiz: MatizDoBanco;
  portaPadrao: string;
  descricao: string;
}

export interface Coluna {
  nome: string;
  tipo: string;
  chave?: boolean;
}

export interface Tabela {
  nome: string;
  colunas: readonly Coluna[];
  linhas: readonly Linha[];
}

export interface Esquema {
  nome: string;
  tabelas: readonly Tabela[];
}

export interface Conexao {
  id: string;
  nome: string;
  tipo: TipoDeBanco;
  ambiente: Ambiente;
  host: string;
  porta: string;
  banco: string;
  usuario: string;
  ssl: boolean;
  esquemas: readonly Esquema[];
}

export interface FormularioDeConexao {
  nome: string;
  tipo: TipoDeBanco;
  ambiente: Ambiente;
  host: string;
  porta: string;
  banco: string;
  usuario: string;
  senha: string;
  ssl: boolean;
}

export type CampoComErro = 'host' | 'porta' | 'banco' | 'usuario';
export type ErrosDoFormulario = Partial<Record<CampoComErro, string>>;

export type ResultadoDaConsulta =
  | { tipo: 'linhas'; colunas: readonly string[]; linhas: readonly Linha[]; tempoMs: number }
  | { tipo: 'afetadas'; afetadas: number; tempoMs: number }
  | { tipo: 'erro'; mensagem: string };

export type Execucao = { fase: 'ocioso' } | { fase: 'carregando' } | { fase: 'pronto'; resultado: ResultadoDaConsulta };

export interface AbaDeConsulta {
  id: number;
  titulo: string;
  sql: string;
  execucao: Execucao;
}

export interface EntradaDoHistorico {
  id: number;
  sql: string;
  hora: string;
  tempoMs: number;
  linhas: number;
  ok: boolean;
}

export interface SugestaoDoKaiser {
  sql: string;
  tabela: string;
  reconhecida: boolean;
}

export const TIPOS_DE_BANCO: readonly DescricaoDoTipo[] = [
  { id: 'postgresql', rotulo: 'PostgreSQL', sigla: 'Pg', matiz: 'ceu', portaPadrao: '5432', descricao: 'Banco relacional, local ou em outro servidor.' },
  { id: 'mysql', rotulo: 'MySQL', sigla: 'My', matiz: 'ambar', portaPadrao: '3306', descricao: 'MySQL e MariaDB, local ou externo.' },
  { id: 'sqlserver', rotulo: 'SQL Server', sigla: 'Ss', matiz: 'rosa', portaPadrao: '1433', descricao: 'Microsoft SQL Server, local ou externo.' },
  { id: 'sqlite', rotulo: 'SQLite', sigla: 'Sq', matiz: 'turquesa', portaPadrao: '', descricao: 'Arquivo no disco, sem servidor.' },
  { id: 'cloudsql', rotulo: 'Cloud SQL (proxy)', sigla: 'Cs', matiz: 'menta', portaPadrao: '5432', descricao: 'Google Cloud SQL pelo Cloud SQL Auth Proxy.' },
  { id: 'mongodb', rotulo: 'MongoDB', sigla: 'Mg', matiz: 'limao', portaPadrao: '27017', descricao: 'Coleções de documentos, local ou Atlas.' },
];

export const AMBIENTES: ReadonlyArray<{ id: Ambiente; rotulo: string }> = [
  { id: 'local', rotulo: 'Local' },
  { id: 'desenvolvimento', rotulo: 'Desenvolvimento' },
  { id: 'producao', rotulo: 'Produção' },
];

export const AVISO_DO_AMBIENTE: Record<Ambiente, string> = {
  producao: 'Produção — somente leitura. Comandos de escrita ficam bloqueados.',
  desenvolvimento: 'Desenvolvimento — comandos de escrita pedem confirmação antes de rodar.',
  local: 'Local — comandos de escrita pedem confirmação antes de rodar.',
};

export const ENV_DE_EXEMPLO = '# .env do projeto\nNODE_ENV=development\nDATABASE_URL="postgresql://loja_app:segredo%40exemplo@db.interno.exemplo:5432/loja?sslmode=require"\n';

export const LIMITE_PADRAO_DE_LINHAS = 100;
export const LIMITE_MAXIMO_DE_LINHAS = 1000;

const PRIMEIROS_NOMES = ['Ana Souza', 'Bruno Lima', 'Carla Mendes', 'Diego Rocha', 'Elisa Prado', 'Fábio Nunes', 'Gabriela Alves', 'Henrique Dias', 'Isabela Faria', 'João Teixeira', 'Karina Melo', 'Lucas Barros'] as const;
const CIDADES = ['São Paulo', 'Campinas', 'Curitiba', 'Porto Alegre', 'Recife', 'Belo Horizonte'] as const;
const STATUS_DE_PEDIDO = ['pago', 'pendente', 'enviado', 'cancelado'] as const;

function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function dataDeExemplo(dia: number): string {
  const mes = 1 + (dia % 9);
  return `2026-${String(mes).padStart(2, '0')}-${String(1 + (dia * 3) % 27).padStart(2, '0')}`;
}

const CLIENTES: readonly Linha[] = PRIMEIROS_NOMES.map((nome, i) => ({
  id: i + 1,
  nome,
  email: `${semAcento(nome).replace(/\s+/g, '.')}@exemplo.com.br`,
  cidade: CIDADES[i % CIDADES.length] ?? null,
  criado_em: dataDeExemplo(i + 2),
  ativo: i % 5 !== 3,
}));

const PEDIDOS: readonly Linha[] = Array.from({ length: 18 }, (_, i) => ({
  id: 1001 + i,
  cliente_id: (i * 5) % PRIMEIROS_NOMES.length + 1,
  total: Math.round((49.9 + i * 37.35) * 100) / 100,
  status: STATUS_DE_PEDIDO[i % STATUS_DE_PEDIDO.length] ?? null,
  entregue_em: i % 4 === 0 ? null : dataDeExemplo(i + 5),
}));

const PRODUTOS: readonly Linha[] = [
  ['Café torrado 500 g', 32.9, 120],
  ['Chá mate 20 sachês', 14.5, 340],
  ['Garrafa térmica 1 L', 89.9, 45],
  ['Caneca de cerâmica', 24, 210],
  ['Filtro de papel nº 103', 9.8, 0],
  ['Moedor manual', 149, 18],
  ['Açucareiro de vidro', 37.5, 62],
  ['Kit de colheres', 21.9, 95],
].map(([nome, preco, estoque], i) => ({ id: i + 1, nome: nome ?? null, preco: preco ?? null, estoque: estoque ?? null }));

const EVENTOS: readonly Linha[] = [
  ['ana.souza', 'login'],
  ['bruno.lima', 'exportou relatório'],
  ['carla.mendes', 'alterou preço'],
  ['ana.souza', 'logout'],
  ['diego.rocha', 'login'],
  ['elisa.prado', 'removeu produto'],
].map(([usuario, acao], i) => ({ id: i + 1, usuario: usuario ?? null, acao: acao ?? null, em: `2026-11-2${i % 4} ${String(8 + i).padStart(2, '0')}:${String(10 + i * 7).padStart(2, '0')}:00` }));

export const ESQUEMAS_DE_EXEMPLO: readonly Esquema[] = [
  {
    nome: 'public',
    tabelas: [
      {
        nome: 'clientes',
        colunas: [
          { nome: 'id', tipo: 'integer', chave: true },
          { nome: 'nome', tipo: 'text' },
          { nome: 'email', tipo: 'text' },
          { nome: 'cidade', tipo: 'text' },
          { nome: 'criado_em', tipo: 'date' },
          { nome: 'ativo', tipo: 'boolean' },
        ],
        linhas: CLIENTES,
      },
      {
        nome: 'pedidos',
        colunas: [
          { nome: 'id', tipo: 'integer', chave: true },
          { nome: 'cliente_id', tipo: 'integer' },
          { nome: 'total', tipo: 'numeric(10,2)' },
          { nome: 'status', tipo: 'text' },
          { nome: 'entregue_em', tipo: 'date' },
        ],
        linhas: PEDIDOS,
      },
      {
        nome: 'produtos',
        colunas: [
          { nome: 'id', tipo: 'integer', chave: true },
          { nome: 'nome', tipo: 'text' },
          { nome: 'preco', tipo: 'numeric(10,2)' },
          { nome: 'estoque', tipo: 'integer' },
        ],
        linhas: PRODUTOS,
      },
    ],
  },
  {
    nome: 'auditoria',
    tabelas: [
      {
        nome: 'eventos',
        colunas: [
          { nome: 'id', tipo: 'integer', chave: true },
          { nome: 'usuario', tipo: 'text' },
          { nome: 'acao', tipo: 'text' },
          { nome: 'em', tipo: 'timestamp' },
        ],
        linhas: EVENTOS,
      },
    ],
  },
];

export function descricaoDoTipo(tipo: TipoDeBanco): DescricaoDoTipo {
  return TIPOS_DE_BANCO.find((t) => t.id === tipo) ?? TIPOS_DE_BANCO[0]!;
}

export function rotuloDaTabela(tipo: TipoDeBanco, plural = true): string {
  if (tipo === 'mongodb') return plural ? 'coleções' : 'coleção';
  return plural ? 'tabelas' : 'tabela';
}

export function formularioVazio(tipo: TipoDeBanco): FormularioDeConexao {
  const local = tipo === 'sqlite' ? '' : tipo === 'cloudsql' ? '127.0.0.1' : 'localhost';
  return { nome: '', tipo, ambiente: 'local', host: local, porta: descricaoDoTipo(tipo).portaPadrao, banco: '', usuario: '', senha: '', ssl: false };
}

export function validarFormulario(formulario: FormularioDeConexao): ErrosDoFormulario {
  const erros: ErrosDoFormulario = {};
  const arquivo = formulario.tipo === 'sqlite';
  if (!formulario.host.trim()) erros.host = arquivo ? 'Informe o caminho do arquivo.' : 'Informe o endereço do servidor.';
  if (arquivo) return erros;
  const porta = Number(formulario.porta);
  if (!/^\d+$/.test(formulario.porta.trim()) || porta < 1 || porta > 65535) erros.porta = 'Use uma porta entre 1 e 65535.';
  if (!formulario.banco.trim()) erros.banco = 'Informe o nome do banco.';
  if (!formulario.usuario.trim()) erros.usuario = 'Informe o usuário.';
  return erros;
}

export function criarConexao(formulario: FormularioDeConexao, id: string): Conexao {
  const banco = formulario.banco.trim() || formulario.host.trim();
  return {
    id,
    nome: formulario.nome.trim() || (formulario.tipo === 'sqlite' ? banco : `${banco}@${formulario.host.trim()}`),
    tipo: formulario.tipo,
    ambiente: formulario.ambiente,
    host: formulario.host.trim(),
    porta: formulario.porta.trim(),
    banco,
    usuario: formulario.usuario.trim(),
    ssl: formulario.ssl,
    esquemas: ESQUEMAS_DE_EXEMPLO,
  };
}

const PROTOCOLO_PARA_TIPO: Readonly<Record<string, TipoDeBanco>> = {
  postgres: 'postgresql',
  postgresql: 'postgresql',
  mysql: 'mysql',
  mariadb: 'mysql',
  sqlserver: 'sqlserver',
  mssql: 'sqlserver',
  sqlite: 'sqlite',
  file: 'sqlite',
  mongodb: 'mongodb',
  'mongodb+srv': 'mongodb',
};
const MODOS_DE_SSL = new Set(['require', 'verify-ca', 'verify-full']);
const HOSTS_LOCAIS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

export function lerDatabaseUrl(conteudo: string): Partial<FormularioDeConexao> | null {
  const linha = /^[ \t]*(?:export[ \t]+)?DATABASE_URL[ \t]*=[ \t]*(.*?)[ \t]*$/m.exec(conteudo);
  if (!linha) return null;
  const bruto = (linha[1] ?? '').replace(/^(["'])(.*)\1$/, '$2');
  const protocolo = /^([a-z][a-z0-9+.-]*):/i.exec(bruto)?.[1]?.toLowerCase();
  const tipo = protocolo ? PROTOCOLO_PARA_TIPO[protocolo] : undefined;
  if (!tipo) return null;
  if (tipo === 'sqlite') {
    const caminho = bruto.replace(/^[a-z]+:(\/\/)?/i, '');
    return caminho ? { tipo, host: caminho, porta: '', banco: '', usuario: '', senha: '', ssl: false, ambiente: 'local' } : null;
  }
  let url: URL;
  try {
    url = new URL(bruto);
  } catch {
    return null;
  }
  if (!url.hostname) return null;
  const banco = decodeURIComponent(url.pathname.replace(/^\//, ''));
  const ssl = MODOS_DE_SSL.has(url.searchParams.get('sslmode') ?? '') || url.searchParams.get('ssl') === 'true' || url.searchParams.get('tls') === 'true' || protocolo === 'mongodb+srv';
  const ambiente: Ambiente = /prod/i.test(`${url.hostname} ${banco}`) ? 'producao' : HOSTS_LOCAIS.has(url.hostname) ? 'local' : 'desenvolvimento';
  return {
    tipo,
    host: url.hostname,
    porta: url.port || descricaoDoTipo(tipo).portaPadrao,
    banco,
    usuario: decodeURIComponent(url.username),
    senha: decodeURIComponent(url.password),
    ssl,
    ambiente,
  };
}

function limparSql(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''");
}

const COMANDOS_DE_ESCRITA = new Set(['update', 'delete', 'drop', 'insert', 'alter', 'truncate', 'create', 'merge', 'replace', 'grant', 'revoke']);
const COMANDOS_DE_ESCRITA_EM_CTE = new Set(['insert', 'update', 'delete']);

export function ehComandoDeEscrita(sql: string): boolean {
  return limparSql(sql)
    .split(';')
    .some((instrucao) => {
      const palavras = instrucao.toLowerCase().match(/[a-z_]+/g) ?? [];
      const primeira = palavras[0];
      if (!primeira) return false;
      if (COMANDOS_DE_ESCRITA.has(primeira)) return true;
      return primeira === 'with' && palavras.some((p) => COMANDOS_DE_ESCRITA_EM_CTE.has(p));
    });
}

export function estimarTempoMs(sql: string, linhas: number): number {
  return 2 + (sql.length % 7) + Math.ceil(linhas / 4);
}

const PADRAO_DE_SELECT = /^select\s+(.+?)\s+from\s+("?\w+"?(?:\."?\w+"?)?)(?:\s+order\s+by\s+("?\w+"?)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?$/is;

function semAspas(nome: string): string {
  return nome.replace(/^"(.*)"$/, '$1');
}

export function todasAsTabelas(esquemas: readonly Esquema[]): ReadonlyArray<{ esquema: string; tabela: Tabela }> {
  return esquemas.flatMap((e) => e.tabelas.map((tabela) => ({ esquema: e.nome, tabela })));
}

function resolverTabela(referencia: string, esquemas: readonly Esquema[]): Tabela | undefined {
  const partes = referencia.split('.').map(semAspas);
  const nome = partes[partes.length - 1];
  const esquema = partes.length === 2 ? partes[0] : undefined;
  return todasAsTabelas(esquemas).find((t) => t.tabela.nome === nome && (esquema === undefined || t.esquema === esquema))?.tabela;
}

function compararValores(a: Valor | undefined, b: Valor | undefined): number {
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'pt-BR', { numeric: true });
}

export function executarConsulta(sql: string, conexao: Pick<Conexao, 'ambiente' | 'esquemas' | 'nome'>): ResultadoDaConsulta {
  const texto = limparSql(sql).replace(/\s+/g, ' ').trim().replace(/;$/, '').trim();
  if (!texto) return { tipo: 'erro', mensagem: 'Escreva uma consulta antes de executar.' };
  if (ehComandoDeEscrita(sql)) {
    if (conexao.ambiente === 'producao') return { tipo: 'erro', mensagem: 'Produção é somente leitura: o comando não foi executado.' };
    return { tipo: 'afetadas', afetadas: 1 + (texto.length % 5), tempoMs: estimarTempoMs(texto, 1) };
  }
  const achado = PADRAO_DE_SELECT.exec(texto);
  if (!achado) return { tipo: 'erro', mensagem: 'Esta prévia entende: select colunas from tabela [order by coluna [asc|desc]] [limit n].' };
  const [, listaDeColunas = '', referencia = '', ordenarPor, sentido, limiteTexto] = achado;
  const tabela = resolverTabela(referencia, conexao.esquemas);
  if (!tabela) return { tipo: 'erro', mensagem: `A tabela "${semAspas(referencia)}" não existe em ${conexao.nome}.` };

  if (/^count\(\s*\*\s*\)$/i.test(listaDeColunas.trim())) {
    return { tipo: 'linhas', colunas: ['count'], linhas: [{ count: tabela.linhas.length }], tempoMs: estimarTempoMs(texto, 1) };
  }
  const nomes = tabela.colunas.map((c) => c.nome);
  const pedidas = listaDeColunas.trim() === '*' ? nomes : listaDeColunas.split(',').map((c) => semAspas(c.trim()));
  const inexistente = [...pedidas, ...(ordenarPor ? [semAspas(ordenarPor)] : [])].find((c) => !nomes.includes(c));
  if (inexistente) return { tipo: 'erro', mensagem: `A coluna "${inexistente}" não existe na tabela "${tabela.nome}".` };

  const ordenadas = ordenarPor
    ? [...tabela.linhas].sort((a, b) => compararValores(a[semAspas(ordenarPor)], b[semAspas(ordenarPor)]) * (sentido?.toLowerCase() === 'desc' ? -1 : 1))
    : tabela.linhas;
  const limite = Math.min(limiteTexto === undefined ? LIMITE_PADRAO_DE_LINHAS : Number(limiteTexto), LIMITE_MAXIMO_DE_LINHAS);
  const linhas = ordenadas.slice(0, limite).map((linha) => Object.fromEntries(pedidas.map((c) => [c, linha[c] ?? null] as const)));
  return { tipo: 'linhas', colunas: pedidas, linhas, tempoMs: estimarTempoMs(texto, linhas.length) };
}

export function formatarValor(valor: Valor): string {
  if (valor === null) return 'NULL';
  return String(valor);
}

export function sugerirConsulta(pedido: string, esquemas: readonly Esquema[]): SugestaoDoKaiser {
  const texto = semAcento(pedido);
  const tabelas = todasAsTabelas(esquemas);
  const citada = tabelas.find(({ tabela }) => texto.includes(tabela.nome) || texto.includes(tabela.nome.replace(/s$/, '')));
  const alvo = citada ?? tabelas[0];
  if (!alvo) return { sql: '', tabela: '', reconhecida: false };
  const referencia = `${alvo.esquema}.${alvo.tabela.nome}`;
  const contar = /\b(quantos|quantas|contar|conte|total de|numero de)\b/.test(texto);
  return {
    sql: contar ? `select count(*) from ${referencia}` : `select * from ${referencia} limit 20`,
    tabela: referencia,
    reconhecida: citada !== undefined,
  };
}

export function novaAba(id: number, sql = ''): AbaDeConsulta {
  return { id, titulo: `Consulta ${id}`, sql, execucao: { fase: 'ocioso' } };
}

export function contarLinhas(resultado: ResultadoDaConsulta): number {
  return resultado.tipo === 'linhas' ? resultado.linhas.length : resultado.tipo === 'afetadas' ? resultado.afetadas : 0;
}

export function resumirSql(sql: string, maximo = 90): string {
  const linha = sql.replace(/\s+/g, ' ').trim();
  return linha.length > maximo ? `${linha.slice(0, maximo - 1)}…` : linha;
}
