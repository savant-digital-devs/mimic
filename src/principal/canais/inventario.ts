// Inventário dos canais, eventos e mensagens de porta, montado do que o principal REGISTRA de verdade (não de uma lista
// paralela) e escrito em docs/produto/canais.md por scripts/gerar-inventario.mjs. O teste de inventário falha se o arquivo
// commitado divergir do que o código registra. O texto é determinístico: sem data nem hora.
import { z } from 'zod';
import { CASOS_DA_MATRIZ } from '../../compartilhado/definir';
import type { Evento, QualquerCanal } from '../../compartilhado/definir';
import { MARCADOR_DE_PORTA } from '../../compartilhado/porta';
import { MensagemDaInterface, MensagemDoPrincipal, RespostaAInterface, RespostaAoPrincipal } from '../../terminais/mensagens';
import type { Supervisor } from '../terminais/supervisor';
import { instalarCanais } from './instalar';
import type { DependenciasDosCanaisDaArvore } from './arvore';
import type { DependenciasDosCanaisDoContexto } from './contexto';
import type { DependenciasDosCanaisDoEditor } from './editor';
import type { DependenciasDosCanaisDoFechamento } from './fechamento';
import type { DependenciasDosCanaisDoGit } from './git';
import type { DependenciasDosCanaisDoIndice } from './indice';
import type { DependenciasDosCanaisDoKaiser } from './kaiser';
import type { DependenciasDosCanaisDoClaude } from './claude';
import type { DependenciasDosCanaisDasContas } from './contas';
import type { DependenciasDosCanaisDaAtualizacao } from './atualizacao';
import type { DependenciasDosCanaisDoGithub } from './github';
import type { DependenciasDosCanaisDasNotificacoes } from './notificacoes';
import type { DependenciasDosCanaisDaLinguagem } from './linguagem';
import type { DependenciasDosCanaisDeProjetos } from './projetos';
import type { DependenciasDosCanaisDoSistema } from './sistema';
import type { DependenciasDosCanaisDeTerminais } from '../terminais/ipc';
import { criarRegistro } from './registrar';

export interface MensagemDePorta {
  tipo: string;
  campos: string;
}

export interface PortaDoInventario {
  nome: string;
  sentido: string;
  mensagens: MensagemDePorta[];
}

export interface Inventario {
  canais: readonly QualquerCanal[];
  eventos: readonly Evento[];
  portas: PortaDoInventario[];
}

type EsquemaJson = {
  type?: string | string[];
  properties?: Record<string, EsquemaJson>;
  required?: string[];
  additionalProperties?: boolean | EsquemaJson;
  items?: EsquemaJson;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  enum?: unknown[];
  const?: unknown;
  anyOf?: EsquemaJson[];
};

const MAIOR_INTEIRO_SEGURO = Number.MAX_SAFE_INTEGER;

function faixa(minimo: number | undefined, maximo: number | undefined, unidade: string): string {
  if (minimo !== undefined && maximo !== undefined) return `${minimo} a ${maximo} ${unidade}`;
  if (maximo !== undefined) return `até ${maximo} ${unidade}`;
  if (minimo !== undefined && minimo > 0) return `pelo menos ${minimo} ${unidade}`;
  return '';
}

