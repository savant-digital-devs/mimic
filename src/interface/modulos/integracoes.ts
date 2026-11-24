// Protótipo de interface (D-251, D-253): catálogo de integrações nativas, servidores MCP e peças do Kaiser, só com dados de
// exemplo. Nenhuma conexão real.

export type TipoDeIntegracao = 'nativa' | 'mcp' | 'kaiser';
export type EstadoDaIntegracao = 'conectada' | 'disponivel' | 'requer' | 'erro';
export type Categoria = 'kaiser' | 'nuvem' | 'codigo' | 'dados' | 'observabilidade' | 'trabalho' | 'ia' | 'ferramentas';
/** Matiz do monograma (classe CSS; a política de conteúdo não aceita estilo em linha). */
export type Matiz = 'kaiser' | 'ceu' | 'lilas' | 'menta' | 'ambar' | 'rosa' | 'turquesa' | 'limao' | 'cinza';

export interface Integracao {
  id: string;
  nome: string;
  sigla: string;
  matiz: Matiz;
  tipo: TipoDeIntegracao;
  categoria: Categoria;
  estado: EstadoDaIntegracao;
  descricao: string;
  /** Linha curta no pé do cartão (como conecta, quantas ferramentas, conta). */
  detalhe: string;
  /** Quem usa a integração (agentes que recebem o servidor MCP, por exemplo). */
  usadoPor?: readonly string[];
  /** Em destaque no topo ("recomendado para o Kaiser"). */
  destaque?: boolean;
}

export const CATEGORIAS: ReadonlyArray<{ id: Categoria; rotulo: string }> = [
  { id: 'kaiser', rotulo: 'Kaiser' },
  { id: 'ia', rotulo: 'Agentes e modelos' },
  { id: 'codigo', rotulo: 'Código e revisão' },
  { id: 'nuvem', rotulo: 'Nuvem' },
  { id: 'dados', rotulo: 'Bancos e dados' },
  { id: 'observabilidade', rotulo: 'Observabilidade' },
  { id: 'trabalho', rotulo: 'Tarefas e comunicação' },
  { id: 'ferramentas', rotulo: 'Ferramentas para agentes' },
];

