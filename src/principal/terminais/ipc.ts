// Ligação do supervisor de terminais com a interface, pelo contrato (src/compartilhado/canais-terminais.ts): as abas de
// terminal de cada projeto, criar (só com o projeto, R-05.15), fechar, reiniciar e a porta de comunicação direta com o
// processo de terminais. Shell, argumentos, pasta e ambiente nunca vêm da interface: saem do supervisor e do cadastro de
// projetos. Cada mudança de um terminal publica a lista inteira das abas do projeto dele (`terminais.mudou`).
import {
  terminaisAtivar,
  terminaisCriar,
  terminaisDispensarFaixa,
  terminaisFechar,
  terminaisListar,
  terminaisMudou,
  terminaisPedirPorta,
  terminaisPortaConcedida,
  terminaisReiniciar,
  terminaisRetomar,
} from '../../compartilhado/canais-terminais';
import { falha, ok } from '../../compartilhado/erros';
import { LIMITE_DE_TERMINAIS_POR_PROJETO, type AbaDeTerminal } from '../../compartilhado/terminais/aba';
import type { Registro } from '../canais/registrar';
import type { ServicoDeProjetos } from '../projetos/servico';
import { abaDoTerminal } from './aba';
import type { TerminaisGuardados } from './guardados';
import type { Supervisor } from './supervisor';

/** Dono dos terminais que o artefato de teste cria sem projeto ativo (abrem na pasta de dados do Mimic). */
export const PROJETO_PROVISORIO = 'provisorio';

export interface DependenciasDosCanaisDeTerminais {
  supervisor: Pick<Supervisor, 'abas' | 'obter' | 'abrir' | 'reiniciar' | 'retomar' | 'podeRetomar' | 'dispensarFaixa' | 'naoVoltaram' | 'fechar' | 'conceder' | 'aoMudar' | 'terminaisComPerfilAnterior'>;
  servico: Pick<ServicoDeProjetos, 'visao' | 'raizDe' | 'aoMudar'>;
  /** A aba ativa de cada projeto vai para `terminais.json` (F-19), e a que o principal conhece volta em cada aba (`ativa`). */
  guardados: Pick<TerminaisGuardados, 'ativar' | 'abaAtiva'>;
}