/** Descrição curta, em pt-BR, de um esquema (a partir do JSON Schema que o zod gera). */
function descrever(esquema: EsquemaJson): string {
  if (esquema.const !== undefined) return JSON.stringify(esquema.const);
  if (esquema.enum) return esquema.enum.map((valor) => JSON.stringify(valor)).join(' | ');
  if (esquema.anyOf) return esquema.anyOf.map(descrever).join(' | ');
  const tipo = Array.isArray(esquema.type) ? esquema.type[0] : esquema.type;
  switch (tipo) {
    case 'string': {
      const limite = faixa(esquema.minLength, esquema.maxLength, 'caracteres');
      return limite ? `texto (${limite})` : 'texto';
    }
    case 'integer':
    case 'number': {
      const base = tipo === 'integer' ? 'inteiro' : 'número';
      const minimo = esquema.minimum !== undefined && esquema.minimum > -MAIOR_INTEIRO_SEGURO ? esquema.minimum : undefined;
      const maximo = esquema.maximum !== undefined && esquema.maximum < MAIOR_INTEIRO_SEGURO ? esquema.maximum : undefined;
      if (minimo !== undefined && maximo !== undefined) return `${base} (${minimo} a ${maximo})`;
      if (minimo !== undefined) return `${base} (a partir de ${minimo})`;
      if (maximo !== undefined) return `${base} (até ${maximo})`;
      return base;
    }
    case 'boolean':
      return 'verdadeiro ou falso';
    case 'null':
      return 'nulo';
    case 'array': {
      const limite = faixa(esquema.minItems, esquema.maxItems, 'itens');
      return `lista de ${esquema.items ? descrever(esquema.items) : 'qualquer valor'}${limite ? ` (${limite})` : ''}`;
    }
    case 'object': {
      const propriedades = Object.entries(esquema.properties ?? {});
      if (propriedades.length === 0 && typeof esquema.additionalProperties === 'object') return `mapa de texto para ${descrever(esquema.additionalProperties)}`;
      const necessarios = new Set(esquema.required ?? []);
      const campos = propriedades.map(([nome, filho]) => `${nome}${necessarios.has(nome) ? '' : '?'}: ${descrever(filho)}`);
      return campos.length === 0 ? '{}' : `{ ${campos.join(', ')} }`;
    }
    default:
      return 'qualquer valor';
  }
}

function descreverEsquema(esquema: z.ZodType): string {
  return descrever(z.toJSONSchema(esquema, { io: 'input', unrepresentable: 'any' }) as EsquemaJson);
}

function mensagensDe(uniao: { options: readonly z.ZodType[] }): MensagemDePorta[] {
  return uniao.options.map((opcao) => {
    const json = z.toJSONSchema(opcao, { io: 'input', unrepresentable: 'any' }) as EsquemaJson;
    const { tipo, ...resto } = json.properties ?? {};
    return {
      tipo: String(tipo?.const ?? '?'),
      campos: descrever({ ...json, properties: resto, required: (json.required ?? []).filter((nome) => nome !== 'tipo') }),
    };
  });
}

/** Um supervisor de mentira: o registro só guarda os tratadores, nenhum deles roda. */
const SUPERVISOR_DE_MENTIRA = { listar: () => [], abas: () => [], aoMudar: () => undefined } as unknown as Supervisor;

/** Terminais de mentira: a instalação só lê os projetos abertos (nenhum) e assina os dois eventos. */
const TERMINAIS_DE_MENTIRA = {
  supervisor: SUPERVISOR_DE_MENTIRA,
  servico: { visao: () => ({ projetos: [], ativoId: null }), aoMudar: () => () => undefined },
  guardados: { ativar: () => undefined },
} as unknown as DependenciasDosCanaisDeTerminais;

/** Sistema de mentira: os canais da área de transferência e dos links não usam nada na instalação. */
const SISTEMA_DE_MENTIRA = { sistema: {}, avisos: {} } as unknown as DependenciasDosCanaisDoSistema;

/** Projetos, sistema e avisos de mentira: só a assinatura dos eventos é usada na instalação. */
const PROJETOS_DE_MENTIRA = {
  servico: { aoMudar: () => () => undefined },
  sistema: {},
  avisos: { aoNovo: () => () => undefined },
  administrador: () => Promise.resolve(false),
} as unknown as DependenciasDosCanaisDeProjetos;

/** Árvore de mentira: só a assinatura do evento do gerente é usada na instalação. */
const ARVORE_DE_MENTIRA = { gerente: { aoMudar: () => () => undefined } } as unknown as DependenciasDosCanaisDaArvore;

/** Git de mentira: só a assinatura do evento do gerente é usada na instalação. */
const GIT_DE_MENTIRA = { gerente: { aoMudar: () => () => undefined } } as unknown as DependenciasDosCanaisDoGit;

/** Editor de mentira: a instalação só assina a visão dos projetos e lê o tamanho de fonte inicial. */
const EDITOR_DE_MENTIRA = {
  servico: { aoMudar: () => () => undefined },
  editor: {},
  vigia: { aoMudar: () => () => undefined },
  configuracoes: { inicial: { tamanhoFonte: 13, salvamentoAutomatico: true, continuar: true, icones: {} }, alterar: () => undefined },
} as unknown as DependenciasDosCanaisDoEditor;

