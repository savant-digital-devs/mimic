export type EscopoDaPersona = 'global' | 'projeto';
export type FiltroDeEscopo = 'todos' | EscopoDaPersona;
export type IdDoModelo = 'opus' | 'sonnet' | 'haiku' | 'codex' | 'herdar';
export type Fornecedor = 'claude' | 'codex';
export type Matiz = 'kaiser' | 'ceu' | 'lilas' | 'menta' | 'ambar' | 'rosa' | 'turquesa' | 'limao' | 'cinza';
export type GrupoDeFerramenta = 'arquivos' | 'codigo' | 'repositorio' | 'dados' | 'navegador';
export type RiscoDaFerramenta = 'leitura' | 'escrita' | 'externo';

export type IdDaFerramenta =
  | 'ler-arquivos'
  | 'editar-arquivos'
  | 'terminal'
  | 'git'
  | 'testes'
  | 'abrir-pr'
  | 'comentar-pr'
  | 'banco'
  | 'cloudwatch'
  | 'playwright';

export interface Ferramenta {
  id: IdDaFerramenta;
  rotulo: string;
  descricao: string;
  grupo: GrupoDeFerramenta;
  risco: RiscoDaFerramenta;
  permissoesDoClaudeCode: readonly string[];
}

export interface ContextoDaPersona {
  arquivos: readonly string[];
  documentos: readonly string[];
  skills: readonly string[];
  workspaces: readonly string[];
}

export type ListaDoContexto = keyof ContextoDaPersona;

/** D-287: o lugar da persona numa equipe do Kaiser: o líder, um capitão ou a base (os Maculados, que não aparecem no organograma). */
export type NivelNaEquipe = 'lider' | 'capitao' | 'base';
export interface EquipeDaPersona {
  /** O id da equipe (ex.: `qa`, `produto`). */
  id: string;
  nivel: NivelNaEquipe;
}

export interface Persona {
  id: string;
  nome: string;
  papel: string;
  descricao: string;
  matiz: Matiz;
  modelo: IdDoModelo;
  conta: string;
  escopo: EscopoDaPersona;
  ferramentas: readonly IdDaFerramenta[];
  contexto: ContextoDaPersona;
  instrucoes: string;
  responsabilidades: readonly string[];
  /** D-271: o arquivo gravado no disco (escopo e nome); ausente na persona nova, que ainda não foi salva. */
  arquivo?: { escopo: EscopoDaPersona; nome: string } | undefined;
  /** Linhas do frontmatter que o Mimic não edita (color, permissionMode, mcpServers...): voltam iguais ao gravar. */
  extras?: readonly string[] | undefined;
  /** Permissões do campo tools que não são de nenhuma ferramenta do Mimic: voltam iguais ao gravar. */
  outrasPermissoes?: readonly string[] | undefined;
  /** O arquivo não tem o campo tools (o Claude Code libera tudo). Vale até alguém mexer nas ferramentas. */
  herdaFerramentas?: boolean | undefined;
  /** D-287: a foto da persona (`data:`), lida de `agents/avatares/<nome>.*`; só para mostrar, não se grava. */
  foto?: string | undefined;
  /** D-287: a equipe do Kaiser a que a persona pertence, se pertence a uma. */
  equipe?: EquipeDaPersona | undefined;
}

export interface Modelo {
  id: IdDoModelo;
  rotulo: string;
  fornecedor: Fornecedor;
  apelidoNoClaudeCode: string;
}

const MODELO_PADRAO: Modelo = { id: 'opus', rotulo: 'Claude Opus', fornecedor: 'claude', apelidoNoClaudeCode: 'opus' };

export const MODELOS: readonly Modelo[] = [
  MODELO_PADRAO,
  { id: 'sonnet', rotulo: 'Claude Sonnet', fornecedor: 'claude', apelidoNoClaudeCode: 'sonnet' },
  { id: 'haiku', rotulo: 'Claude Haiku', fornecedor: 'claude', apelidoNoClaudeCode: 'haiku' },
  { id: 'codex', rotulo: 'Codex', fornecedor: 'codex', apelidoNoClaudeCode: 'inherit' },
  { id: 'herdar', rotulo: 'O mesmo da sessão', fornecedor: 'claude', apelidoNoClaudeCode: 'inherit' },
];

