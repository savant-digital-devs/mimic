// D-281: canais das contas do GitHub sobre `github/servico-de-contas-do-github.ts`.
import { githubAgir, githubContaDoProjeto, githubContas } from '../../compartilhado/canais-github';
import { falha, ok } from '../../compartilhado/erros';
import type { ServicoDeContasDoGithub } from '../github/servico-de-contas-do-github';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoGithub {
  servico: ServicoDeContasDoGithub;
  existe(projetoId: string): boolean;
}

export function instalarIpcDoGithub(registro: Registro, deps: DependenciasDosCanaisDoGithub): void {
  registro.registrarCanal(githubContas, async () => ok(await deps.servico.estado()));
  registro.registrarCanal(githubAgir, async (pedido) => {
    if (pedido.acao === 'trocar') await deps.servico.trocar(pedido.login);
    else if (pedido.acao === 'sair') await deps.servico.sair(pedido.login);
    else if (pedido.acao === 'conectar') await deps.servico.conectar();
    else deps.servico.cancelar();
    return ok(null);
  });
  registro.registrarCanal(githubContaDoProjeto, ({ projetoId, login }) => {
    if (!deps.existe(projetoId)) return falha('NAO_ENCONTRADO');
    deps.servico.definirContaDoProjeto(projetoId, login);
    return ok(null);
  });
}
