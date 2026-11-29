// F-18 (D-316): canais e evento do sino sobre `notificacoes/servico-de-notificacoes.ts`. A interface manda só ids.
import {
  notificacoesAbrir,
  notificacoesEstado,
  notificacoesMarcarLido,
  notificacoesMarcarTodos,
  notificacoesMudou,
  notificacoesTerminalVisivel,
} from '../../compartilhado/canais-notificacoes';
import { falha, ok } from '../../compartilhado/erros';
import type { ServicoDeNotificacoes } from '../notificacoes/servico-de-notificacoes';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDasNotificacoes {
  servico: Pick<ServicoDeNotificacoes, 'visao' | 'aoMudar' | 'marcarLido' | 'marcarTodos' | 'terminalVisivel' | 'abrir'>;
}

export function instalarIpcDasNotificacoes(registro: Registro, deps: DependenciasDosCanaisDasNotificacoes): void {
  const mudou = registro.emissor(notificacoesMudou);
  deps.servico.aoMudar((visao) => mudou.paraTodos(visao));
  registro.registrarCanal(notificacoesEstado, () => ok(deps.servico.visao()));
  registro.registrarCanal(notificacoesMarcarLido, ({ avisoId }) => (deps.servico.marcarLido(avisoId) ? ok(null) : falha('NAO_ENCONTRADO')));
  registro.registrarCanal(notificacoesMarcarTodos, () => {
    deps.servico.marcarTodos();
    return ok(null);
  });
  registro.registrarCanal(notificacoesTerminalVisivel, ({ terminalId }) => (deps.servico.terminalVisivel(terminalId) ? ok(null) : falha('NAO_ENCONTRADO')));
  registro.registrarCanal(notificacoesAbrir, async ({ avisoId }) => ok(await deps.servico.abrir(avisoId)));
}
