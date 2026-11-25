// D-281: as contas do GitHub logadas no `gh` (saída de `gh auth status --json hosts`). Só login, se é a ativa e se o login
// ainda vale; o token nunca aparece nesta saída.
import type { RespostaDoGh } from './executor-do-gh';
import { LOGIN } from './executor-do-gh';

export interface ContaDoGh {
  login: string;
  ativa: boolean;
  /** `false` quando o `gh` diz que o login não vale mais (token revogado ou expirado). */
  valida: boolean;
}

/** As contas de github.com, a ativa primeiro. Saída estranha vira lista vazia. */
export function lerContasDoGh(resposta: RespostaDoGh): ContaDoGh[] {
  // `gh auth status` sai com 1 se alguma conta tem problema, mas o JSON vem completo mesmo assim.
  if (resposta.tipo !== 'saiu' || resposta.saida.trim() === '') return [];
  let corpo: unknown;
  try {
    corpo = JSON.parse(resposta.saida);
  } catch {
    return [];
  }
  const lista = (corpo as { hosts?: Record<string, unknown> } | null)?.hosts?.['github.com'];
  if (!Array.isArray(lista)) return [];
  const contas: ContaDoGh[] = [];
  for (const item of lista as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const { login, active, state } = item as { login?: unknown; active?: unknown; state?: unknown };
    if (typeof login !== 'string' || !LOGIN.test(login) || contas.some((c) => c.login === login)) continue;
    contas.push({ login, ativa: active === true, valida: state === 'success' });
  }
  return contas.sort((a, b) => Number(b.ativa) - Number(a.ativa));
}
