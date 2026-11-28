// D-281, F-17: canais das contas do GitHub sobre `github/servico-de-contas-do-github.ts`.
import { githubAgir, githubContas } from '../../compartilhado/canais-github';
import { ok } from '../../compartilhado/erros';
import type { ServicoDeContasDoGithub } from '../github/servico-de-contas-do-github';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoGithub {
  servico: ServicoDeContasDoGithub;
}

export function instalarIpcDoGithub(registro: Registro, deps: DependenciasDosCanaisDoGithub): void {
  registro.registrarCanal(githubContas, async (pedido) => ok(await deps.servico.estado({ soPadrao: pedido.soPadrao === true })));
  registro.registrarCanal(githubAgir, async (pedido) => {
    if (pedido.acao === 'sair') await deps.servico.sair(pedido.perfil, pedido.login);
    else if (pedido.acao === 'conectar') await deps.servico.conectar(pedido.perfil);
    else deps.servico.cancelar();
    return ok(null);
  });
}
