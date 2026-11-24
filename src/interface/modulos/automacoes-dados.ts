// Protótipo de interface: a tela de Automações, com dados de exemplo e só funções puras (nada de rede, nada de IPC).
//
// Modelo de uma automação:
//  - Gatilho: horário (recorrência + hora, ex.: dias úteis às 08:00), evento (PR aberta, PR recebeu resposta à minha
//    revisão, push na branch, alarme do CloudWatch, task do ClickUp mudou de status) ou manual.
//  - Escopo: um workspace (projeto) ou vários (modo compartilhado).
//  - Passos: em sequência; um passo com mais de uma persona pode rodar em paralelo. O Kaiser (agente master) orquestra.
//  - Saída: comentar na PR automaticamente, pedir a aprovação do dono antes, ou só avisar; mais a notificação no Mimic.
//  - Execuções: histórico com estado (ok, falhou, aguardando você), duração, custo estimado e a sessão da conversa.

export type PersonaId = 'kaiser' | 'ragnar' | 'lagertha' | 'rollo' | 'floki' | 'bjorn' | 'ivar';
export type MatizDaPersona = 'kaiser' | 'ceu' | 'lilas' | 'menta' | 'ambar' | 'rosa' | 'turquesa';

export interface Persona {
  id: PersonaId;
  nome: string;
  papel: string;
  sigla: string;
  matiz: MatizDaPersona;
}

export const PERSONAS: readonly Persona[] = [
  { id: 'kaiser', nome: 'Kaiser', papel: 'Agente master, orquestra as outras personas', sigla: 'K', matiz: 'kaiser' },
  { id: 'ragnar', nome: 'Ragnar', papel: 'Líder técnico', sigla: 'Ra', matiz: 'ceu' },
  { id: 'lagertha', nome: 'Lagertha', papel: 'Revisão de back-end e segurança', sigla: 'La', matiz: 'rosa' },
  { id: 'rollo', nome: 'Rollo', papel: 'Revisão de front-end', sigla: 'Ro', matiz: 'lilas' },
  { id: 'floki', nome: 'Floki', papel: 'QA e testes com Playwright', sigla: 'Fl', matiz: 'menta' },
  { id: 'bjorn', nome: 'Bjorn', papel: 'Dados e banco', sigla: 'Bj', matiz: 'ambar' },
  { id: 'ivar', nome: 'Ivar', papel: 'Infraestrutura e CloudWatch', sigla: 'Iv', matiz: 'turquesa' },
];

export function personaPorId(id: PersonaId): Persona {
  const encontrada = PERSONAS.find((p) => p.id === id);
  if (!encontrada) throw new Error(`Persona desconhecida: ${id}`);
  return encontrada;
}

export const WORKSPACES_DE_EXEMPLO: readonly string[] = ['mimic', 'salvador-app', 'geopay-front', 'advocacia-salomao'];

export type Recorrencia = 'uteis' | 'todos' | 'segunda' | 'sexta';
export type DiaDaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const DIAS_DA_RECORRENCIA: Record<Recorrencia, readonly DiaDaSemana[]> = {
  uteis: [1, 2, 3, 4, 5],
  todos: [0, 1, 2, 3, 4, 5, 6],
  segunda: [1],
  sexta: [5],
};
export const ROTULO_DA_RECORRENCIA: Record<Recorrencia, string> = {
  uteis: 'Dias úteis',
  todos: 'Todos os dias',
  segunda: 'Segundas-feiras',
  sexta: 'Sextas-feiras',
};
export const RECORRENCIAS: readonly Recorrencia[] = ['uteis', 'todos', 'segunda', 'sexta'];

export type EventoId = 'pr-aberta' | 'pr-respondida' | 'push-na-branch' | 'alarme-cloudwatch' | 'task-clickup';
export const EVENTOS: readonly EventoId[] = ['pr-aberta', 'pr-respondida', 'push-na-branch', 'alarme-cloudwatch', 'task-clickup'];
export const ROTULO_DO_EVENTO: Record<EventoId, string> = {
  'pr-aberta': 'Uma PR é aberta',
  'pr-respondida': 'Uma PR recebe resposta à minha revisão',
  'push-na-branch': 'Há um push na branch',
  'alarme-cloudwatch': 'Um alarme do CloudWatch dispara',
  'task-clickup': 'Uma task do ClickUp muda de status',
};
const FRASE_DO_EVENTO: Record<EventoId, string> = {
  'pr-aberta': 'Quando uma PR é aberta',
  'pr-respondida': 'Quando uma PR recebe resposta à minha revisão',
  'push-na-branch': 'Quando há um push na branch',
  'alarme-cloudwatch': 'Quando um alarme do CloudWatch dispara',
  'task-clickup': 'Quando uma task do ClickUp muda de status',
};

