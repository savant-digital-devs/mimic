export type NivelDeLog = 'ERROR' | 'WARN' | 'INFO';
export type IdDoIntervalo = '15m' | '1h' | '24h';
export type EstadoDoAlarme = 'ALARM' | 'OK' | 'INSUFFICIENT_DATA';

export interface Intervalo {
  id: IdDoIntervalo;
  rotulo: string;
  minutos: number;
}

export interface GrupoDeLogs {
  nome: string;
  retencaoDias: number | null;
  armazenadoMb: number;
}

export interface EventoDeLog {
  id: number;
  grupo: string;
  minutosAtras: number;
  nivel: NivelDeLog;
  fluxo: string;
  mensagem: string;
}

export interface Alarme {
  id: string;
  nome: string;
  estado: EstadoDoAlarme;
  metrica: string;
  limite: string;
  valorAtual: string;
  desdeMinutos: number;
  grupo: string | null;
}

export type CelulaDeEstatistica = string | number;

export type ResultadoDoInsights =
  | { tipo: 'eventos'; eventos: readonly EventoDeLog[]; varridos: number }
  | { tipo: 'estatisticas'; colunas: readonly string[]; linhas: ReadonlyArray<Readonly<Record<string, CelulaDeEstatistica>>>; varridos: number }
  | { tipo: 'erro'; mensagem: string };

export type ExecucaoDoInsights = { fase: 'ocioso' } | { fase: 'carregando' } | { fase: 'pronto'; resultado: ResultadoDoInsights };

export const INTERVALOS: readonly Intervalo[] = [
  { id: '15m', rotulo: '15 min', minutos: 15 },
  { id: '1h', rotulo: '1 h', minutos: 60 },
  { id: '24h', rotulo: '24 h', minutos: 1440 },
];

export const NIVEIS: readonly NivelDeLog[] = ['ERROR', 'WARN', 'INFO'];

export const ROTULO_DO_ALARME: Record<EstadoDoAlarme, string> = {
  ALARM: 'Em alarme',
  OK: 'Normal',
  INSUFFICIENT_DATA: 'Sem dados',
};

export const CONSULTA_PADRAO = 'fields @timestamp, @message\n| filter nivel = "ERROR"\n| sort @timestamp desc\n| limit 20';

export const LIMITE_PADRAO_DO_INSIGHTS = 50;
export const LIMITE_MAXIMO_DO_INSIGHTS = 200;

export const GRUPOS_DE_LOGS: readonly GrupoDeLogs[] = [
  { nome: '/aws/lambda/pagamentos-api', retencaoDias: 30, armazenadoMb: 412 },
  { nome: '/ecs/mimic-api', retencaoDias: 14, armazenadoMb: 1280 },
  { nome: '/aws/rds/instance/loja-prod/postgresql', retencaoDias: 90, armazenadoMb: 3560 },
  { nome: '/aws/apigateway/loja-http', retencaoDias: 7, armazenadoMb: 96 },
];

type Entrada = readonly [minutosAtras: number, nivel: NivelDeLog, fluxo: string, mensagem: string];