export const CONTAS: ReadonlyArray<{ rotulo: string; fornecedor: Fornecedor }> = [
  { rotulo: 'Claude · conta 1', fornecedor: 'claude' },
  { rotulo: 'Claude · conta 2', fornecedor: 'claude' },
  { rotulo: 'Codex · conta 1', fornecedor: 'codex' },
];

export const GRUPOS_DE_FERRAMENTA: ReadonlyArray<{ id: GrupoDeFerramenta; rotulo: string }> = [
  { id: 'arquivos', rotulo: 'Arquivos' },
  { id: 'codigo', rotulo: 'Terminal e código' },
  { id: 'repositorio', rotulo: 'Repositório' },
  { id: 'dados', rotulo: 'Dados e infraestrutura' },
  { id: 'navegador', rotulo: 'Navegador' },
];

export const FERRAMENTAS: readonly Ferramenta[] = [
  { id: 'ler-arquivos', rotulo: 'Ler arquivos', descricao: 'Abrir, buscar e listar arquivos do workspace.', grupo: 'arquivos', risco: 'leitura', permissoesDoClaudeCode: ['Read', 'Grep', 'Glob'] },
  { id: 'editar-arquivos', rotulo: 'Editar arquivos', descricao: 'Criar e alterar arquivos do workspace.', grupo: 'arquivos', risco: 'escrita', permissoesDoClaudeCode: ['Edit', 'Write'] },
  { id: 'terminal', rotulo: 'Rodar terminal', descricao: 'Executar qualquer comando de shell.', grupo: 'codigo', risco: 'escrita', permissoesDoClaudeCode: ['Bash'] },
  { id: 'testes', rotulo: 'Rodar testes', descricao: 'Executar a suíte de testes do projeto, sem outros comandos.', grupo: 'codigo', risco: 'leitura', permissoesDoClaudeCode: ['Bash(npm test:*)'] },
  { id: 'git', rotulo: 'Usar git', descricao: 'Status, diff, log, branch e commit.', grupo: 'repositorio', risco: 'escrita', permissoesDoClaudeCode: ['Bash(git:*)'] },
  { id: 'abrir-pr', rotulo: 'Abrir PR', descricao: 'Criar pull request no repositório remoto.', grupo: 'repositorio', risco: 'externo', permissoesDoClaudeCode: ['mcp__github__create_pull_request'] },
  { id: 'comentar-pr', rotulo: 'Comentar em PR', descricao: 'Deixar comentários e revisões em pull requests.', grupo: 'repositorio', risco: 'externo', permissoesDoClaudeCode: ['mcp__github__add_issue_comment'] },
  { id: 'banco', rotulo: 'Acessar banco', descricao: 'Consultar o banco de dados pelo servidor MCP configurado.', grupo: 'dados', risco: 'externo', permissoesDoClaudeCode: ['mcp__banco'] },
  { id: 'cloudwatch', rotulo: 'Ler CloudWatch', descricao: 'Ler logs, métricas e alarmes da AWS.', grupo: 'dados', risco: 'externo', permissoesDoClaudeCode: ['mcp__cloudwatch'] },
  { id: 'playwright', rotulo: 'Usar Playwright', descricao: 'Abrir o navegador, navegar e rodar testes de ponta a ponta.', grupo: 'navegador', risco: 'externo', permissoesDoClaudeCode: ['mcp__playwright'] },
];

export const ROTULO_DO_RISCO: Record<RiscoDaFerramenta, string> = {
  leitura: 'só leitura',
  escrita: 'altera o workspace',
  externo: 'acessa serviço externo',
};

export const MATIZES: readonly Matiz[] = ['kaiser', 'ceu', 'lilas', 'menta', 'ambar', 'rosa', 'turquesa', 'limao', 'cinza'];

const SEM_CONTEXTO: ContextoDaPersona = { arquivos: [], documentos: [], skills: [], workspaces: [] };