/** Fechamento de mentira: a instalação só assina a visão dos projetos. */
const FECHAMENTO_DE_MENTIRA = { servico: { aoMudar: () => () => undefined }, copias: {}, fechamento: () => null, registrarErroDaInterface: () => undefined } as unknown as DependenciasDosCanaisDoFechamento;

/** Índice e pesquisa de mentira: a instalação só assina o evento de mudança da lista de arquivos. */
const INDICE_DE_MENTIRA = { indice: { aoMudar: () => () => undefined }, pesquisa: {} } as unknown as DependenciasDosCanaisDoIndice;

/** Contexto de mentira: a instalação só assina os eventos do gerente e do cofre. */
const CONTEXTO_DE_MENTIRA = { servico: {}, gerente: { aoMudar: () => () => undefined }, cofre: { aoMudar: () => () => undefined }, clickup: {}, sistema: {} } as unknown as DependenciasDosCanaisDoContexto;

/** Linguagem de mentira: a instalação cria o intermediário (aqui, nada) e assina a visão dos projetos. */
const KAISER_DE_MENTIRA: DependenciasDosCanaisDoKaiser = {
  raizDe: () => null,
  existe: () => false,
  confiavel: () => false,
  contaDoGh: () => ({ pasta: null }),
  criar: () => ({ enviar: () => Promise.resolve('claude-nao-encontrado'), parar: () => undefined, pararTodas: () => undefined }),
};

const CLAUDE_DE_MENTIRA: DependenciasDosCanaisDoClaude = { pastaGlobal: () => '', raizDe: () => null, existe: () => false, confiavel: () => false };

const CONTAS_DE_MENTIRA = { servico: {} } as unknown as DependenciasDosCanaisDasContas;
const ATUALIZACAO_DE_MENTIRA = { servico: {} } as unknown as DependenciasDosCanaisDaAtualizacao;
const GITHUB_DE_MENTIRA = { servico: {} } as unknown as DependenciasDosCanaisDoGithub;
const NOTIFICACOES_DE_MENTIRA = { servico: { aoMudar: () => () => undefined } } as unknown as DependenciasDosCanaisDasNotificacoes;

const LINGUAGEM_DE_MENTIRA = { servico: { visao: () => ({ projetos: [], ativoId: null }), aoMudar: () => () => undefined }, criar: () => ({}) } as unknown as DependenciasDosCanaisDaLinguagem;

/** Registra tudo num registro que só anota, e junta as mensagens das duas portas de terminal. */
export function montarInventario(): Inventario {
  const registro = criarRegistro({
    ipc: { handle: () => undefined },
    remetenteValido: () => false,
    registrarLog: () => undefined,
    alvosDeEvento: () => [],
  });
  instalarCanais(registro, { versao: () => '', abrirPastaDeLogs: () => Promise.resolve({ ok: true, valor: null }), supervisor: SUPERVISOR_DE_MENTIRA, terminais: TERMINAIS_DE_MENTIRA, sistema: SISTEMA_DE_MENTIRA, projetos: PROJETOS_DE_MENTIRA, arvore: ARVORE_DE_MENTIRA, git: GIT_DE_MENTIRA, editor: EDITOR_DE_MENTIRA, fechamento: FECHAMENTO_DE_MENTIRA, indice: INDICE_DE_MENTIRA, contexto: CONTEXTO_DE_MENTIRA, linguagem: LINGUAGEM_DE_MENTIRA, kaiser: KAISER_DE_MENTIRA, claude: CLAUDE_DE_MENTIRA, contas: CONTAS_DE_MENTIRA, atualizacao: ATUALIZACAO_DE_MENTIRA, github: GITHUB_DE_MENTIRA, notificacoes: NOTIFICACOES_DE_MENTIRA, contagemDeBarradas: () => 0, projetosDeTeste: new Map(), controleDoSistema: undefined });
  return {
    canais: [...registro.canaisRegistrados()].sort((a, b) => a.nome.localeCompare(b.nome)),
    eventos: [...registro.eventosDeclarados()].sort((a, b) => a.nome.localeCompare(b.nome)),
    portas: [
      { nome: 'MensagemDoPrincipal', sentido: 'principal → processo de terminais (porta do principal)', mensagens: mensagensDe(MensagemDoPrincipal) },
      { nome: 'RespostaAoPrincipal', sentido: 'processo de terminais → principal (porta do principal)', mensagens: mensagensDe(RespostaAoPrincipal) },
      { nome: 'MensagemDaInterface', sentido: 'interface → processo de terminais (porta da interface)', mensagens: mensagensDe(MensagemDaInterface) },
      { nome: 'RespostaAInterface', sentido: 'processo de terminais → interface (porta da interface)', mensagens: mensagensDe(RespostaAInterface) },
    ],
  };
}