export type TipoDeGatilho = 'horario' | 'evento' | 'manual';
export type Gatilho =
  | { tipo: 'horario'; recorrencia: Recorrencia; hora: string }
  | { tipo: 'evento'; evento: EventoId }
  | { tipo: 'manual' };

export interface Escopo {
  modo: 'um' | 'varios';
  workspaces: string[];
}

export interface Passo {
  id: string;
  titulo: string;
  detalhe: string;
  responsaveis: PersonaId[];
  paralelo: boolean;
}

export type AcaoDeSaida = 'comentar' | 'pedir-aprovacao' | 'so-notificar';
export interface Saida {
  acao: AcaoDeSaida;
  notificarNoMimic: boolean;
}
export const ACOES_DE_SAIDA: readonly AcaoDeSaida[] = ['pedir-aprovacao', 'comentar', 'so-notificar'];
export const ROTULO_DA_SAIDA: Record<AcaoDeSaida, { titulo: string; detalhe: string }> = {
  'pedir-aprovacao': { titulo: 'Pedir minha aprovação', detalhe: 'Nada é publicado até você aprovar o resultado.' },
  comentar: { titulo: 'Comentar na PR automaticamente', detalhe: 'Cada persona publica a própria revisão assim que terminar.' },
  'so-notificar': { titulo: 'Só me avisar', detalhe: 'O resultado fica na execução; nada é publicado fora do Mimic.' },
};

export interface Automacao {
  id: string;
  nome: string;
  descricao: string;
  ativa: boolean;
  gatilho: Gatilho;
  escopo: Escopo;
  passos: Passo[];
  saida: Saida;
}

export type EstadoDaExecucao = 'ok' | 'falhou' | 'aguardando';
export type OrigemDaExecucao = 'agendada' | 'evento' | 'manual';
export const ROTULO_DO_ESTADO_DA_EXECUCAO: Record<EstadoDaExecucao, string> = {
  ok: 'Concluída',
  falhou: 'Falhou',
  aguardando: 'Aguardando você',
};
export const ROTULO_DA_ORIGEM: Record<OrigemDaExecucao, string> = { agendada: 'Agendada', evento: 'Evento', manual: 'Manual' };

export interface Execucao {
  id: string;
  automacaoId: string;
  inicio: string;
  duracaoSegundos: number;
  custoUsd: number;
  estado: EstadoDaExecucao;
  origem: OrigemDaExecucao;
  resumo: string;
  sessao: string;
}

export interface ModeloDeAutomacao {
  id: string;
  nome: string;
  descricao: string;
  automacao: Omit<Automacao, 'id' | 'ativa'>;
}

const doisDigitos = (n: number): string => String(n).padStart(2, '0');
const NOME_CURTO_DO_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

export function lerHorario(texto: string): { horas: number; minutos: number } | null {
  const achado = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(texto);
  if (!achado) return null;
  return { horas: Number(achado[1]), minutos: Number(achado[2]) };
}

export function descreverGatilho(gatilho: Gatilho): string {
  if (gatilho.tipo === 'horario') return `${ROTULO_DA_RECORRENCIA[gatilho.recorrencia]} às ${gatilho.hora}`;
  if (gatilho.tipo === 'evento') return FRASE_DO_EVENTO[gatilho.evento];
  return 'Manual, quando você pedir';
}

export function proximaExecucao(gatilho: Gatilho, de: Date): Date | null {
  if (gatilho.tipo !== 'horario') return null;
  const horario = lerHorario(gatilho.hora);
  if (!horario) return null;
  const dias = DIAS_DA_RECORRENCIA[gatilho.recorrencia];
  for (let deslocamento = 0; deslocamento <= 7; deslocamento += 1) {
    const candidata = new Date(de.getFullYear(), de.getMonth(), de.getDate() + deslocamento, horario.horas, horario.minutos);
    if (candidata.getTime() > de.getTime() && dias.includes(candidata.getDay() as DiaDaSemana)) return candidata;
  }
  return null;
}