export const PERSONAS_DE_EXEMPLO: readonly Persona[] = [
  {
    id: 'ragnar',
    nome: 'Ragnar',
    papel: 'Líder técnico e arquitetura',
    descricao: 'Use para decisões de arquitetura, desenho de módulos, ADRs e para quebrar uma tarefa grande em partes para o time.',
    matiz: 'kaiser',
    modelo: 'opus',
    conta: 'Claude · conta 1',
    escopo: 'global',
    ferramentas: ['ler-arquivos', 'editar-arquivos', 'terminal', 'git', 'abrir-pr', 'comentar-pr'],
    contexto: {
      arquivos: ['docs/arquitetura/', 'docs/decisoes/', 'CLAUDE.md'],
      documentos: ['Visão do produto', 'Glossário do domínio'],
      skills: ['clean-architecture', 'domain-driven-design', 'system-design'],
      workspaces: ['mimic', 'api-gateway', 'portal-web'],
    },
    instrucoes:
      'Você é o líder técnico do time. Antes de propor código, descreva o desenho: camadas, limites e o que depende de quê. Registre decisões relevantes como ADR, com alternativas e consequências. Quando a tarefa for grande, devolva um plano em passos pequenos, cada um com dono sugerido.',
    responsabilidades: ['Define e protege a arquitetura', 'Escreve ADRs das decisões importantes', 'Quebra tarefas grandes e sugere o dono de cada parte'],
  },
  {
    id: 'lagertha',
    nome: 'Lagertha',
    papel: 'Revisão de back-end e segurança',
    descricao: 'Use para revisar pull requests do back-end: regra de negócio, contratos de API, segurança e desempenho de consultas.',
    matiz: 'rosa',
    modelo: 'opus',
    conta: 'Claude · conta 1',
    escopo: 'projeto',
    ferramentas: ['ler-arquivos', 'git', 'testes', 'comentar-pr', 'banco'],
    contexto: {
      arquivos: ['api/src/', 'api/migracoes/', 'docs/seguranca.md'],
      documentos: ['Checklist de segurança', 'Contrato da API v2'],
      skills: ['security-review', 'nestjs-best-practices', 'code-review'],
      workspaces: ['api-gateway'],
    },
    instrucoes:
      'Revise o back-end com olhar de segurança: validação de entrada, autorização, segredos, injeção e vazamento de dados. Aponte cada achado com arquivo e linha, o risco e a correção sugerida. Não edite código: comente na PR.',
    responsabilidades: ['Revisa PRs do back-end', 'Procura falhas de segurança e de autorização', 'Confere contratos e códigos de erro da API'],
  },
  {
    id: 'rollo',
    nome: 'Rollo',
    papel: 'Revisão de front-end',
    descricao: 'Use para revisar pull requests de interface: componentes, acessibilidade, estados de tela e desempenho percebido.',
    matiz: 'ceu',
    modelo: 'sonnet',
    conta: 'Claude · conta 2',
    escopo: 'projeto',
    ferramentas: ['ler-arquivos', 'git', 'testes', 'comentar-pr'],
    contexto: {
      arquivos: ['src/interface/', 'src/interface/estilo/tokens.css'],
      documentos: ['Guia de acessibilidade', 'Padrões de componente'],
      skills: ['vercel-react-best-practices', 'web-design-guidelines', 'vercel-composition-patterns'],
      workspaces: ['portal-web', 'mimic'],
    },
    instrucoes:
      'Revise o front-end pelo que o usuário sente: estados de vazio, carregando e erro, teclado, foco, rótulos e contraste. Componente que busca dado e desenha ao mesmo tempo deve ser separado. Comente na PR com arquivo e linha.',
    responsabilidades: ['Revisa PRs de front', 'Confere acessibilidade e estados de tela', 'Cuida de tokens de estilo e composição de componentes'],
  },
  {
    id: 'floki',
    nome: 'Floki',
    papel: 'QA e testes com Playwright',
    descricao: 'Use para planejar cenários, escrever e rodar testes de ponta a ponta e reproduzir bugs relatados.',
    matiz: 'ambar',
    modelo: 'sonnet',
    conta: 'Claude · conta 2',
    escopo: 'projeto',
    ferramentas: ['ler-arquivos', 'editar-arquivos', 'terminal', 'testes', 'playwright'],
    contexto: {
      arquivos: ['testes/e2e/', 'playwright.config.ts'],
      documentos: ['Plano de testes', 'Lista de bugs conhecidos'],
      skills: ['playwright-best-practices', 'webapp-testing', 'tdd'],
      workspaces: ['portal-web'],
    },
    instrucoes:
      'Você é o QA do time. Para cada bug, reproduza primeiro e descreva os passos. Escreva testes que falham antes da correção e passam depois. Prefira seletores por papel e rótulo, nunca por classe de estilo.',
    responsabilidades: ['Escreve e mantém testes de ponta a ponta', 'Reproduz bugs antes da correção', 'Mantém o plano de testes atualizado'],
  },
  {
    id: 'bjorn',
    nome: 'Bjorn',
    papel: 'Dados e banco',
    descricao: 'Use para modelagem, consultas, migrações e análise de desempenho do banco de dados.',
    matiz: 'menta',
    modelo: 'sonnet',
    conta: 'Claude · conta 1',
    escopo: 'projeto',
    ferramentas: ['ler-arquivos', 'editar-arquivos', 'git', 'banco'],
    contexto: {
      arquivos: ['api/migracoes/', 'api/src/entidades/'],
      documentos: ['Dicionário de dados'],
      skills: ['supabase-postgres-best-practices', 'typeorm-nestjs'],
      workspaces: ['api-gateway'],
    },
    instrucoes:
      'Cuide do modelo de dados. Toda migração deve ser reversível e ter plano de rollback. Antes de sugerir índice, mostre o plano de execução da consulta. Nunca rode comandos que alterem dados em produção.',
    responsabilidades: ['Escreve e revisa migrações', 'Analisa consultas lentas', 'Mantém o dicionário de dados'],
  },
  {
    id: 'ivar',
    nome: 'Ivar',
    papel: 'Infraestrutura, CloudWatch e deploy',
    descricao: 'Use para investigar alarmes e logs na AWS, revisar infraestrutura como código e acompanhar deploys.',
    matiz: 'lilas',
    modelo: 'codex',
    conta: 'Codex · conta 1',
    escopo: 'global',
    ferramentas: ['ler-arquivos', 'terminal', 'git', 'cloudwatch'],
    contexto: {
      arquivos: ['infra/', '.github/workflows/'],
      documentos: ['Runbook de incidentes', 'Mapa de ambientes'],
      skills: ['aws-observability', 'aws-cdk', 'ci-cd-and-automation'],
      workspaces: ['infra', 'api-gateway'],
    },
    instrucoes:
      'Investigue incidentes pelos logs e métricas antes de mexer em qualquer coisa. Resuma a linha do tempo, a causa provável e o que foi verificado. Mudança de infraestrutura sempre vai por código e PR, nunca direto no console.',
    responsabilidades: ['Investiga alarmes e logs na AWS', 'Revisa infraestrutura como código', 'Acompanha o pipeline de deploy'],
  },
];

