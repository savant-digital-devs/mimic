// Os textos de cada aviso do sino (F-18, D-316): o tempo, a contagem do aviso agrupado, o rótulo e o erro da conta. Puro:
// recebe o instante de agora, para a lista recalcular a cada minuto sem depender do relógio aqui.
import { PRIORIDADE_DOS_EVENTOS, type AvisoNaLista, type TipoDeEvento, type VisaoDasNotificacoes } from '../../compartilhado/notificacoes';
import { CONTAGENS_DOS_AVISOS, GITHUB_SEM_GH, githubLimite, githubSemAcesso, githubSemLogin, ROTULOS_DOS_AVISOS, TEMPO_AGORA, TEMPO_ONTEM, tempoHaHoras, tempoHaMinutos } from '../../compartilhado/textos';

const MINUTO = 60_000;
const HORA = 60 * MINUTO;
const dois = (n: number): string => String(n).padStart(2, '0');

const inicioDoDia = (quando: number): number => {
  const d = new Date(quando);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** "agora" abaixo de 1 min (também no futuro), "há N min" abaixo de 60 min, "há N h" no mesmo dia, "ontem", senão "dd/mm". */
export function tempoDoAviso(quando: number, agora: number): string {
  const passado = agora - quando;
  if (!Number.isFinite(passado)) return '';
  if (passado < MINUTO) return TEMPO_AGORA;
  if (passado < HORA) return tempoHaMinutos(Math.floor(passado / MINUTO));
  const dias = Math.round((inicioDoDia(agora) - inicioDoDia(quando)) / (24 * HORA));
  if (dias === 0) return tempoHaHoras(Math.floor(passado / HORA));
  if (dias === 1) return TEMPO_ONTEM;
  const d = new Date(quando);
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`;
}

/**
 * As contagens do aviso agrupado, só com mais de um evento, na ordem da decisão 8, unidas por ", " e " e " no último
 * ("1 aprovação e 3 comentários"). Os tipos sem contagem própria (verificações, mesclada, fechada) não entram.
 */
export function contagemDoAviso(contagens: Partial<Record<TipoDeEvento, number>>): string | null {
  const total = Object.values(contagens).reduce((soma, n) => soma + (n ?? 0), 0);
  if (total <= 1) return null;
  const partes: string[] = [];
  for (const tipo of PRIORIDADE_DOS_EVENTOS) {
    const n = contagens[tipo] ?? 0;
    const formas = (CONTAGENS_DOS_AVISOS as Partial<Record<TipoDeEvento, readonly [string, string]>>)[tipo];
    if (n <= 0 || formas === undefined) continue;
    partes.push(`${n} ${n === 1 ? formas[0] : formas[1]}`);
  }
  if (partes.length === 0) return null;
  if (partes.length === 1) return partes[0]!;
  return `${partes.slice(0, -1).join(', ')} e ${partes.at(-1)!}`;
}

export const rotuloDoAviso = (aviso: Pick<AvisoNaLista, 'tipo'>): string => ROTULOS_DOS_AVISOS[aviso.tipo];

/** "HH:MM" no fuso da máquina. */
export function horaDoLimite(ate: number): string {
  const d = new Date(ate);
  return `${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/** "dd/mm/aaaa HH:MM" no fuso da máquina (a data da linha de base). */
export function dataDaLinhaDeBase(data: number): string {
  const d = new Date(data);
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

export function textoDoErro(erro: VisaoDasNotificacoes['erros'][number]): string {
  switch (erro.codigo) {
    case 'sem-gh':
      return GITHUB_SEM_GH;
    case 'sem-login':
      return githubSemLogin(erro.perfil);
    case 'sem-acesso':
      return githubSemAcesso(erro.login ?? erro.perfil ?? '');
    case 'limite':
      return githubLimite(erro.ate === null ? '' : horaDoLimite(erro.ate));
  }
}

/** Onde o foco entra quando a lista abre: o primeiro não lido; sem não lido, o primeiro aviso; vazia, nenhum. */
export function avisoInicial(visao: Pick<VisaoDasNotificacoes, 'grupos'>): string | null {
  const todos = visao.grupos.flatMap((g) => g.avisos);
  return (todos.find((a) => !a.lido) ?? todos[0])?.id ?? null;
}