const ENTRADAS: Readonly<Record<string, readonly Entrada[]>> = {
  '/aws/lambda/pagamentos-api': [
    [1, 'ERROR', '2026/11/24/[$LATEST]a91c', 'Timeout ao chamar o provedor de cartão: 3000 ms excedidos (pedido 1007)'],
    [3, 'ERROR', '2026/11/24/[$LATEST]a91c', 'Timeout ao chamar o provedor de cartão: 3000 ms excedidos (pedido 1004)'],
    [4, 'WARN', '2026/11/24/[$LATEST]b72e', 'Nova tentativa 2 de 3 para o provedor de cartão'],
    [7, 'INFO', '2026/11/24/[$LATEST]b72e', 'Pagamento aprovado: pedido 1002, valor 124.60'],
    [9, 'ERROR', '2026/11/24/[$LATEST]a91c', 'Falha ao gravar a transação: connection refused (loja-prod:5432)'],
    [12, 'WARN', '2026/11/24/[$LATEST]c03d', 'Latência acima de 2 s na chamada ao antifraude'],
    [18, 'INFO', '2026/11/24/[$LATEST]c03d', 'Pagamento aprovado: pedido 1001, valor 49.90'],
    [33, 'ERROR', '2026/11/24/[$LATEST]a91c', 'Timeout ao chamar o provedor de cartão: 3000 ms excedidos (pedido 0998)'],
    [47, 'INFO', '2026/11/24/[$LATEST]d54f', 'Estorno concluído: pedido 0991'],
    [95, 'WARN', '2026/11/24/[$LATEST]d54f', 'Fila de conciliação com 120 mensagens pendentes'],
    [310, 'INFO', '2026/11/24/[$LATEST]e18a', 'Cold start de 812 ms'],
    [870, 'ERROR', '2026/11/23/[$LATEST]f77b', 'Assinatura do webhook inválida: origem não reconhecida'],
  ],
  '/ecs/mimic-api': [
    [2, 'INFO', 'api/mimic-api/7f3a', 'GET /v1/projetos 200 41 ms'],
    [2, 'INFO', 'api/mimic-api/7f3a', 'POST /v1/sessoes 201 88 ms'],
    [6, 'WARN', 'api/mimic-api/91bc', 'Uso de memória em 82 % do limite da tarefa'],
    [11, 'ERROR', 'api/mimic-api/91bc', 'Unhandled rejection: ECONNRESET ao falar com o serviço de agentes'],
    [14, 'INFO', 'api/mimic-api/7f3a', 'GET /v1/agentes 200 37 ms'],
    [25, 'WARN', 'api/mimic-api/91bc', 'Resposta lenta em /v1/revisoes: 1840 ms'],
    [41, 'ERROR', 'api/mimic-api/4d2e', 'Erro ao validar o token: jwt expired'],
    [58, 'INFO', 'api/mimic-api/4d2e', 'Health check ok'],
    [180, 'WARN', 'api/mimic-api/91bc', 'Tarefa reiniciada pelo orquestrador (OOMKilled)'],
    [600, 'INFO', 'api/mimic-api/7f3a', 'Deploy 2026.11.23 concluído'],
  ],
  '/aws/rds/instance/loja-prod/postgresql': [
    [1, 'WARN', 'loja-prod.0', 'duration: 5120.331 ms statement: select * from pedidos where status = $1'],
    [5, 'ERROR', 'loja-prod.0', 'remaining connection slots are reserved for non-replication superuser connections'],
    [8, 'WARN', 'loja-prod.0', 'checkpoints are occurring too frequently (24 seconds apart)'],
    [13, 'ERROR', 'loja-prod.0', 'deadlock detected: processos 4121 e 4133 aguardam um pelo outro'],
    [22, 'INFO', 'loja-prod.0', 'automatic vacuum of table "public.pedidos" concluído'],
    [44, 'WARN', 'loja-prod.0', 'duration: 3877.002 ms statement: select count(*) from clientes'],
    [120, 'INFO', 'loja-prod.0', 'checkpoint complete: wrote 1450 buffers'],
    [700, 'ERROR', 'loja-prod.0', 'canceling statement due to statement timeout'],
  ],
  '/aws/apigateway/loja-http': [
    [1, 'INFO', 'prod/$default', '200 GET /produtos 54 ms'],
    [2, 'INFO', 'prod/$default', '200 GET /produtos/6 61 ms'],
    [5, 'WARN', 'prod/$default', '429 POST /pedidos: limite de requisições atingido'],
    [10, 'ERROR', 'prod/$default', '502 POST /pagamentos: integração retornou erro'],
    [16, 'ERROR', 'prod/$default', '504 POST /pagamentos: tempo de integração esgotado'],
    [39, 'INFO', 'prod/$default', '201 POST /pedidos 143 ms'],
    [250, 'WARN', 'prod/$default', '401 GET /clientes: token ausente'],
  ],
};

export const EVENTOS_DE_EXEMPLO: readonly EventoDeLog[] = Object.entries(ENTRADAS).flatMap(([grupo, entradas], g) =>
  entradas.map(([minutosAtras, nivel, fluxo, mensagem], i) => ({ id: (g + 1) * 100 + i, grupo, minutosAtras, nivel, fluxo, mensagem })),
);