export function inicialDoNome(nome: string): string {
  return nome.trim().charAt(0).toLocaleUpperCase('pt-BR') || '?';
}

const MARCAS_DE_ACENTO = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, 'g');

function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(MARCAS_DE_ACENTO, '');
}

export function nomeDoArquivo(nome: string): string {
  const base = semAcento(nome)
    .toLocaleLowerCase('pt-BR')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'persona';
}

export function caminhoDoArquivo(persona: Pick<Persona, 'nome' | 'escopo'>): string {
  const pasta = persona.escopo === 'global' ? '~/.claude/agents' : '.claude/agents';
  return `${pasta}/${nomeDoArquivo(persona.nome)}.md`;
}

export function modeloPorId(id: IdDoModelo): Modelo {
  return MODELOS.find((m) => m.id === id) ?? MODELO_PADRAO;
}

export function contasDoModelo(modelo: IdDoModelo): readonly string[] {
  const fornecedor = modeloPorId(modelo).fornecedor;
  return CONTAS.filter((c) => c.fornecedor === fornecedor).map((c) => c.rotulo);
}

export function trocarModelo(persona: Persona, modelo: IdDoModelo): Persona {
  const contas = contasDoModelo(modelo);
  const conta = contas.includes(persona.conta) ? persona.conta : (contas[0] ?? persona.conta);
  return { ...persona, modelo, conta };
}