export const INTEGRACOES: readonly Integracao[] = [
  // Kaiser
  { id: 'kaiser', nome: 'Kaiser', sigla: 'K', matiz: 'kaiser', tipo: 'kaiser', categoria: 'kaiser', estado: 'conectada', descricao: 'Agentes, skills, regras e hooks do Kaiser disponíveis em toda sessão aberta pelo Mimic.', detalhe: '11 agentes · 15 skills · 4 hooks', destaque: true },
  { id: 'kaiser-memoria', nome: 'Memória do Kaiser', sigla: 'Me', matiz: 'kaiser', tipo: 'mcp', categoria: 'kaiser', estado: 'conectada', descricao: 'Busca e grava na memória do Kaiser (decisões, reviews, contexto de tasks) como servidor MCP.', detalhe: 'stdio · 6 ferramentas', usadoPor: ['Claude Code', 'Codex'], destaque: true },
  { id: 'kaiser-hooks', nome: 'Estado das sessões', sigla: 'Hk', matiz: 'kaiser', tipo: 'kaiser', categoria: 'kaiser', estado: 'requer', descricao: 'Hooks que avisam o Mimic quando um agente está trabalhando, aguarda você ou terminou.', detalhe: 'Instala hooks no Claude Code', destaque: true },
  { id: 'kaiser-painel', nome: 'Painel Tervore', sigla: 'Tv', matiz: 'kaiser', tipo: 'kaiser', categoria: 'kaiser', estado: 'disponivel', descricao: 'Mostra no Mimic as abas do painel web do Kaiser: reviews, memória, equipe.', detalhe: 'Lê os arquivos do Kaiser' },
  { id: 'kaiser-cswap', nome: 'Troca de contas (cswap)', sigla: 'Cs', matiz: 'kaiser', tipo: 'kaiser', categoria: 'kaiser', estado: 'conectada', descricao: 'Troca a conta do Claude quando o limite acaba e mostra o uso de cada uma.', detalhe: '3 contas · 62% da semana' },
  { id: 'kaiser-revisor', nome: 'Revisor do Kaiser', sigla: 'Rv', matiz: 'kaiser', tipo: 'kaiser', categoria: 'kaiser', estado: 'conectada', descricao: 'Review em duas passadas da branch ou da PR, com achados por arquivo e linha.', detalhe: 'Usado em Code review' },
  { id: 'kaiser-refino', nome: 'Refinamento de tasks', sigla: 'Rf', matiz: 'kaiser', tipo: 'kaiser', categoria: 'kaiser', estado: 'disponivel', descricao: 'Lê a task do ClickUp, levanta dúvidas e escreve critérios de aceite.', detalhe: 'Precisa do ClickUp' },
  { id: 'kaiser-banco', nome: 'Banco do Kaiser', sigla: 'Bd', matiz: 'kaiser', tipo: 'kaiser', categoria: 'kaiser', estado: 'requer', descricao: 'Consultas de leitura nos bancos de homologação pelas skills do Kaiser.', detalhe: 'Requer Google Cloud CLI' },

  // Agentes e modelos
  { id: 'claude-code', nome: 'Claude Code', sigla: 'CC', matiz: 'ambar', tipo: 'nativa', categoria: 'ia', estado: 'conectada', descricao: 'Sessões do Claude Code nos terminais, com estado e notificação.', detalhe: 'v2.1 · 3 contas' },
  { id: 'codex', nome: 'Codex', sigla: 'Cx', matiz: 'cinza', tipo: 'nativa', categoria: 'ia', estado: 'conectada', descricao: 'Sessões do Codex CLI nos terminais.', detalhe: 'v0.98 · 1 conta' },
  { id: 'gemini', nome: 'Gemini CLI', sigla: 'Ge', matiz: 'ceu', tipo: 'nativa', categoria: 'ia', estado: 'disponivel', descricao: 'Terceiro agente para comparar respostas e dividir trabalho.', detalhe: 'Não instalado' },
  { id: 'ollama', nome: 'Ollama', sigla: 'Ol', matiz: 'cinza', tipo: 'nativa', categoria: 'ia', estado: 'disponivel', descricao: 'Modelos locais para perguntas rápidas sem gastar limite.', detalhe: 'localhost · sem rede externa' },

  // Código e revisão
  { id: 'git', nome: 'Git', sigla: 'Gt', matiz: 'ambar', tipo: 'nativa', categoria: 'codigo', estado: 'conectada', descricao: 'Branch, alterações, commit, pull e push direto da barra de status.', detalhe: 'git do sistema · sem shell', destaque: true },
  { id: 'github', nome: 'GitHub', sigla: 'GH', matiz: 'lilas', tipo: 'nativa', categoria: 'codigo', estado: 'conectada', descricao: 'PRs, checks e reviews pela CLI gh, sem o Mimic guardar token.', detalhe: 'gh · conta pessoal e da empresa', destaque: true },
  { id: 'github-actions', nome: 'GitHub Actions', sigla: 'GA', matiz: 'lilas', tipo: 'nativa', categoria: 'codigo', estado: 'conectada', descricao: 'Execuções da branch atual, logs do job que falhou e rodar de novo.', detalhe: 'gh · só leitura' },
  { id: 'coderabbit', nome: 'CodeRabbit', sigla: 'CR', matiz: 'ambar', tipo: 'nativa', categoria: 'codigo', estado: 'disponivel', descricao: 'Segunda opinião automática nas PRs, ao lado do revisor do Kaiser.', detalhe: 'Conta da organização' },
  { id: 'sonar', nome: 'SonarQube', sigla: 'Sq', matiz: 'ceu', tipo: 'nativa', categoria: 'codigo', estado: 'disponivel', descricao: 'Qualidade e cobertura da branch no painel de Code review.', detalhe: 'Token do projeto' },
  { id: 'semgrep', nome: 'Semgrep', sigla: 'Sg', matiz: 'menta', tipo: 'nativa', categoria: 'codigo', estado: 'disponivel', descricao: 'Varredura de segurança local antes de abrir a PR.', detalhe: 'CLI local' },
  { id: 'bitbucket', nome: 'Bitbucket', sigla: 'Bb', matiz: 'ceu', tipo: 'nativa', categoria: 'codigo', estado: 'disponivel', descricao: 'Pull requests e pipelines do Bitbucket Cloud.', detalhe: 'Token de app' },
  { id: 'vercel', nome: 'Vercel', sigla: 'Vc', matiz: 'cinza', tipo: 'nativa', categoria: 'codigo', estado: 'disponivel', descricao: 'Links de prévia por PR, que viram link efêmero para testar fluxo.', detalhe: 'vercel CLI' },
  { id: 'gitlab', nome: 'GitLab', sigla: 'GL', matiz: 'kaiser', tipo: 'nativa', categoria: 'codigo', estado: 'disponivel', descricao: 'Merge requests e pipelines para repositórios fora do GitHub.', detalhe: 'glab CLI' },

  // Nuvem
  { id: 'gcp', nome: 'Google Cloud', sigla: 'GC', matiz: 'ceu', tipo: 'nativa', categoria: 'nuvem', estado: 'requer', descricao: 'Base para Cloud SQL, Storage, Cloud Run e Logging, pelas credenciais do gcloud.', detalhe: 'Requer Google Cloud CLI', destaque: true },
  { id: 'cloud-sql', nome: 'Cloud SQL', sigla: 'SQ', matiz: 'ceu', tipo: 'nativa', categoria: 'nuvem', estado: 'requer', descricao: 'Consultas de leitura com resultado em aba, mascaramento de CPF e confirmação em produção.', detalhe: 'Depende de Google Cloud' },
  { id: 'gcs', nome: 'Cloud Storage', sigla: 'GS', matiz: 'ceu', tipo: 'nativa', categoria: 'nuvem', estado: 'requer', descricao: 'Links assinados com prazo para arquivos de exportação.', detalhe: 'Depende de Google Cloud' },
  { id: 'cloud-run', nome: 'Cloud Run', sigla: 'Ru', matiz: 'ceu', tipo: 'nativa', categoria: 'nuvem', estado: 'requer', descricao: 'Revisões, previews por tag e proxy local para serviços privados.', detalhe: 'Depende de Google Cloud' },
  { id: 'gcp-logging', nome: 'Cloud Logging', sigla: 'Lg', matiz: 'ceu', tipo: 'nativa', categoria: 'nuvem', estado: 'requer', descricao: 'Busca de logs dos serviços do projeto com filtro salvo.', detalhe: 'Depende de Google Cloud' },
  { id: 'aws', nome: 'AWS', sigla: 'AW', matiz: 'ambar', tipo: 'nativa', categoria: 'nuvem', estado: 'requer', descricao: 'Perfis SSO do AWS CLI para CloudWatch, S3 e Lambda.', detalhe: 'Requer AWS CLI', destaque: true },
  { id: 'cloudwatch', nome: 'CloudWatch', sigla: 'CW', matiz: 'ambar', tipo: 'nativa', categoria: 'nuvem', estado: 'requer', descricao: 'Grupos de log, Logs Insights com estimativa de custo, Live Tail e alarmes.', detalhe: 'Depende de AWS' },
  { id: 's3', nome: 'S3', sigla: 'S3', matiz: 'ambar', tipo: 'nativa', categoria: 'nuvem', estado: 'requer', descricao: 'Links pré-assinados com prazo e navegação nos buckets.', detalhe: 'Depende de AWS' },
  { id: 'lambda', nome: 'Lambda', sigla: 'λ', matiz: 'ambar', tipo: 'nativa', categoria: 'nuvem', estado: 'requer', descricao: 'Funções, versões e os últimos erros de cada uma.', detalhe: 'Depende de AWS' },
  { id: 'segredos', nome: 'Secret Manager', sigla: 'Se', matiz: 'cinza', tipo: 'nativa', categoria: 'nuvem', estado: 'disponivel', descricao: 'Lista nomes e versões dos segredos. Nunca mostra o valor.', detalhe: 'GCP e AWS' },

  // Bancos e dados
  { id: 'postgres', nome: 'PostgreSQL', sigla: 'Pg', matiz: 'ceu', tipo: 'nativa', categoria: 'dados', estado: 'disponivel', descricao: 'Conexão direta a bancos locais e de homologação, só leitura por padrão.', detalhe: 'Usuário com SELECT' },
  { id: 'bigquery', nome: 'BigQuery', sigla: 'BQ', matiz: 'ceu', tipo: 'nativa', categoria: 'dados', estado: 'requer', descricao: 'Consultas com teto de bytes e estimativa antes de rodar.', detalhe: 'Depende de Google Cloud' },
  { id: 'mysql', nome: 'MySQL', sigla: 'My', matiz: 'turquesa', tipo: 'nativa', categoria: 'dados', estado: 'disponivel', descricao: 'Conexão local ou externa e consultas direto da IDE.', detalhe: 'Liga o módulo Banco de dados' },
  { id: 'mongodb', nome: 'MongoDB', sigla: 'Mg', matiz: 'menta', tipo: 'nativa', categoria: 'dados', estado: 'disponivel', descricao: 'Coleções, documentos e agregações, com o Kaiser escrevendo a consulta.', detalhe: 'Liga o módulo Banco de dados' },
  { id: 'supabase', nome: 'Supabase', sigla: 'Sb', matiz: 'menta', tipo: 'nativa', categoria: 'dados', estado: 'disponivel', descricao: 'Postgres gerenciado, auth e storage do projeto.', detalhe: 'URL e chave do projeto' },
  { id: 'redis', nome: 'Redis', sigla: 'Rd', matiz: 'rosa', tipo: 'nativa', categoria: 'dados', estado: 'disponivel', descricao: 'Chaves, TTL e filas de um Redis local ou de homologação.', detalhe: 'Conexão local' },
  { id: 'metabase', nome: 'Metabase', sigla: 'Mb', matiz: 'ceu', tipo: 'nativa', categoria: 'dados', estado: 'disponivel', descricao: 'Abre perguntas salvas do Metabase ligadas ao projeto.', detalhe: 'Link e token' },

  // Observabilidade
  { id: 'sentry', nome: 'Sentry', sigla: 'Sn', matiz: 'lilas', tipo: 'nativa', categoria: 'observabilidade', estado: 'disponivel', descricao: 'Erros novos da release atual com o arquivo e a linha abertos no editor.', detalhe: 'Token da organização' },
  { id: 'datadog', nome: 'Datadog', sigla: 'Dd', matiz: 'lilas', tipo: 'nativa', categoria: 'observabilidade', estado: 'disponivel', descricao: 'Monitores e logs do serviço do projeto.', detalhe: 'Chave de API' },
  { id: 'grafana', nome: 'Grafana', sigla: 'Gf', matiz: 'ambar', tipo: 'nativa', categoria: 'observabilidade', estado: 'disponivel', descricao: 'Painéis fixados por projeto, abertos numa aba.', detalhe: 'Token de serviço' },
  { id: 'pagerduty', nome: 'PagerDuty', sigla: 'PD', matiz: 'menta', tipo: 'nativa', categoria: 'observabilidade', estado: 'disponivel', descricao: 'Incidentes abertos e plantão da semana na barra de status.', detalhe: 'Token de leitura' },

  // Tarefas e comunicação
  { id: 'clickup', nome: 'ClickUp', sigla: 'CU', matiz: 'rosa', tipo: 'nativa', categoria: 'trabalho', estado: 'conectada', descricao: 'Task da branch no painel de contexto, minhas tasks e lançamento de horas.', detalhe: 'Token no cofre do Windows', destaque: true },
  { id: 'slack', nome: 'Slack', sigla: 'Sl', matiz: 'lilas', tipo: 'nativa', categoria: 'trabalho', estado: 'disponivel', descricao: 'Avisa no canal quando a PR abre ou o agente termina; menções no Mimic.', detalhe: 'App do workspace' },
  { id: 'calendar', nome: 'Google Agenda', sigla: 'Ag', matiz: 'ceu', tipo: 'nativa', categoria: 'trabalho', estado: 'disponivel', descricao: 'Próxima reunião na barra de status e bloqueio de foco.', detalhe: 'Conta Google' },
  { id: 'gmail', nome: 'Gmail', sigla: 'Gm', matiz: 'kaiser', tipo: 'nativa', categoria: 'trabalho', estado: 'disponivel', descricao: 'Resumo dos e-mails de deploy e alertas no módulo de automações.', detalhe: 'Conta Google' },
  { id: 'notion', nome: 'Notion', sigla: 'N', matiz: 'cinza', tipo: 'nativa', categoria: 'trabalho', estado: 'disponivel', descricao: 'Documentação do time ligada à task e à PR.', detalhe: 'Integração interna' },
  { id: 'drive', nome: 'Google Drive', sigla: 'Dr', matiz: 'menta', tipo: 'nativa', categoria: 'trabalho', estado: 'disponivel', descricao: 'Specs e planilhas ligadas ao projeto.', detalhe: 'Conta Google' },
  { id: 'jira', nome: 'Jira', sigla: 'Ji', matiz: 'ceu', tipo: 'nativa', categoria: 'trabalho', estado: 'disponivel', descricao: 'Issues ligadas à branch, como as tasks do ClickUp.', detalhe: 'Token de API' },
  { id: 'linear', nome: 'Linear', sigla: 'Li', matiz: 'lilas', tipo: 'nativa', categoria: 'trabalho', estado: 'disponivel', descricao: 'Issues e ciclos, com o Kaiser abrindo a branch certa.', detalhe: 'Token de API' },
  { id: 'teams', nome: 'Microsoft Teams', sigla: 'Tm', matiz: 'lilas', tipo: 'nativa', categoria: 'trabalho', estado: 'disponivel', descricao: 'Avisa no canal quando uma automação termina ou precisa de você.', detalhe: 'Webhook do canal' },
  { id: 'figma', nome: 'Figma', sigla: 'Fg', matiz: 'rosa', tipo: 'nativa', categoria: 'trabalho', estado: 'disponivel', descricao: 'Telas da task abertas ao lado do código.', detalhe: 'Token pessoal' },

  // Ferramentas para agentes (servidores MCP)
  { id: 'mcp-playwright', nome: 'Playwright', sigla: 'Pw', matiz: 'menta', tipo: 'mcp', categoria: 'ferramentas', estado: 'conectada', descricao: 'O agente abre o navegador, clica e tira print para conferir a tela.', detalhe: 'stdio · 21 ferramentas', usadoPor: ['Claude Code'] },
  { id: 'mcp-context7', nome: 'Context7', sigla: 'C7', matiz: 'turquesa', tipo: 'mcp', categoria: 'ferramentas', estado: 'conectada', descricao: 'Documentação atualizada das bibliotecas do projeto para o agente.', detalhe: 'http · 2 ferramentas', usadoPor: ['Claude Code', 'Codex'] },
  { id: 'mcp-github', nome: 'GitHub MCP', sigla: 'GH', matiz: 'lilas', tipo: 'mcp', categoria: 'ferramentas', estado: 'erro', descricao: 'Issues, PRs e código de outros repositórios para o agente.', detalhe: 'Token expirado', usadoPor: ['Claude Code'] },
  { id: 'mcp-postgres', nome: 'Postgres MCP', sigla: 'Pg', matiz: 'ceu', tipo: 'mcp', categoria: 'ferramentas', estado: 'disponivel', descricao: 'O agente consulta o banco de homologação em modo só leitura.', detalhe: 'stdio · somente SELECT' },
  { id: 'mcp-chrome', nome: 'Chrome DevTools', sigla: 'Ch', matiz: 'ambar', tipo: 'mcp', categoria: 'ferramentas', estado: 'disponivel', descricao: 'Console, rede e desempenho da página para depurar com o agente.', detalhe: 'stdio · 26 ferramentas' },
  { id: 'mcp-clickup', nome: 'ClickUp MCP', sigla: 'CU', matiz: 'rosa', tipo: 'mcp', categoria: 'ferramentas', estado: 'conectada', descricao: 'O agente lê a task, comenta e atualiza o estado (com confirmação do Kaiser).', detalhe: 'http · 40 ferramentas', usadoPor: ['Claude Code'] },
  { id: 'mcp-sentry', nome: 'Sentry MCP', sigla: 'Sn', matiz: 'lilas', tipo: 'mcp', categoria: 'ferramentas', estado: 'disponivel', descricao: 'O agente investiga o erro com stack trace e eventos.', detalhe: 'http · OAuth' },
  { id: 'mcp-figma', nome: 'Figma MCP', sigla: 'Fg', matiz: 'rosa', tipo: 'mcp', categoria: 'ferramentas', estado: 'conectada', descricao: 'O agente lê o design e gera a tela a partir dele.', detalhe: 'http · 12 ferramentas', usadoPor: ['Claude Code'] },
  { id: 'mcp-gcp', nome: 'Google Cloud MCP', sigla: 'GC', matiz: 'ceu', tipo: 'mcp', categoria: 'ferramentas', estado: 'requer', descricao: 'Logs, Cloud Run e banco para o agente, com as permissões do gcloud.', detalhe: 'Requer Google Cloud CLI' },
  { id: 'mcp-aws', nome: 'AWS MCP', sigla: 'AW', matiz: 'ambar', tipo: 'mcp', categoria: 'ferramentas', estado: 'requer', descricao: 'CloudWatch e documentação da AWS para o agente.', detalhe: 'Requer AWS CLI' },
  { id: 'mcp-docker', nome: 'Docker', sigla: 'Dk', matiz: 'ceu', tipo: 'mcp', categoria: 'ferramentas', estado: 'disponivel', descricao: 'Contêineres locais: subir, ver logs e parar.', detalhe: 'stdio · Docker Desktop' },
  { id: 'playwright', nome: 'Playwright', sigla: 'Pw', matiz: 'menta', tipo: 'nativa', categoria: 'ferramentas', estado: 'conectada', descricao: 'Testa fluxos de front pela skill testar-fluxo: local ou num link efêmero.', detalhe: 'Usado por Floki e pelo Kaiser', destaque: true },
  { id: 'mcp-filesystem', nome: 'Arquivos fora do projeto', sigla: 'Fs', matiz: 'cinza', tipo: 'mcp', categoria: 'ferramentas', estado: 'disponivel', descricao: 'Pastas extras liberadas para o agente ler, uma por uma.', detalhe: 'stdio · lista de pastas' },
];

export type Filtro = 'todas' | 'conectadas' | 'disponiveis' | 'problema' | TipoDeIntegracao | Categoria;

/** O filtro escolhido no painel lateral, lido pela tela principal. */
function criarFiltro() {
  let atual: Filtro = 'todas';
  const ouvintes = new Set<() => void>();
  return {
    obter: (): Filtro => atual,
    assinar: (ouvinte: () => void) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    definir: (novo: Filtro) => {
      if (novo === atual) return;
      atual = novo;
      ouvintes.forEach((o) => o());
    },
  };
}

export const filtroDeIntegracoes = criarFiltro();

export function passaNoFiltro(item: Integracao, filtro: Filtro): boolean {
  switch (filtro) {
    case 'todas':
      return true;
    case 'conectadas':
      return item.estado === 'conectada';
    case 'disponiveis':
      return item.estado === 'disponivel' || item.estado === 'requer';
    case 'problema':
      return item.estado === 'erro';
    case 'nativa':
    case 'mcp':
    case 'kaiser':
      return item.tipo === filtro;
    default:
      return item.categoria === filtro;
  }
}