export const ALARMES_DE_EXEMPLO: readonly Alarme[] = [
  { id: 'a1', nome: 'pagamentos-api-erros', estado: 'ALARM', metrica: 'Errors (soma, 5 min)', limite: '> 10', valorAtual: '37', desdeMinutos: 12, grupo: '/aws/lambda/pagamentos-api' },
  { id: 'a2', nome: 'loja-prod-cpu-alta', estado: 'ALARM', metrica: 'CPUUtilization (média, 5 min)', limite: '> 80 %', valorAtual: '91 %', desdeMinutos: 47, grupo: '/aws/rds/instance/loja-prod/postgresql' },
  { id: 'a3', nome: 'loja-http-5xx', estado: 'ALARM', metrica: '5xx (soma, 1 min)', limite: '>= 3', valorAtual: '5', desdeMinutos: 16, grupo: '/aws/apigateway/loja-http' },
  { id: 'a4', nome: 'mimic-api-memoria', estado: 'OK', metrica: 'MemoryUtilization (média, 5 min)', limite: '> 85 %', valorAtual: '82 %', desdeMinutos: 120, grupo: '/ecs/mimic-api' },
  { id: 'a5', nome: 'fila-conciliacao-atrasada', estado: 'INSUFFICIENT_DATA', metrica: 'ApproximateAgeOfOldestMessage', limite: '> 600 s', valorAtual: 'sem dados', desdeMinutos: 8, grupo: null },
];

export function intervaloPorId(id: IdDoIntervalo): Intervalo {
  return INTERVALOS.find((i) => i.id === id) ?? INTERVALOS[0]!;
}

export function eventosNoIntervalo(grupo: string, intervalo: IdDoIntervalo, eventos: readonly EventoDeLog[] = EVENTOS_DE_EXEMPLO): readonly EventoDeLog[] {
  const { minutos } = intervaloPorId(intervalo);
  return eventos.filter((e) => e.grupo === grupo && e.minutosAtras <= minutos);
}

export function contarPorNivel(eventos: readonly EventoDeLog[]): Record<NivelDeLog, number> {
  const contagem: Record<NivelDeLog, number> = { ERROR: 0, WARN: 0, INFO: 0 };
  for (const evento of eventos) contagem[evento.nivel] += 1;
  return contagem;
}

export function alarmesAtivos(alarmes: readonly Alarme[]): readonly Alarme[] {
  return alarmes.filter((a) => a.estado === 'ALARM').sort((a, b) => a.desdeMinutos - b.desdeMinutos);
}

export function formatarIdade(minutos: number): string {
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  if (minutos < 1440) {
    const resto = minutos % 60;
    return `há ${Math.floor(minutos / 60)} h${resto ? ` ${resto} min` : ''}`;
  }
  return `há ${Math.floor(minutos / 1440)} d`;
}