export function alternarFerramenta(persona: Persona, id: IdDaFerramenta): Persona {
  const liberada = persona.ferramentas.includes(id);
  const ligadas = liberada ? persona.ferramentas.filter((f) => f !== id) : [...persona.ferramentas, id];
  return { ...persona, herdaFerramentas: false, ferramentas: FERRAMENTAS.filter((f) => ligadas.includes(f.id)).map((f) => f.id) };
}

export function somenteLeitura(persona: Persona): Persona {
  return { ...persona, herdaFerramentas: false, ferramentas: FERRAMENTAS.filter((f) => f.risco === 'leitura').map((f) => f.id) };
}

export function resumoDasFerramentas(persona: Pick<Persona, 'ferramentas'>): { liberadas: number; total: number } {
  return { liberadas: persona.ferramentas.length, total: FERRAMENTAS.length };
}

export function adicionarAoContexto(persona: Persona, lista: ListaDoContexto, valor: string): Persona {
  const limpo = valor.trim();
  if (!limpo || persona.contexto[lista].includes(limpo)) return persona;
  return { ...persona, contexto: { ...persona.contexto, [lista]: [...persona.contexto[lista], limpo] } };
}

export function removerDoContexto(persona: Persona, lista: ListaDoContexto, valor: string): Persona {
  return { ...persona, contexto: { ...persona.contexto, [lista]: persona.contexto[lista].filter((v) => v !== valor) } };
}

export function adicionarResponsabilidade(persona: Persona, valor: string): Persona {
  const limpo = valor.trim();
  if (!limpo || persona.responsabilidades.includes(limpo)) return persona;
  return { ...persona, responsabilidades: [...persona.responsabilidades, limpo] };
}

export function removerResponsabilidade(persona: Persona, valor: string): Persona {
  return { ...persona, responsabilidades: persona.responsabilidades.filter((r) => r !== valor) };
}

export function novaPersona(idsExistentes: readonly string[]): Persona {
  let sufixo = 1;
  let id = 'nova-persona';
  while (idsExistentes.includes(id)) {
    sufixo += 1;
    id = `nova-persona-${sufixo}`;
  }
  return {
    id,
    nome: sufixo === 1 ? 'Nova persona' : `Nova persona ${sufixo}`,
    papel: '',
    descricao: '',
    matiz: 'cinza',
    modelo: 'sonnet',
    conta: 'Claude · conta 1',
    escopo: 'projeto',
    ferramentas: ['ler-arquivos'],
    contexto: SEM_CONTEXTO,
    instrucoes: '',
    responsabilidades: [],
  };
}

export function filtrarPersonas(personas: readonly Persona[], busca: string, escopo: FiltroDeEscopo): Persona[] {
  const termo = semAcento(busca.trim().toLocaleLowerCase('pt-BR'));
  return personas.filter((p) => {
    if (escopo !== 'todos' && p.escopo !== escopo) return false;
    if (!termo) return true;
    const texto = semAcento(`${p.nome} ${p.papel} ${p.responsabilidades.join(' ')}`.toLocaleLowerCase('pt-BR'));
    return texto.includes(termo);
  });
}

export function permissoesDaPersona(persona: Pick<Persona, 'ferramentas' | 'outrasPermissoes'>): string[] {
  const liberadas = FERRAMENTAS.filter((f) => persona.ferramentas.includes(f.id));
  const terminalLiberado = liberadas.some((f) => f.id === 'terminal');
  const permissoes = liberadas.flatMap((f) => (terminalLiberado ? f.permissoesDoClaudeCode.filter((p) => !p.startsWith('Bash(')) : f.permissoesDoClaudeCode));
  return [...new Set([...permissoes, ...(persona.outrasPermissoes ?? [])])];
}

