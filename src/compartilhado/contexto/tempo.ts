// Datas e tempos relativos do painel de contexto (R-16.12): "14/11/2026 15:30" no fuso da máquina e "agora", "há N min",
// "há N h", "ontem". Puro: recebe o instante de agora, para a tela recalcular a cada minuto sem depender do relógio aqui.
import { TEMPO_AGORA, TEMPO_ONTEM, tempoHaHoras, tempoHaMinutos } from '../textos';

const MINUTO = 60_000;
const HORA = 60 * MINUTO;

const dois = (n: number): string => String(n).padStart(2, '0');

/** "14/11/2026 15:30", no fuso da máquina. Instante inválido: texto vazio. */
export function dataEHora(quando: number): string {
  const d = new Date(quando);
  if (Number.isNaN(d.getTime())) return '';
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/** Meia-noite do dia do instante, no fuso da máquina. */
function inicioDoDia(quando: number): number {
  const d = new Date(quando);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * O tempo relativo de R-16.12: menos de um minuto, "agora"; menos de uma hora, "há N min"; no mesmo dia (ou há menos de 24
 * horas no dia anterior e ainda não "ontem" pelo calendário), "há N h"; no dia anterior, "ontem"; mais antigo, a data e hora.
 * Instante no futuro (relógio do serviço adiantado) conta como "agora".
 */
export function tempoRelativo(quando: number, agora: number): string {
  const passado = agora - quando;
  if (!Number.isFinite(passado)) return '';
  if (passado < MINUTO) return TEMPO_AGORA;
  if (passado < HORA) return tempoHaMinutos(Math.floor(passado / MINUTO));
  const dias = Math.round((inicioDoDia(agora) - inicioDoDia(quando)) / (24 * HORA));
  if (dias === 0) return tempoHaHoras(Math.floor(passado / HORA));
  if (dias === 1) return TEMPO_ONTEM;
  return dataEHora(quando);
}

/** Segundos que faltam até `ate`, nunca menos que zero (a contagem do limite de pedidos, R-16.9). */
export function segundosAte(ate: number, agora: number): number {
  return Math.max(0, Math.ceil((ate - agora) / 1_000));
}
