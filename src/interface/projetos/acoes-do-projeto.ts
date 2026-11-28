// As ações do menu e das configurações do projeto (plano 03, tarefa 13, D-134): cada uma chama a função fixa do canal em
// `window.mimic` e não muda a tela. O resultado chega pela `projetos.mudou` que o principal publica (como `loja.ativar`,
// D-127), e a mensagem de erro, pela lista de avisos do principal (D-125, D-134). Canal que rejeita não muda nada.
import { useMemo } from 'react';
import type { ApiMimic } from '../../compartilhado/canais';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { Resultado } from '../../compartilhado/erros';
import { falhaAoMoverProjeto } from '../../compartilhado/textos';
import { avisandoFalha } from '../estado/avisando-falha';
import { coordenadorDoFechamento } from '../fechamento/fonte-do-fechamento';
import { useLoja } from '../estado/usar-loja';

export interface AcoesDoProjeto {
  /** `projetos.renomear`, com o nome já validado por `validarNome`. */
  renomear(projetoId: string, nome: string): Promise<boolean>;
  mudarCor(projetoId: string, cor: CorDeProjeto): Promise<boolean>;
  mostrarNoExplorer(projetoId: string): Promise<boolean>;
  fechar(projetoId: string): Promise<boolean>;
  removerDaLista(projetoId: string): Promise<boolean>;
  /** F-17 (R-17.10): `projetos.moverPara`; o projeto leva abas, terminais e estado. */
  moverPara(projetoId: string, workspaceId: string): Promise<boolean>;
  /** Área do indisponível (tarefa 14, R-01.11): nova verificação da pasta pela sonda. */
  tentarDeNovo(projetoId: string): Promise<boolean>;
  /** O principal abre o seletor de pasta (cancelar não muda nada); a interface nunca envia caminho (D-050). */
  localizarPasta(projetoId: string): Promise<boolean>;
}

/** `true` quando o principal respondeu `ok`; erro e canal que rejeita são `false`. */
async function feito(chamada: () => Promise<Resultado<unknown>>): Promise<boolean> {
  try {
    return (await chamada()).ok;
  } catch {
    return false;
  }
}

/**
 * As ações pelo `window.mimic`. "Mover para…" (R-17.10) não tem aviso do principal quando a gravação falha (CA-17.31): a recusa
 * vira o aviso de erro com o motivo, por `avisarErro`, como nas configurações do workspace.
 */
export function acoesDoPrincipal(api: ApiMimic, avisarErro: (texto: string) => void = () => undefined): AcoesDoProjeto {
  return {
    renomear: (projetoId, nome) => feito(() => api.projetos.renomear({ projetoId, nome })),
    mudarCor: (projetoId, cor) => feito(() => api.projetos.mudarCor({ projetoId, cor })),
    mostrarNoExplorer: (projetoId) => feito(() => api.projetos.mostrarNoExplorer({ projetoId })),
    fechar: (projetoId) => feito(() => api.projetos.fechar({ projetoId })),
    removerDaLista: (projetoId) => feito(() => api.projetos.removerDaLista({ projetoId })),
    moverPara: (projetoId, workspaceId) => avisandoFalha(avisarErro, () => api.projetos.moverPara({ projetoId, workspaceId }), falhaAoMoverProjeto),
    tentarDeNovo: (projetoId) => feito(() => api.projetos.tentarDeNovo({ projetoId })),
    localizarPasta: (projetoId) => feito(() => api.projetos.localizarPasta({ projetoId })),
  };
}

/**
 * "Fechar projeto" e "Remover da lista" pelas regras de fechamento (F-14, R-01.8, R-14.7): com o salvamento automático
 * ligado, grava antes, em silêncio; se sobrar aba não salva ou houver terminal em execução, o diálogo único pergunta
 * (CA-14.4) e só a resposta da pessoa fecha. Nada é descartado nem encerrado sem pergunta. `true` se o projeto saiu da barra.
 */
export function comRegrasDeFechamento(acoes: AcoesDoProjeto, pedir: (projetoId: string, acao: 'fechar' | 'remover') => Promise<boolean>): AcoesDoProjeto {
  return { ...acoes, fechar: (projetoId) => pedir(projetoId, 'fechar'), removerDaLista: (projetoId) => pedir(projetoId, 'remover') };
}

/** As ações ligadas ao `window.mimic` gerado pelo preload; fechar e remover da lista passam pelo coordenador do fechamento. */
export function useAcoesDoProjeto(): AcoesDoProjeto {
  const loja = useLoja();
  return useMemo(() => comRegrasDeFechamento(acoesDoPrincipal(window.mimic, (texto) => loja.avisarErro(texto)), (projetoId, acao) => coordenadorDoFechamento(loja).pedir({ tipo: 'projeto', projetoId, acao })), [loja]);
}
