// D-278: canais da atualização automática sobre `atualizacao/servico-de-atualizacao.ts`.
import { atualizacaoAgir, atualizacaoEstado } from '../../compartilhado/canais-atualizacao';
import { ok } from '../../compartilhado/erros';
import type { ServicoDeAtualizacao } from '../atualizacao/servico-de-atualizacao';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDaAtualizacao {
  servico: ServicoDeAtualizacao;
}

export function instalarIpcDaAtualizacao(registro: Registro, deps: DependenciasDosCanaisDaAtualizacao): void {
  registro.registrarCanal(atualizacaoEstado, () => ok(deps.servico.estado()));
  registro.registrarCanal(atualizacaoAgir, ({ acao }) => {
    // As ações levam minutos (o download): o canal responde já, e a interface acompanha pelo estado.
    if (acao === 'verificar') void deps.servico.verificar('pedida');
    else if (acao === 'baixar') void deps.servico.baixar();
    else deps.servico.reiniciar();
    return ok(null);
  });
}
