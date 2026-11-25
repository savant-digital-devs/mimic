// D-277: canais das contas de IA sobre `contas/servico-de-contas.ts`.
import { contasAlterar, contasConectar, contasListar } from '../../compartilhado/canais-contas';
import { ok } from '../../compartilhado/erros';
import type { ServicoDeContas } from '../contas/servico-de-contas';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDasContas {
  servico: ServicoDeContas;
}

export function instalarIpcDasContas(registro: Registro, deps: DependenciasDosCanaisDasContas): void {
  registro.registrarCanal(contasListar, async ({ forcar }) => ok({ contas: await deps.servico.listar(forcar) }));
  registro.registrarCanal(contasConectar, ({ provedor, apelido }) => deps.servico.conectar(provedor, apelido));
  registro.registrarCanal(contasAlterar, (alteracao) => deps.servico.alterar(alteracao));
}