export function gatilhoPadrao(tipo: TipoDeGatilho): Gatilho {
  if (tipo === 'horario') return { tipo, recorrencia: 'uteis', hora: '08:00' };
  if (tipo === 'evento') return { tipo, evento: 'pr-aberta' };
  return { tipo };
}

export function proximaAutomacao(lista: readonly Automacao[], agora: Date): { automacao: Automacao; quando: Date } | null {
  let melhor: { automacao: Automacao; quando: Date } | null = null;
  for (const automacao of lista) {
    if (!automacao.ativa) continue;
    const quando = proximaExecucao(automacao.gatilho, agora);
    if (quando && (!melhor || quando.getTime() < melhor.quando.getTime())) melhor = { automacao, quando };
  }
  return melhor;
}

export function formatarHora(data: Date): string {
  return `${doisDigitos(data.getHours())}:${doisDigitos(data.getMinutes())}`;
}

export function formatarDataEHora(data: Date): string {
  return `${NOME_CURTO_DO_DIA[data.getDay()]}, ${doisDigitos(data.getDate())}/${doisDigitos(data.getMonth() + 1)} às ${formatarHora(data)}`;
}

function diasEntre(inicio: Date, fim: Date): number {
  const a = Date.UTC(inicio.getFullYear(), inicio.getMonth(), inicio.getDate());
  const b = Date.UTC(fim.getFullYear(), fim.getMonth(), fim.getDate());
  return Math.round((b - a) / 86_400_000);
}

export function descreverProximaExecucao(automacao: Automacao, agora: Date): string {
  if (!automacao.ativa) return 'Desligada';
  if (automacao.gatilho.tipo === 'manual') return 'Só quando você pedir';
  if (automacao.gatilho.tipo === 'evento') return 'Aguardando o evento';
  const proxima = proximaExecucao(automacao.gatilho, agora);
  if (!proxima) return 'Horário inválido';
  const dias = diasEntre(agora, proxima);
  if (dias === 0) return `Hoje às ${formatarHora(proxima)}`;
  if (dias === 1) return `Amanhã às ${formatarHora(proxima)}`;
  if (dias < 7) return `${NOME_CURTO_DO_DIA[proxima.getDay()]} às ${formatarHora(proxima)}`;
  return formatarDataEHora(proxima);
}

export function formatarDuracao(segundos: number): string {
  const total = Math.max(0, Math.round(segundos));
  if (total < 60) return `${total} s`;
  if (total < 3600) {
    const minutos = Math.floor(total / 60);
    const resto = total % 60;
    return resto === 0 ? `${minutos} min` : `${minutos} min ${doisDigitos(resto)} s`;
  }
  const horas = Math.floor(total / 3600);
  return `${horas} h ${doisDigitos(Math.floor((total % 3600) / 60))} min`;
}

export function formatarCusto(usd: number): string {
  return `US$ ${usd.toFixed(2).replace('.', ',')}`;
}

export function formatarInicioDaExecucao(inicio: string): string {
  const data = new Date(inicio);
  if (Number.isNaN(data.getTime())) return 'Data desconhecida';
  return formatarDataEHora(data);
}

export interface ResumoDasExecucoes {
  total: number;
  ok: number;
  falhou: number;
  aguardando: number;
  custoUsd: number;
  duracaoMediaSegundos: number;
}

export function resumirExecucoes(execucoes: readonly Execucao[]): ResumoDasExecucoes {
  const contagem = (estado: EstadoDaExecucao): number => execucoes.filter((e) => e.estado === estado).length;
  const custo = execucoes.reduce((soma, e) => soma + e.custoUsd, 0);
  const duracao = execucoes.reduce((soma, e) => soma + e.duracaoSegundos, 0);
  return {
    total: execucoes.length,
    ok: contagem('ok'),
    falhou: contagem('falhou'),
    aguardando: contagem('aguardando'),
    custoUsd: Math.round(custo * 100) / 100,
    duracaoMediaSegundos: execucoes.length === 0 ? 0 : Math.round(duracao / execucoes.length),
  };
}

export function execucoesDaAutomacao(execucoes: readonly Execucao[], automacaoId: string): Execucao[] {
  return execucoes.filter((e) => e.automacaoId === automacaoId).sort((a, b) => b.inicio.localeCompare(a.inicio));
}

export function aprovarExecucao(execucoes: readonly Execucao[], id: string): Execucao[] {
  return execucoes.map((e) => (e.id === id && e.estado === 'aguardando' ? { ...e, estado: 'ok', resumo: 'Aprovada por você e publicada.' } : e));
}

