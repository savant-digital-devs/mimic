import { PERSONAS } from './skills-dados';

export type IdDoProvedor = 'claude' | 'codex' | 'grok' | 'gemini';
export type FaixaDeUso = 'ok' | 'aviso' | 'erro';
export type Matiz = 'ceu' | 'menta' | 'lilas' | 'ambar';

export interface Provedor {
  id: IdDoProvedor;
  nome: string;
  sigla: string;
  matiz: Matiz;
  janelaEmHoras: number;
}

export interface Conta {
  id: string;
  provedor: IdDoProvedor;
  apelido: string;
  email: string;
  plano: string;
  janelaPercentual: number;
  janelaReiniciaEmMin: number;
  semanaPercentual: number;
  semanaReiniciaEmMin: number;
}

export const PROVEDORES: readonly Provedor[] = [
  { id: 'claude', nome: 'Claude', sigla: 'C', matiz: 'ambar', janelaEmHoras: 5 },
  { id: 'codex', nome: 'Codex (OpenAI)', sigla: 'O', matiz: 'menta', janelaEmHoras: 5 },
  { id: 'grok', nome: 'Grok', sigla: 'G', matiz: 'lilas', janelaEmHoras: 2 },
  { id: 'gemini', nome: 'Gemini', sigla: 'Ge', matiz: 'ceu', janelaEmHoras: 24 },
];

export const CONTAS: readonly Conta[] = [
  { id: 'claude-1', provedor: 'claude', apelido: 'Conta 1', email: 'conta1@exemplo.dev', plano: 'Max 5x', janelaPercentual: 62, janelaReiniciaEmMin: 134, semanaPercentual: 41, semanaReiniciaEmMin: 4440 },
  { id: 'claude-2', provedor: 'claude', apelido: 'Conta 2', email: 'conta2@exemplo.dev', plano: 'Pro', janelaPercentual: 91, janelaReiniciaEmMin: 47, semanaPercentual: 78, semanaReiniciaEmMin: 2160 },
  { id: 'codex-1', provedor: 'codex', apelido: 'ChatGPT Plus', email: 'conta1@exemplo.dev', plano: 'Plus', janelaPercentual: 23, janelaReiniciaEmMin: 270, semanaPercentual: 35, semanaReiniciaEmMin: 5760 },
  { id: 'grok-1', provedor: 'grok', apelido: 'SuperGrok', email: 'conta1@exemplo.dev', plano: 'SuperGrok', janelaPercentual: 48, janelaReiniciaEmMin: 71, semanaPercentual: 12, semanaReiniciaEmMin: 7200 },
  { id: 'gemini-1', provedor: 'gemini', apelido: 'Google AI Pro', email: 'conta1@exemplo.dev', plano: 'AI Pro', janelaPercentual: 8, janelaReiniciaEmMin: 1085, semanaPercentual: 5, semanaReiniciaEmMin: 8640 },
];

export const CONTA_ATIVA_INICIAL = 'claude-1';

export const LIMITE_DE_AVISO = 70;
export const LIMITE_DE_ERRO = 90;

export const limitarPercentual = (percentual: number): number => (Number.isFinite(percentual) ? Math.min(100, Math.max(0, Math.round(percentual))) : 0);

export function faixaDeUso(percentual: number): FaixaDeUso {
  const valor = limitarPercentual(percentual);
  if (valor >= LIMITE_DE_ERRO) return 'erro';
  if (valor >= LIMITE_DE_AVISO) return 'aviso';
  return 'ok';
}

export function formatarDuracao(minutos: number): string {
  const total = Math.max(0, Math.floor(minutos));
  if (total < 1) return 'menos de 1 min';
  if (total < 60) return `${total} min`;
  const emparelhar = (maior: number, unidadeMaior: string, menor: number, unidadeMenor: string): string => (menor === 0 ? `${maior} ${unidadeMaior}` : `${maior} ${unidadeMaior} ${menor} ${unidadeMenor}`);
  if (total < 1440) return emparelhar(Math.floor(total / 60), 'h', total % 60, 'min');
  const resto = total % 1440;
  return emparelhar(Math.floor(total / 1440), 'd', Math.floor(resto / 60), 'h');
}

export const formatarReinicio = (minutos: number): string => (minutos < 1 ? 'reinicia agora' : `reinicia em ${formatarDuracao(minutos)}`);

export const provedorDe = (conta: Pick<Conta, 'provedor'>): Provedor => PROVEDORES.find((p) => p.id === conta.provedor) ?? PROVEDORES[0]!;

export const rotuloDaJanela = (conta: Pick<Conta, 'provedor' | 'janelaPercentual'>): string => `${limitarPercentual(conta.janelaPercentual)}% da janela de ${provedorDe(conta).janelaEmHoras} h`;

export const rotuloDaSemana = (conta: Pick<Conta, 'semanaPercentual'>): string => `${limitarPercentual(conta.semanaPercentual)}% do limite semanal`;

export const nomeDaConta = (conta: Pick<Conta, 'provedor' | 'apelido'>): string => `${provedorDe(conta).nome} · ${conta.apelido}`;