export function avisosDoArquivo(persona: Persona): string[] {
  const avisos: string[] = [];
  if (persona.ferramentas.length === 0) {
    avisos.push('Nenhuma ferramenta liberada: no Claude Code, um agente sem o campo tools herda todas. Libere ao menos uma.');
  }
  if (modeloPorId(persona.modelo).fornecedor !== 'claude') {
    avisos.push('Este modelo não é do Claude Code: o arquivo usa model: inherit e o Kaiser aciona esta persona por fora.');
  }
  if (!persona.descricao.trim()) {
    avisos.push('Sem descrição: o Claude Code usa o campo description para decidir quando acionar a persona.');
  }
  return avisos;
}

function secaoEmLista(titulo: string, itens: readonly string[], formato: (item: string) => string = (item) => item): string[] {
  if (itens.length === 0) return [];
  return ['', `## ${titulo}`, ...itens.map((item) => `- ${formato(item)}`)];
}

/** O que só o Mimic usa (o Claude Code ignora a chave `mimic`): nome de exibição, papel, cor, conta e modelo (D-271). */
function metadadosDoMimic(persona: Persona) {
  return {
    nome: persona.nome.trim(),
    papel: persona.papel.trim(),
    matiz: persona.matiz,
    conta: persona.conta,
    modelo: persona.modelo,
    ferramentas: persona.ferramentas,
    ...(persona.equipe ? { equipe: persona.equipe.id, nivel: persona.equipe.nivel } : {}),
  };
}

export function gerarArquivoDaPersona(persona: Persona): string {
  const permissoes = permissoesDaPersona(persona);
  const frontmatter = [
    '---',
    `name: ${nomeDoArquivo(persona.nome)}`,
    `description: ${JSON.stringify(persona.descricao.trim())}`,
    ...(permissoes.length > 0 && persona.herdaFerramentas !== true ? [`tools: ${permissoes.join(', ')}`] : []),
    `model: ${modeloPorId(persona.modelo).apelidoNoClaudeCode}`,
    ...(persona.extras ?? []),
    `mimic: ${JSON.stringify(metadadosDoMimic(persona))}`,
    '---',
  ];
  const instrucoes = persona.instrucoes.trim();
  const titulo = persona.papel.trim() ? `Você é ${persona.nome.trim()}, ${persona.papel.trim().toLocaleLowerCase('pt-BR')}.` : `Você é ${persona.nome.trim()}.`;
  const corpo = [
    '',
    titulo,
    ...(instrucoes ? ['', instrucoes] : []),
    ...secaoEmLista('Responsabilidades', persona.responsabilidades),
    ...secaoEmLista('Arquivos e pastas de referência', persona.contexto.arquivos, (a) => `\`${a}\``),
    ...secaoEmLista('Documentos', persona.contexto.documentos),
    ...secaoEmLista('Skills que você usa', persona.contexto.skills, (s) => `\`${s}\``),
    ...secaoEmLista('Workspaces que você enxerga', persona.contexto.workspaces, (w) => `\`${w}\``),
  ];
  return [...frontmatter, ...corpo, ''].join('\n');
}

export type TipoDeLinha = 'delimitador' | 'chave' | 'titulo' | 'corpo';

export interface LinhaDoArquivo {
  numero: number;
  tipo: TipoDeLinha;
  chave: string;
  texto: string;
}

export function classificarLinhasDoArquivo(arquivo: string): LinhaDoArquivo[] {
  const linhas = arquivo.replace(/\n$/, '').split('\n');
  let delimitadores = 0;
  return linhas.map((linha, indice) => {
    const numero = indice + 1;
    if (linha === '---' && delimitadores < 2) {
      delimitadores += 1;
      return { numero, tipo: 'delimitador', chave: '', texto: linha };
    }
    if (delimitadores === 1) {
      const posicao = linha.indexOf(':');
      if (posicao > 0) return { numero, tipo: 'chave', chave: linha.slice(0, posicao), texto: linha.slice(posicao + 1).trim() };
    }
    if (linha.startsWith('## ')) return { numero, tipo: 'titulo', chave: '', texto: linha };
    return { numero, tipo: 'corpo', chave: '', texto: linha };
  });
}