export function personasDaAutomacao(automacao: Automacao): PersonaId[] {
  const vistas = new Set<PersonaId>();
  for (const passo of automacao.passos) for (const id of passo.responsaveis) vistas.add(id);
  return [...vistas];
}

const SEGUNDOS_POR_PERSONA = 40;
const CUSTO_POR_PERSONA_USD = 0.07;

export function estimarDuracaoSegundos(passos: readonly Passo[]): number {
  return passos.reduce((soma, p) => soma + SEGUNDOS_POR_PERSONA * (p.paralelo ? 1 : Math.max(1, p.responsaveis.length)), 0);
}

export function estimarCustoUsd(passos: readonly Passo[]): number {
  const total = passos.reduce((soma, p) => soma + CUSTO_POR_PERSONA_USD * Math.max(1, p.responsaveis.length), 0);
  return Math.round(total * 100) / 100;
}

export function gerarId(existentes: readonly string[], prefixo: string): string {
  let numero = existentes.length + 1;
  while (existentes.includes(`${prefixo}-${numero}`)) numero += 1;
  return `${prefixo}-${numero}`;
}

export function criarExecucaoManual(automacao: Automacao, existentes: readonly Execucao[], agora: Date): Execucao {
  const id = gerarId(existentes.map((e) => e.id), 'exec');
  const inicio = `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}T${formatarHora(agora)}:00`;
  const pedeAprovacao = automacao.saida.acao === 'pedir-aprovacao';
  return {
    id,
    automacaoId: automacao.id,
    inicio,
    duracaoSegundos: estimarDuracaoSegundos(automacao.passos),
    custoUsd: estimarCustoUsd(automacao.passos),
    estado: pedeAprovacao ? 'aguardando' : 'ok',
    origem: 'manual',
    resumo: pedeAprovacao ? 'Disparada por você; o resultado espera a sua aprovação.' : 'Disparada por você e concluída.',
    sessao: `sessão ${id}`,
  };
}

export function problemasDaAutomacao(automacao: Automacao): string[] {
  const problemas: string[] = [];
  if (automacao.nome.trim() === '') problemas.push('Dê um nome à automação.');
  if (automacao.gatilho.tipo === 'horario' && !lerHorario(automacao.gatilho.hora)) problemas.push('O horário do gatilho está inválido; use o formato HH:MM.');
  if (automacao.passos.length === 0) problemas.push('Adicione pelo menos um passo.');
  automacao.passos.forEach((passo, indice) => {
    if (passo.titulo.trim() === '') problemas.push(`O passo ${indice + 1} está sem título.`);
    if (passo.responsaveis.length === 0) problemas.push(`O passo ${indice + 1} está sem persona responsável.`);
  });
  return problemas;
}

export function atualizarAutomacao(lista: readonly Automacao[], id: string, alteracoes: Partial<Omit<Automacao, 'id'>>): Automacao[] {
  return lista.map((a) => (a.id === id ? { ...a, ...alteracoes } : a));
}

export function removerAutomacao(lista: readonly Automacao[], id: string): Automacao[] {
  return lista.filter((a) => a.id !== id);
}

export function criarPasso(passos: readonly Passo[]): Passo {
  return { id: gerarId(passos.map((p) => p.id), 'passo'), titulo: 'Novo passo', detalhe: '', responsaveis: ['kaiser'], paralelo: false };
}

export function atualizarPasso(passos: readonly Passo[], id: string, alteracoes: Partial<Omit<Passo, 'id'>>): Passo[] {
  return passos.map((p) => (p.id === id ? { ...p, ...alteracoes } : p));
}

export function removerPasso(passos: readonly Passo[], id: string): Passo[] {
  return passos.filter((p) => p.id !== id);
}

export function moverPasso(passos: readonly Passo[], id: string, direcao: -1 | 1): Passo[] {
  const indice = passos.findIndex((p) => p.id === id);
  const destino = indice + direcao;
  if (indice < 0 || destino < 0 || destino >= passos.length) return [...passos];
  const copia = [...passos];
  const [movido] = copia.splice(indice, 1);
  copia.splice(destino, 0, movido as Passo);
  return copia;
}