export function instalarIpcDeTerminais(registro: Registro, { supervisor, servico, guardados }: DependenciasDosCanaisDeTerminais): void {
  const entregarPorta = registro.emissor(terminaisPortaConcedida);
  const avisarMudanca = registro.emissor(terminaisMudou);

  const projetoAberto = (projetoId: string) => servico.visao().projetos.find((p) => p.id === projetoId);
  /** O perfil atual do workspace do projeto (R-17.13); `null` em "Nenhum" e para o projeto fora da visão. */
  const perfilAtual = (projetoId: string): string | null => {
    const visao = servico.visao();
    const workspaceId = visao.projetos.find((p) => p.id === projetoId)?.workspaceId;
    return visao.workspaces.find((w) => w.id === workspaceId)?.perfil ?? null;
  };
  const abasDe = (projetoId: string): AbaDeTerminal[] => {
    const ativa = guardados.abaAtiva(projetoId);
    const anteriores = new Set(supervisor.terminaisComPerfilAnterior(projetoId, perfilAtual(projetoId)));
    return supervisor
      .abas(projetoId)
      .slice(0, LIMITE_DE_TERMINAIS_POR_PROJETO)
      .map((terminal) => abaDoTerminal(terminal, terminal.numero === ativa, supervisor.naoVoltaram(projetoId), anteriores.has(terminal.id)));
  };

  /** A última lista publicada de cada projeto: mudança do terminal que não muda a aba (PID, aba já fechada) não vira evento. */
  const publicadas = new Map<string, string>();
  const publicar = (projetoId: string): void => {
    const terminais = abasDe(projetoId);
    const retrato = JSON.stringify(terminais);
    if (publicadas.get(projetoId) === retrato) return;
    publicadas.set(projetoId, retrato);
    avisarMudanca.paraTodos({ projetoId, terminais });
  };
  supervisor.aoMudar((terminal) => publicar(terminal.projetoId));

  /** O shell sobe em segundo plano: a aba já existe em `iniciando`. Quem observa o terminal vivo é o supervisor. */
  const acompanhar = (aberto: ReturnType<Supervisor['abrir']>): string => aberto.terminal.id;

  // R-01.8: projeto que sai da barra (fechado ou removido da lista) perde as abas; o serviço de projetos já encerra os shells.
  let abertos = new Set(servico.visao().projetos.map((p) => p.id));
  servico.aoMudar((visao) => {
    const agora = new Set(visao.projetos.map((p) => p.id));
    for (const projetoId of abertos) {
      if (agora.has(projetoId)) continue;
      for (const terminal of supervisor.abas(projetoId)) void supervisor.fechar(terminal.id);
      publicadas.delete(projetoId);
    }
    abertos = agora;
    // Perfil do workspace trocado ou projeto movido (R-17.13): a marca "perfil anterior" das abas acompanha (sem mudança, sem evento).
    for (const projetoId of agora) if (publicadas.has(projetoId)) publicar(projetoId);
  });

  registro.registrarCanal(terminaisListar, ({ projetoId }) => {
    // Só projeto aberto: o fechado e o id desconhecido não dizem nem se existem.
    if (!projetoAberto(projetoId)) return falha('NAO_ENCONTRADO');
    return ok(abasDe(projetoId));
  });

  registro.registrarCanal(terminaisCriar, ({ projetoId }) => {
    const projeto = projetoAberto(projetoId);
    if (!projeto) return falha('NAO_ENCONTRADO');
    // O terminal abre na pasta do projeto (R-05.1): sem pasta disponível, não há onde abrir.
    if (servico.raizDe(projetoId, projeto.pastaId) === null) return falha('UNIDADE_INDISPONIVEL');
    if (supervisor.abas(projetoId).length >= LIMITE_DE_TERMINAIS_POR_PROJETO) return falha('INESPERADO', 'O projeto já tem terminais demais abertos.');
    return ok({ terminalId: acompanhar(supervisor.abrir(projetoId)) });
  });

  registro.registrarCanal(terminaisFechar, ({ terminalId }) => {
    if (!supervisor.obter(terminalId)) return falha('NAO_ENCONTRADO', 'Terminal não encontrado.');
    // A aba sai da lista na hora; o encerramento do shell e da árvore dele (até 3 s, R-05.10) segue em segundo plano.
    void supervisor.fechar(terminalId);
    return ok(null);
  });

  registro.registrarCanal(terminaisReiniciar, ({ terminalId }) => {
    const terminal = supervisor.obter(terminalId);
    if (!terminal) return falha('NAO_ENCONTRADO', 'Terminal não encontrado.');
    const projeto = projetoAberto(terminal.projetoId);
    if (!projeto) return falha('NAO_ENCONTRADO', 'Terminal não encontrado.');
    const novo = supervisor.reiniciar(terminalId);
    // Só terminal encerrado ou que falhou é reiniciado; o vivo continua como está.
    if (!novo) return falha('ENTRADA_INVALIDA', 'O terminal ainda não terminou.');
    return ok({ terminalId: acompanhar(novo) });
  });

  registro.registrarCanal(terminaisAtivar, ({ terminalId }) => {
    const terminal = supervisor.obter(terminalId);
    if (!terminal) return falha('NAO_ENCONTRADO', 'Terminal não encontrado.');
    guardados.ativar(terminal.projetoId, terminal.numero);
    return ok(null);
  });

  registro.registrarCanal(terminaisRetomar, async ({ terminalId }) => {
    const terminal = supervisor.obter(terminalId);
    if (!terminal || !projetoAberto(terminal.projetoId)) return falha('NAO_ENCONTRADO', 'Terminal não encontrado.');
    // Só a aba cuja sessão ainda não foi retomada nesta partida (o estado é da sessão, não da faixa); o botão é o gesto da pessoa (R-19.6).
    if (!supervisor.podeRetomar(terminalId)) return falha('ENTRADA_INVALIDA', 'Esta aba não tem sessão do Claude a retomar.');
    const novo = await supervisor.retomar(terminalId);
    if (!novo) return falha('NAO_ENCONTRADO', 'Não foi possível retomar a sessão do Claude.');
    return ok({ terminalId: acompanhar(novo) });
  });

  registro.registrarCanal(terminaisDispensarFaixa, ({ terminalId }) => {
    if (!supervisor.dispensarFaixa(terminalId)) return falha('NAO_ENCONTRADO', 'Terminal não encontrado.');
    return ok(null);
  });

  registro.registrarCanal(terminaisPedirPorta, async ({ terminalId, pedidoId }, { remetente }) => {
    if (!supervisor.obter(terminalId)) return falha('NAO_ENCONTRADO', 'Terminal não encontrado.');
    const porta = await supervisor.conceder(terminalId);
    // O identificador do pedido volta junto: é ele que casa a porta com quem a pediu (dois pedidos do mesmo terminal são comuns).
    entregarPorta.para(remetente, { terminalId, pedidoId }, [porta]);
    return ok(null);
  });
}