const soTeste = (nome: string): boolean => nome.startsWith('teste.');

function linhasDoCanal(canal: QualquerCanal): string[] {
  const linhas = [
    `### \`${canal.nome}\``,
    '',
    `- API: \`window.mimic.${canal.grupo}.${canal.acao}(entrada)\``,
    `- Entrada: \`${descreverEsquema(canal.entrada)}\``,
    `- Saída: \`${descreverEsquema(canal.saida)}\` (dentro de \`Resultado\`)`,
    `- Limite da mensagem: ${canal.limiteBytes} bytes`,
    `- Casos testados na matriz: ${canal.casos.length === 0 ? 'nenhum' : canal.casos.join(', ')}`,
  ];
  const ausentes = CASOS_DA_MATRIZ.filter((caso) => !canal.casos.includes(caso));
  if (ausentes.length > 0) {
    linhas.push('- Casos que não se aplicam:');
    for (const caso of ausentes) linhas.push(`  - ${caso}: ${canal.naoSeAplica[caso] ?? 'SEM MOTIVO'}`);
  }
  return [...linhas, ''];
}

function linhasDoEvento(evento: Evento): string[] {
  const entrega = evento.comPorta
    ? `entregue à página por uma mensagem da janela com o marcador \`${MARCADOR_DE_PORTA}\` (o MessagePort vai em \`ports\`); não existe em \`aoEvento\``
    : `\`window.mimic.aoEvento.${evento.grupo}.${evento.acao}(ouvinte)\``;
  return [`### \`${evento.nome}\``, '', `- Dados: \`${descreverEsquema(evento.dados)}\``, `- Entrega: ${entrega}`, ''];
}

/** O texto de docs/produto/canais.md. Determinístico. */
export function renderizarInventario(inventario: Inventario): string {
  const comuns = inventario.canais.filter((c) => !soTeste(c.nome));
  const deTeste = inventario.canais.filter((c) => soTeste(c.nome));
  const linhas: string[] = [
    '# Canais, eventos e mensagens de porta',
    '',
    'Gerado por `node scripts/gerar-inventario.mjs` a partir do que o principal registra. Não edite à mão: o teste de inventário',
    '(`testes/meta/inventario-canais.test.ts`) falha se este arquivo divergir do código.',
    '',
    'Todo canal responde com `Resultado<S>`: `{ ok: true, valor }` ou `{ ok: false, erro: { codigo, mensagem } }`. A mensagem de erro nunca',
    'leva o valor recebido, caminho absoluto nem o texto da exceção; o detalhe vai para o log. A interface só chama os canais pela API',
    'gerada (`window.mimic`), e só o quadro principal da janela, servida por `app://`, é aceito como remetente.',
    '',
    '## Canais (interface → principal)',
    '',
    ...comuns.flatMap(linhasDoCanal),
    '## Eventos (principal → interface)',
    '',
    ...inventario.eventos.flatMap(linhasDoEvento),
    '## Mensagens das portas de terminal',
    '',
    'Mensagens de `MessagePort` entre o principal, o processo de terminais e a interface. Todas são objetos estritos: campo desconhecido reprova a mensagem.',
    '',
  ];
  for (const porta of inventario.portas) {
    linhas.push(`### \`${porta.nome}\``, '', `- Sentido: ${porta.sentido}`);
    for (const mensagem of porta.mensagens) linhas.push(`- \`${mensagem.tipo}\`: \`${mensagem.campos}\``);
    linhas.push('');
  }
  linhas.push('## Somente no artefato de teste', '', 'Estes canais não existem no artefato de uso diário: são eliminados em tempo de build.', '', ...deTeste.flatMap(linhasDoCanal));
  return `${linhas.join('\n').trimEnd()}\n`;
}