export function alternarResponsavel(passo: Passo, persona: PersonaId): Passo {
  const jaEsta = passo.responsaveis.includes(persona);
  if (jaEsta && passo.responsaveis.length === 1) return passo;
  const responsaveis = jaEsta ? passo.responsaveis.filter((r) => r !== persona) : [...passo.responsaveis, persona];
  return { ...passo, responsaveis, paralelo: responsaveis.length > 1 ? passo.paralelo : false };
}

export function definirModoDoEscopo(escopo: Escopo, modo: Escopo['modo']): Escopo {
  if (modo === 'um') return { modo, workspaces: escopo.workspaces.slice(0, 1) };
  return { modo, workspaces: [...escopo.workspaces] };
}

export function alternarWorkspace(escopo: Escopo, workspace: string): Escopo {
  if (escopo.modo === 'um') return { ...escopo, workspaces: [workspace] };
  const jaEsta = escopo.workspaces.includes(workspace);
  if (jaEsta && escopo.workspaces.length === 1) return escopo;
  return { ...escopo, workspaces: jaEsta ? escopo.workspaces.filter((w) => w !== workspace) : [...escopo.workspaces, workspace] };
}

export function descreverEscopo(escopo: Escopo): string {
  if (escopo.workspaces.length === 0) return 'Nenhum workspace';
  if (escopo.modo === 'um') return escopo.workspaces[0] as string;
  return `${escopo.workspaces.length} workspaces (modo compartilhado)`;
}

export const MODELOS_DE_AUTOMACAO: readonly ModeloDeAutomacao[] = [
  {
    id: 'code-review-8h',
    nome: 'Code review às 8h',
    descricao: 'O Kaiser lista as PRs abertas, entrega cada uma à persona responsável e consolida as revisões.',
    automacao: {
      nome: 'Code review às 8h',
      descricao: 'Toda manhã o Kaiser olha as PRs abertas e cada persona revisa a sua parte.',
      gatilho: { tipo: 'horario', recorrencia: 'uteis', hora: '08:00' },
      escopo: { modo: 'varios', workspaces: ['mimic', 'salvador-app', 'geopay-front'] },
      passos: [
        { id: 'passo-1', titulo: 'Listar as PRs abertas', detalhe: 'O Kaiser consulta o GitHub (gh pr list) em cada workspace do escopo.', responsaveis: ['kaiser'], paralelo: false },
        { id: 'passo-2', titulo: 'Distribuir por responsável', detalhe: 'Regra: pastas e labels apontam a persona (api/ para Lagertha, web/ para Rollo, db/ para Bjorn).', responsaveis: ['kaiser'], paralelo: false },
        { id: 'passo-3', titulo: 'Cada persona revisa em paralelo', detalhe: 'Cada uma lê o diff da sua área e escreve os achados com arquivo e linha.', responsaveis: ['lagertha', 'rollo', 'bjorn'], paralelo: true },
        { id: 'passo-4', titulo: 'Consolidar e avisar você', detalhe: 'O Kaiser junta as revisões num só resumo e notifica no Mimic.', responsaveis: ['kaiser'], paralelo: false },
      ],
      saida: { acao: 'pedir-aprovacao', notificarNoMimic: true },
    },
  },
  {
    id: 'triagem-cloudwatch',
    nome: 'Triagem de alarmes do CloudWatch',
    descricao: 'Quando um alarme dispara, o Ivar investiga, o Ragnar decide a urgência e o Kaiser avisa você.',
    automacao: {
      nome: 'Triagem de alarmes do CloudWatch',
      descricao: 'Investiga cada alarme assim que ele dispara e já chega com uma hipótese.',
      gatilho: { tipo: 'evento', evento: 'alarme-cloudwatch' },
      escopo: { modo: 'um', workspaces: ['salvador-app'] },
      passos: [
        { id: 'passo-1', titulo: 'Investigar o alarme', detalhe: 'O Ivar lê métricas e logs da janela do alarme e procura o que mudou.', responsaveis: ['ivar'], paralelo: false },
        { id: 'passo-2', titulo: 'Checar o banco', detalhe: 'O Bjorn confere conexões, lentidão e locks nesse intervalo.', responsaveis: ['bjorn'], paralelo: false },
        { id: 'passo-3', titulo: 'Decidir urgência e responsável', detalhe: 'O Ragnar classifica o alarme e escolhe quem assume.', responsaveis: ['ragnar'], paralelo: false },
        { id: 'passo-4', titulo: 'Avisar você', detalhe: 'O Kaiser manda o resumo com a hipótese e os próximos passos.', responsaveis: ['kaiser'], paralelo: false },
      ],
      saida: { acao: 'so-notificar', notificarNoMimic: true },
    },
  },
  {
    id: 'resumo-diario',
    nome: 'Resumo diário do que mudou',
    descricao: 'No fim do dia, o Kaiser reúne commits e PRs mescladas e o Ragnar escreve o resumo técnico.',
    automacao: {
      nome: 'Resumo diário do que mudou',
      descricao: 'Um resumo curto do que entrou nos projetos hoje, sem você abrir cada repositório.',
      gatilho: { tipo: 'horario', recorrencia: 'uteis', hora: '17:30' },
      escopo: { modo: 'varios', workspaces: ['mimic', 'salvador-app'] },
      passos: [
        { id: 'passo-1', titulo: 'Reunir o que mudou', detalhe: 'Commits, PRs mescladas e tasks movidas desde o resumo anterior.', responsaveis: ['kaiser'], paralelo: false },
        { id: 'passo-2', titulo: 'Escrever o resumo técnico', detalhe: 'O Ragnar destaca o que importa e o que pede atenção amanhã.', responsaveis: ['ragnar'], paralelo: false },
      ],
      saida: { acao: 'so-notificar', notificarNoMimic: true },
    },
  },
  {
    id: 'teste-noturno',
    nome: 'Testar fluxo crítico toda noite',
    descricao: 'O Floki roda o fluxo crítico com Playwright de madrugada; Rollo e Lagertha triam o que quebrou.',
    automacao: {
      nome: 'Testar fluxo crítico toda noite',
      descricao: 'Pega regressão do fluxo principal antes de você abrir o dia.',
      gatilho: { tipo: 'horario', recorrencia: 'todos', hora: '02:00' },
      escopo: { modo: 'um', workspaces: ['geopay-front'] },
      passos: [
        { id: 'passo-1', titulo: 'Rodar o fluxo crítico', detalhe: 'O Floki executa a suíte Playwright do fluxo principal e guarda vídeo e trace das falhas.', responsaveis: ['floki'], paralelo: false },
        { id: 'passo-2', titulo: 'Triar as falhas', detalhe: 'Rollo olha o que é de tela; Lagertha, o que é de API.', responsaveis: ['rollo', 'lagertha'], paralelo: true },
        { id: 'passo-3', titulo: 'Avisar você', detalhe: 'O Kaiser resume o que passou, o que quebrou e de quem é.', responsaveis: ['kaiser'], paralelo: false },
      ],
      saida: { acao: 'so-notificar', notificarNoMimic: true },
    },
  },
];

