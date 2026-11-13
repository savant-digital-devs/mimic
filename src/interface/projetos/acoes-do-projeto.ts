// As ações do menu e das configurações do projeto (plano 03, tarefa 13, D-136): cada uma chama a função fixa do canal em
// `window.mimic` e não muda a tela. O resultado chega pela `projetos.mudou` que o principal publica (como `loja.ativar`,
// D-127), e a mensagem de erro, pela lista de avisos do principal (D-125, D-136). Canal que rejeita não muda nada.
import { useMemo } from 'react';
import type { ApiMimic } from '../../compartilhado/canais';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { Resultado } from '../../compartilhado/erros';

export interface AcoesDoProjeto {
  /** `projetos.renomear`, com o nome já validado por `validarNome`. */
  renomear(projetoId: string, nome: string): Promise<boolean>;
  mudarCor(projetoId: string, cor: CorDeProjeto): Promise<boolean>;
  mostrarNoExplorer(projetoId: string): Promise<boolean>;
  fechar(projetoId: string): Promise<boolean>;
  removerDaLista(projetoId: string): Promise<boolean>;
}

/** `true` quando o principal respondeu `ok`; erro e canal que rejeita são `false`. */
async function feito(chamada: () => Promise<Resultado<unknown>>): Promise<boolean> {
  try {
    return (await chamada()).ok;
  } catch {
    return false;
  }
}

export function acoesDoPrincipal(api: ApiMimic): AcoesDoProjeto {
  return {
    renomear: (projetoId, nome) => feito(() => api.projetos.renomear({ projetoId, nome })),
    mudarCor: (projetoId, cor) => feito(() => api.projetos.mudarCor({ projetoId, cor })),
    mostrarNoExplorer: (projetoId) => feito(() => api.projetos.mostrarNoExplorer({ projetoId })),
    fechar: (projetoId) => feito(() => api.projetos.fechar({ projetoId })),
    removerDaLista: (projetoId) => feito(() => api.projetos.removerDaLista({ projetoId })),
  };
}

/** As ações ligadas ao `window.mimic` gerado pelo preload. */
export function useAcoesDoProjeto(): AcoesDoProjeto {
  return useMemo(() => acoesDoPrincipal(window.mimic), []);
}
