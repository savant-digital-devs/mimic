// D-277: o corpo das respostas de uso, cru, vira os limites que a interface mostra. Tolerante: campo que falta ou vem num
// formato estranho vira `null`, e nada daqui lança.
import type { Limite } from '../../compartilhado/contas/contrato';
import { planoDoChatGpt } from '../dados/contas-salvas';

export interface UsoLido {
  sessao: Limite | null;
  semana: Limite | null;
  semanaDoModelo: { modelo: string; percentual: number; reiniciaEm: number | null } | null;
  /** O plano que a resposta diz (o Codex manda); vence o do login guardado. */
  plano: string | null;
}

const objeto = (valor: unknown): Record<string, unknown> | null => (typeof valor === 'object' && valor !== null && !Array.isArray(valor) ? (valor as Record<string, unknown>) : null);
const percentual = (valor: unknown): number | null => (typeof valor === 'number' && Number.isFinite(valor) ? Math.min(100, Math.max(0, valor)) : null);

function instante(valor: unknown): number | null {
  if (typeof valor === 'string') {
    const ms = Date.parse(valor);
    return Number.isFinite(ms) ? ms : null;
  }
  // Segundos desde 1970 (o Codex) ou milissegundos.
  if (typeof valor === 'number' && Number.isFinite(valor) && valor > 0) return Math.round(valor < 1e12 ? valor * 1000 : valor);
  return null;
}

/** Claude: `{ five_hour, seven_day, seven_day_opus, seven_day_sonnet }`, cada um `{ utilization, resets_at }`. */
export function lerUsoDoClaude(corpo: unknown): UsoLido | null {
  const raiz = objeto(corpo);
  if (raiz === null) return null;
  const limite = (chave: string): Limite | null => {
    const janela = objeto(raiz[chave]);
    const valor = percentual(janela?.utilization);
    return janela === null || valor === null ? null : { percentual: valor, reiniciaEm: instante(janela.resets_at) };
  };
  const sessao = limite('five_hour');
  const semana = limite('seven_day');
  if (sessao === null && semana === null) return null;
  const modelos: Array<[string, string]> = [
    ['seven_day_opus', 'Opus'],
    ['seven_day_sonnet', 'Sonnet'],
  ];
  let semanaDoModelo: UsoLido['semanaDoModelo'] = null;
  for (const [chave, modelo] of modelos) {
    const valor = limite(chave);
    if (valor !== null && (semanaDoModelo === null || valor.percentual > semanaDoModelo.percentual)) semanaDoModelo = { modelo, ...valor };
  }
  return { sessao, semana, semanaDoModelo, plano: null };
}

/**
 * Codex: `{ plan_type, rate_limit: { primary_window, secondary_window } }`, cada janela `{ used_percent,
 * limit_window_seconds, reset_after_seconds, reset_at }`. A janela primária é a de 5 h; a secundária, a semanal.
 */
export function lerUsoDoCodex(corpo: unknown, agora: number): UsoLido | null {
  const raiz = objeto(corpo);
  const limites = objeto(raiz?.rate_limit);
  if (raiz === null || limites === null) return null;
  const limite = (chave: string): Limite | null => {
    const janela = objeto(limites[chave]);
    const valor = percentual(janela?.used_percent);
    if (janela === null || valor === null) return null;
    const depois = typeof janela.reset_after_seconds === 'number' && Number.isFinite(janela.reset_after_seconds) ? agora + janela.reset_after_seconds * 1000 : null;
    return { percentual: valor, reiniciaEm: instante(janela.reset_at) ?? depois };
  };
  const sessao = limite('primary_window');
  const semana = limite('secondary_window');
  if (sessao === null && semana === null) return null;
  return { sessao, semana, semanaDoModelo: null, plano: planoDoChatGpt(typeof raiz.plan_type === 'string' && raiz.plan_type.length > 0 ? raiz.plan_type : null) };
}