export function criarAutomacaoDoModelo(modelo: ModeloDeAutomacao, id: string): Automacao {
  const base = modelo.automacao;
  return {
    ...base,
    id,
    ativa: false,
    gatilho: { ...base.gatilho },
    escopo: { ...base.escopo, workspaces: [...base.escopo.workspaces] },
    passos: base.passos.map((p) => ({ ...p, responsaveis: [...p.responsaveis] })),
    saida: { ...base.saida },
  };
}

export function criarAutomacaoEmBranco(id: string): Automacao {
  return {
    id,
    nome: 'Nova automação',
    descricao: '',
    ativa: false,
    gatilho: { tipo: 'manual' },
    escopo: { modo: 'um', workspaces: [WORKSPACES_DE_EXEMPLO[0] as string] },
    passos: [{ id: 'passo-1', titulo: 'Novo passo', detalhe: '', responsaveis: ['kaiser'], paralelo: false }],
    saida: { acao: 'pedir-aprovacao', notificarNoMimic: true },
  };
}

export function modeloPorId(id: string): ModeloDeAutomacao {
  const encontrado = MODELOS_DE_AUTOMACAO.find((m) => m.id === id);
  if (!encontrado) throw new Error(`Modelo de automação desconhecido: ${id}`);
  return encontrado;
}

