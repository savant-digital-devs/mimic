// D-277: o que a interface faz com as contas de IA que o principal manda: nomes, faixas de uso e os textos de cada estado.
import type { EstadoDaConta, IdDoProvedor, Limite, SituacaoDaConta } from '../../compartilhado/contas/contrato';

export type { IdDoProvedor, SituacaoDaConta };
export type FaixaDeUso = 'ok' | 'aviso' | 'erro';
export type Matiz = 'ceu' | 'menta' | 'lilas' | 'ambar';

export interface Provedor {
  id: IdDoProvedor;
  nome: string;
  programa: string;
  sigla: string;
  matiz: Matiz;
}

export const PROVEDORES: readonly Provedor[] = [
  { id: 'claude', nome: 'Claude', programa: 'Claude Code', sigla: 'C', matiz: 'ambar' },
  { id: 'codex', nome: 'Codex', programa: 'Codex', sigla: 'O', matiz: 'menta' },
];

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

/** "reinicia em 2 h 14 min", ou vazio quando o provedor não disse quando. */
export function formatarReinicio(reiniciaEm: number | null, agora: number): string {
  if (reiniciaEm === null) return '';
  const minutos = (reiniciaEm - agora) / 60_000;
  return minutos < 1 ? 'reinicia agora' : `reinicia em ${formatarDuracao(minutos)}`;
}

/** "lido agora", "lido há 3 min". */
export function formatarLeitura(lidoEm: number | null, agora: number): string {
  if (lidoEm === null) return '';
  const minutos = (agora - lidoEm) / 60_000;
  return minutos < 1 ? 'lido agora' : `lido há ${formatarDuracao(minutos)}`;
}

export const provedorDe = (conta: Pick<SituacaoDaConta, 'provedor'>): Provedor => PROVEDORES.find((p) => p.id === conta.provedor) ?? PROVEDORES[0]!;

export const nomeDaConta = (conta: Pick<SituacaoDaConta, 'provedor' | 'apelido'>): string => `${provedorDe(conta).nome} · ${conta.apelido}`;

export const rotuloDaSessao = (limite: Limite): string => `${limitarPercentual(limite.percentual)}% da sessão atual (5 h)`;
export const rotuloDaSemana = (limite: Limite): string => `${limitarPercentual(limite.percentual)}% do limite semanal`;
export const rotuloDoModelo = (limite: { modelo: string; percentual: number }): string => `${limitarPercentual(limite.percentual)}% do limite semanal do ${limite.modelo}`;

/** A frase do estado, para quem não está `conectada` (ou está, com a leitura antiga). */
export function textoDoEstado(conta: Pick<SituacaoDaConta, 'provedor' | 'estado'>): string {
  const programa = provedorDe(conta).programa;
  const textos: Record<EstadoDaConta, string> = {
    conectada: '',
    conectando: 'Termine o login no navegador que abriu.',
    'sem-login': 'Sem login nesta conta.',
    expirada: `O login venceu. Entre de novo (ou use o ${programa} uma vez, que ele renova).`,
    'sem-programa': `O ${programa} não está instalado neste computador.`,
    'sem-resposta': 'O provedor não respondeu. Os números são da última leitura.',
  };
  return textos[conta.estado];
}

export function agruparPorProvedor<T extends Pick<SituacaoDaConta, 'provedor'>>(contas: readonly T[]): Array<{ provedor: Provedor; contas: T[] }> {
  return PROVEDORES.map((provedor) => ({ provedor, contas: contas.filter((c) => c.provedor === provedor.id) })).filter((grupo) => grupo.contas.length > 0);
}

/** A conta que aparece na barra de título: a ativa do Claude, senão a primeira ativa, senão a primeira. */
export function contaDaBarra(contas: readonly SituacaoDaConta[]): SituacaoDaConta | null {
  return contas.find((c) => c.ativa && c.provedor === 'claude') ?? contas.find((c) => c.ativa) ?? contas[0] ?? null;
}

/** O apelido sugerido para uma conta nova: "Conta 2", "Conta 3"... */
export function apelidoSugerido(contas: readonly SituacaoDaConta[], provedor: IdDoProvedor): string {
  const usados = new Set(contas.filter((c) => c.provedor === provedor).map((c) => c.apelido));
  let n = contas.filter((c) => c.provedor === provedor).length + 1;
  while (usados.has(`Conta ${n}`)) n += 1;
  return `Conta ${n}`;
}
