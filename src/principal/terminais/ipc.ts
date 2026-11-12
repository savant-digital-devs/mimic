// Ligação do supervisor de terminais com a interface, pelo contrato (src/compartilhado/canais.ts): lista os terminais,
// concede a porta de comunicação direta com o processo de terminais e avisa as janelas quando o estado de um terminal
// muda. A interface nunca cria nem encerra.
import { terminaisListar, terminaisMudou, terminaisPedirPorta, terminaisPortaConcedida } from '../../compartilhado/canais';
import { falha, ok } from '../../compartilhado/erros';
import type { Registro } from '../canais/registrar';
import type { Supervisor } from './supervisor';

/** Enquanto não há cadastro de projetos (outra fatia), todos os terminais pertencem a este projeto. */
export const PROJETO_PROVISORIO = 'provisorio';

export function instalarIpcDeTerminais(registro: Registro, supervisor: Supervisor): void {
  const existe = (terminalId: string): boolean => supervisor.listar(PROJETO_PROVISORIO).some((terminal) => terminal.id === terminalId);
  const entregarPorta = registro.emissor(terminaisPortaConcedida);
  const avisarMudanca = registro.emissor(terminaisMudou);

  registro.registrarCanal(terminaisListar, () => ok(supervisor.listar(PROJETO_PROVISORIO).map(({ id, estado }) => ({ id, estado }))));

  registro.registrarCanal(terminaisPedirPorta, async ({ terminalId, pedidoId }, { remetente }) => {
    if (!existe(terminalId)) return falha('NAO_ENCONTRADO', 'Terminal não encontrado.');
    const porta = await supervisor.conceder(terminalId);
    // O identificador do pedido volta junto: é ele que casa a porta com quem a pediu (dois pedidos do mesmo terminal são comuns).
    entregarPorta.para(remetente, { terminalId, pedidoId }, [porta]);
    return ok(null);
  });

  supervisor.aoMudar((terminal) => avisarMudanca.paraTodos({ id: terminal.id, estado: terminal.estado }));
}