const AUTOMACOES_BASE: Automacao[] = [
  criarAutomacaoDoModelo(modeloPorId('code-review-8h'), 'auto-1'),
  criarAutomacaoDoModelo(modeloPorId('triagem-cloudwatch'), 'auto-2'),
  {
    id: 'auto-3',
    nome: 'Rever as respostas às minhas revisões',
    descricao: 'Quando alguém responde a uma revisão minha, a persona certa confere se o ajuste resolveu.',
    ativa: true,
    gatilho: { tipo: 'evento', evento: 'pr-respondida' },
    escopo: { modo: 'varios', workspaces: ['mimic', 'geopay-front'] },
    passos: [
      { id: 'passo-1', titulo: 'Ler a resposta e o novo diff', detalhe: 'O Kaiser separa o que mudou desde a minha revisão.', responsaveis: ['kaiser'], paralelo: false },
      { id: 'passo-2', titulo: 'Conferir se o achado foi resolvido', detalhe: 'Rollo para tela, Lagertha para API, em paralelo.', responsaveis: ['rollo', 'lagertha'], paralelo: true },
    ],
    saida: { acao: 'comentar', notificarNoMimic: true },
  },
  criarAutomacaoDoModelo(modeloPorId('resumo-diario'), 'auto-4'),
  criarAutomacaoDoModelo(modeloPorId('teste-noturno'), 'auto-5'),
];

export const AUTOMACOES_DE_EXEMPLO: readonly Automacao[] = AUTOMACOES_BASE.map((a) => ({ ...a, ativa: a.id !== 'auto-5' }));

export const EXECUCOES_DE_EXEMPLO: readonly Execucao[] = [
  { id: 'exec-1', automacaoId: 'auto-1', inicio: '2026-11-24T08:00:00', duracaoSegundos: 252, custoUsd: 0.48, estado: 'aguardando', origem: 'agendada', resumo: '5 PRs revisadas; 3 achados esperam a sua aprovação para virar comentário.', sessao: 'sessão 4f2a' },
  { id: 'exec-2', automacaoId: 'auto-1', inicio: '2026-11-23T08:00:00', duracaoSegundos: 221, custoUsd: 0.41, estado: 'ok', origem: 'agendada', resumo: '4 PRs revisadas; 2 comentários publicados.', sessao: 'sessão 91bc' },
  { id: 'exec-3', automacaoId: 'auto-1', inicio: '2026-11-20T08:00:00', duracaoSegundos: 18, custoUsd: 0.02, estado: 'falhou', origem: 'agendada', resumo: 'O gh não conseguiu listar as PRs de salvador-app: o token do GitHub expirou.', sessao: 'sessão 7d10' },
  { id: 'exec-4', automacaoId: 'auto-1', inicio: '2026-11-19T08:00:00', duracaoSegundos: 305, custoUsd: 0.57, estado: 'ok', origem: 'agendada', resumo: '6 PRs revisadas; 4 comentários publicados.', sessao: 'sessão c3e8' },
  { id: 'exec-5', automacaoId: 'auto-1', inicio: '2026-11-18T08:00:00', duracaoSegundos: 198, custoUsd: 0.36, estado: 'ok', origem: 'agendada', resumo: '3 PRs revisadas; nenhum achado.', sessao: 'sessão 20aa' },
  { id: 'exec-6', automacaoId: 'auto-2', inicio: '2026-11-24T01:47:00', duracaoSegundos: 96, custoUsd: 0.21, estado: 'ok', origem: 'evento', resumo: 'Latência alta no endpoint de pagamentos; causa provável: consulta sem índice.', sessao: 'sessão b5f1' },
  { id: 'exec-7', automacaoId: 'auto-2', inicio: '2026-11-22T03:14:00', duracaoSegundos: 131, custoUsd: 0.27, estado: 'ok', origem: 'evento', resumo: 'Pico de memória no worker de filas; reiniciado sem perda.', sessao: 'sessão e902' },
  { id: 'exec-8', automacaoId: 'auto-3', inicio: '2026-11-21T16:20:00', duracaoSegundos: 74, custoUsd: 0.14, estado: 'ok', origem: 'evento', resumo: 'Os dois achados da minha revisão foram resolvidos.', sessao: 'sessão 38d4' },
  { id: 'exec-9', automacaoId: 'auto-4', inicio: '2026-11-21T17:30:00', duracaoSegundos: 64, custoUsd: 0.13, estado: 'ok', origem: 'agendada', resumo: '9 commits e 3 PRs mescladas em 2 projetos.', sessao: 'sessão 6a0e' },
  { id: 'exec-10', automacaoId: 'auto-5', inicio: '2026-11-17T02:00:00', duracaoSegundos: 412, custoUsd: 0.39, estado: 'ok', origem: 'agendada', resumo: 'Fluxo crítico passou nos 14 cenários.', sessao: 'sessão d71b' },
];