export function formatarRetencao(dias: number | null): string {
  return dias === null ? 'retenção sem fim' : `${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}

export function formatarTamanho(megabytes: number): string {
  return megabytes >= 1024 ? `${(megabytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB` : `${megabytes} MB`;
}

function dividirComandos(consulta: string): string[] {
  const comandos: string[] = [];
  let atual = '';
  let aspas = false;
  let regex = false;
  for (let i = 0; i < consulta.length; i++) {
    const c = consulta[i] ?? '';
    if (c === '"' && !regex) aspas = !aspas;
    else if (c === '/' && !aspas) {
      if (regex && consulta[i - 1] !== '\\') regex = false;
      else if (!regex && /(?:like|=~)\s*$/i.test(atual)) regex = true;
    }
    if (c === '|' && !aspas && !regex) {
      comandos.push(atual.trim());
      atual = '';
    } else {
      atual += c;
    }
  }
  comandos.push(atual.trim());
  return comandos.filter((c) => c !== '');
}

type Predicado = (evento: EventoDeLog) => boolean;

function lerFiltro(expressao: string): Predicado | string {
  const mensagem = /^@message\s+like\s+(?:\/((?:[^/\\]|\\.)*)\/[a-z]*|"([^"]*)")$/i.exec(expressao);
  if (mensagem) {
    const [, padrao, texto] = mensagem;
    if (padrao !== undefined) {
      try {
        const regex = new RegExp(padrao, 'i');
        return (e) => regex.test(e.mensagem);
      } catch {
        return `Expressão regular inválida: /${padrao}/.`;
      }
    }
    const procurado = (texto ?? '').toLowerCase();
    return (e) => e.mensagem.toLowerCase().includes(procurado);
  }
  const nivel = /^@?(?:nivel|level)\s*(=|!=)\s*"(\w+)"$/i.exec(expressao);
  if (nivel) {
    const igual = nivel[1] === '=';
    const valor = (nivel[2] ?? '').toUpperCase();
    return (e) => (e.nivel === valor) === igual;
  }
  return `Filtro não entendido: "${expressao}". Use @message like /texto/ ou nivel = "ERROR".`;
}

export function executarInsights(consulta: string, eventosDoGrupo: readonly EventoDeLog[]): ResultadoDoInsights {
  const comandos = dividirComandos(consulta);
  if (comandos.length === 0) return { tipo: 'erro', mensagem: 'Escreva uma consulta antes de executar.' };

  let eventos: readonly EventoDeLog[] = eventosDoGrupo;
  let sentido: 'asc' | 'desc' = 'desc';
  let limite = LIMITE_PADRAO_DO_INSIGHTS;
  let agrupar: 'nivel' | 'fluxo' | null = null;
  let colunaDoAgrupamento = 'nivel';

  for (const comando of comandos) {
    const nome = comando.split(/\s+/)[0] ?? '';
    const argumentos = comando.slice(nome.length).trim();
    switch (nome.toLowerCase()) {
      case 'fields':
        if (!argumentos) return { tipo: 'erro', mensagem: 'O comando fields precisa de ao menos um campo, como @timestamp ou @message.' };
        break;
      case 'filter': {
        const filtro = lerFiltro(argumentos);
        if (typeof filtro === 'string') return { tipo: 'erro', mensagem: filtro };
        eventos = eventos.filter(filtro);
        break;
      }
      case 'sort': {
        const lido = /^@timestamp(?:\s+(asc|desc))?$/i.exec(argumentos);
        if (!lido) return { tipo: 'erro', mensagem: 'A prévia ordena apenas por @timestamp: sort @timestamp asc|desc.' };
        sentido = (lido[1]?.toLowerCase() as 'asc' | 'desc' | undefined) ?? 'asc';
        break;
      }
      case 'limit': {
        if (!/^\d+$/.test(argumentos)) return { tipo: 'erro', mensagem: 'O comando limit precisa de um número, como limit 20.' };
        limite = Math.min(Number(argumentos), LIMITE_MAXIMO_DO_INSIGHTS);
        break;
      }
      case 'stats': {
        const lido = /^count\(\s*\*\s*\)\s+by\s+@?(nivel|level|@logStream)$/i.exec(argumentos);
        if (!lido) return { tipo: 'erro', mensagem: 'A prévia entende stats count(*) by nivel (ou by @logStream).' };
        const campo = (lido[1] ?? '').toLowerCase();
        agrupar = campo === 'nivel' || campo === 'level' ? 'nivel' : 'fluxo';
        colunaDoAgrupamento = agrupar === 'fluxo' ? '@logStream' : 'nivel';
        break;
      }
      default:
        return { tipo: 'erro', mensagem: `O comando "${nome}" ainda não faz parte da prévia. Use fields, filter, sort, limit ou stats.` };
    }
  }

  if (agrupar !== null) {
    const contagem = new Map<string, number>();
    for (const evento of eventos) {
      const chave = agrupar === 'fluxo' ? evento.fluxo : evento.nivel;
      contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
    }
    const linhas = [...contagem.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([chave, total]) => ({ [colunaDoAgrupamento]: chave, 'count(*)': total }));
    return { tipo: 'estatisticas', colunas: [colunaDoAgrupamento, 'count(*)'], linhas: linhas.slice(0, limite), varridos: eventosDoGrupo.length };
  }

  const ordenados = [...eventos].sort((a, b) => (sentido === 'desc' ? a.minutosAtras - b.minutosAtras : b.minutosAtras - a.minutosAtras) || a.id - b.id);
  return { tipo: 'eventos', eventos: ordenados.slice(0, limite), varridos: eventosDoGrupo.length };
}

export function montarPedidoDeInvestigacao(grupo: string, intervalo: Intervalo, eventos: readonly EventoDeLog[], alarmes: readonly Alarme[]): string {
  const contagem = contarPorNivel(eventos);
  const relacionados = alarmesAtivos(alarmes).filter((a) => a.grupo === grupo);
  const partes = [
    `Investigue o grupo ${grupo} nos últimos ${intervalo.rotulo}: ${contagem.ERROR} erros, ${contagem.WARN} avisos e ${contagem.INFO} informações.`,
    relacionados.length > 0 ? `Alarmes ativos ligados a ele: ${relacionados.map((a) => a.nome).join(', ')}.` : 'Nenhum alarme ativo está ligado a este grupo.',
    'Aponte a causa provável, o primeiro erro da sequência e o que verificar antes de alterar qualquer coisa.',
  ];
  return partes.join(' ');
}

export function formatarHorario(agora: number, minutosAtras: number): string {
  const instante = new Date(agora - minutosAtras * 60_000);
  const hora = instante.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  if (minutosAtras < 600) return hora;
  return `${instante.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`;
}