export function agruparPorProvedor(contas: readonly Conta[]): Array<{ provedor: Provedor; contas: Conta[] }> {
  return PROVEDORES.map((provedor) => ({ provedor, contas: contas.filter((c) => c.provedor === provedor.id) })).filter((grupo) => grupo.contas.length > 0);
}

export const contaPorId = (contas: readonly Conta[], id: string): Conta => contas.find((c) => c.id === id) ?? contas[0]!;

export function formatarTokens(tokens: number): string {
  const inteiro = Math.max(0, Math.round(tokens));
  const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  if (inteiro >= 999_500) return `${decimal.format(inteiro / 1_000_000)} mi`;
  if (inteiro >= 1000) return `${decimal.format(inteiro / 1000)} mil`;
  return String(inteiro);
}

export const formatarCusto = (dolares: number): string => `US$ ${new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.max(0, dolares))}`;

export function percentualDoMaximo(valor: number, maximo: number): number {
  if (!(maximo > 0) || !(valor > 0)) return 0;
  return Math.min(100, Math.max(2, Math.round((valor / maximo) * 100)));
}

export const DIAS = ['qua 18', 'qui 19', 'sex 20', 'sáb 21', 'dom 22', 'seg 23', 'ter 24'] as const;

export const PROJETOS = ['mimic', 'geopay-front', 'salvador-app', 'kaiser'] as const;
export type Projeto = (typeof PROJETOS)[number];
export const AUTORES = [...PERSONAS, 'Kaiser'] as const;
export type Autor = (typeof AUTORES)[number];

export interface Registro {
  dia: number;
  contaId: string;
  projeto: Projeto;
  autor: Autor;
  tokens: number;
  custo: number;
}

export interface Total {
  chave: string;
  tokens: number;
  custo: number;
}

const DOLARES_POR_MILHAO: Record<IdDoProvedor, number> = { claude: 9, codex: 6, grok: 5, gemini: 3 };
const TOKENS_BASE: Record<IdDoProvedor, number> = { claude: 420_000, codex: 260_000, grok: 150_000, gemini: 90_000 };
const PESO_DO_DIA = [1, 1.1, 0.9, 0.35, 0.2, 1.2, 1.4] as const;

function sorteador(semente: number): () => number {
  let estado = semente >>> 0;
  return () => {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    return estado / 4294967296;
  };
}

export function gerarRegistrosDeExemplo(contas: readonly Conta[] = CONTAS): Registro[] {
  const sortear = sorteador(24);
  const registros: Registro[] = [];
  PESO_DO_DIA.forEach((peso, dia) => {
    for (const conta of contas) {
      const lancamentos = 1 + Math.floor(sortear() * 3);
      for (let i = 0; i < lancamentos; i += 1) {
        const tokens = Math.round((TOKENS_BASE[conta.provedor] * peso * (0.4 + sortear())) / 1000) * 1000;
        registros.push({
          dia,
          contaId: conta.id,
          projeto: PROJETOS[Math.floor(sortear() * PROJETOS.length)] ?? 'mimic',
          autor: AUTORES[Math.floor(sortear() * AUTORES.length)] ?? 'Kaiser',
          tokens,
          custo: Math.round(((tokens / 1_000_000) * DOLARES_POR_MILHAO[conta.provedor]) * 100) / 100,
        });
      }
    }
  });
  return registros;
}

export const REGISTROS_DE_EXEMPLO: readonly Registro[] = gerarRegistrosDeExemplo();

export function somarPor(registros: readonly Registro[], chave: (registro: Registro) => string): Total[] {
  const totais = new Map<string, Total>();
  for (const registro of registros) {
    const nome = chave(registro);
    const atual = totais.get(nome) ?? { chave: nome, tokens: 0, custo: 0 };
    atual.tokens += registro.tokens;
    atual.custo = Math.round((atual.custo + registro.custo) * 100) / 100;
    totais.set(nome, atual);
  }
  return [...totais.values()];
}

export const ordenarPorTokens = (totais: readonly Total[]): Total[] => totais.toSorted((a, b) => b.tokens - a.tokens || a.chave.localeCompare(b.chave, 'pt-BR'));

export function totalGeral(registros: readonly Registro[]): Omit<Total, 'chave'> {
  const [total] = somarPor(registros, () => 'total');
  return { tokens: total?.tokens ?? 0, custo: total?.custo ?? 0 };
}

export function totaisPorDia(registros: readonly Registro[]): Total[] {
  const porDia = new Map(somarPor(registros, (r) => String(r.dia)).map((t) => [t.chave, t]));
  return DIAS.map((_, indice) => porDia.get(String(indice)) ?? { chave: String(indice), tokens: 0, custo: 0 });
}

export function filtrarPorProvedor(registros: readonly Registro[], contas: readonly Conta[], provedor: IdDoProvedor | 'todos'): Registro[] {
  if (provedor === 'todos') return [...registros];
  const ids = new Set(contas.filter((c) => c.provedor === provedor).map((c) => c.id));
  return registros.filter((r) => ids.has(r.contaId));
}
