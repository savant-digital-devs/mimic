// As ações do menu e das configurações do projeto (plano 03, tarefa 13, D-134): cada uma chama a função fixa do canal em
// `window.mimic` e não muda a tela. O resultado chega pela `projetos.mudou` que o principal publica (como `loja.ativar`,
// D-127), e a mensagem de erro, pela lista de avisos do principal (D-125, D-134). Canal que rejeita não muda nada.
import { useMemo } from 'react';
import type { ApiMimic } from '../../compartilhado/canais';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { Resultado } from '../../compartilhado/erros';
import { projetoComArquivosNaoSalvos } from '../../compartilhado/textos';
import { estadoDoEditor, salvamentoDoEditor } from '../editor/fonte-do-editor';
import { useLoja } from '../estado/usar-loja';

export interface AcoesDoProjeto {
  /** `projetos.renomear`, com o nome já validado por `validarNome`. */
  renomear(projetoId: string, nome: string): Promise<boolean>;
  mudarCor(projetoId: string, cor: CorDeProjeto): Promise<boolean>;
  mostrarNoExplorer(projetoId: string): Promise<boolean>;
  fechar(projetoId: string): Promise<boolean>;
  removerDaLista(projetoId: string): Promise<boolean>;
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

export function acoesDoPrincipal(api: ApiMimic): AcoesDoProjeto {
  return {
    renomear: (projetoId, nome) => feito(() => api.projetos.renomear({ projetoId, nome })),
    mudarCor: (projetoId, cor) => feito(() => api.projetos.mudarCor({ projetoId, cor })),
    mostrarNoExplorer: (projetoId) => feito(() => api.projetos.mostrarNoExplorer({ projetoId })),
    fechar: (projetoId) => feito(() => api.projetos.fechar({ projetoId })),
    removerDaLista: (projetoId) => feito(() => api.projetos.removerDaLista({ projetoId })),
    tentarDeNovo: (projetoId) => feito(() => api.projetos.tentarDeNovo({ projetoId })),
    localizarPasta: (projetoId) => feito(() => api.projetos.localizarPasta({ projetoId })),
  };
}

/** O que "Fechar projeto" precisa saber das abas do editor do projeto antes de pedir o fechamento ao principal. */
export interface AbasAoFecharProjeto {
  /** Com o salvamento automático ligado, grava as abas sujas que ele pode gravar (R-08.1); desligado, não faz nada. */
  gravar(projetoId: string): Promise<void>;
  /** Quantas abas do projeto continuam com texto não salvo. */
  naoSalvas(projetoId: string): number;
  /** Diz à pessoa por que o projeto não fechou. */
  avisar(projetoId: string, naoSalvas: number): void;
}

/**
 * "Fechar projeto" sem perder texto (D-058, CA-08.2): com o salvamento automático ligado, grava antes, em silêncio. Se ainda
 * sobrar aba não salva (ele está desligado, a gravação falhou, a aba está em conflito ou o arquivo foi apagado no disco), o
 * projeto não fecha e um aviso diz por quê: nada é descartado em silêncio. O aviso único que lista arquivos e terminais, com
 * "Salvar tudo e fechar", é da fatia 08 (F-14). "Remover da lista" não passa por aqui: o projeto indisponível não tem a área
 * do editor na tela para a pessoa resolver as abas.
 */
export function fecharSemPerderTexto(acoes: AcoesDoProjeto, abas: AbasAoFecharProjeto): AcoesDoProjeto {
  return {
    ...acoes,
    async fechar(projetoId) {
      await abas.gravar(projetoId);
      const restantes = abas.naoSalvas(projetoId);
      if (restantes > 0) {
        abas.avisar(projetoId, restantes);
        return false;
      }
      return acoes.fechar(projetoId);
    },
  };
}

/** As ações ligadas ao `window.mimic` gerado pelo preload, com a guarda das abas não salvas em "Fechar projeto". */
export function useAcoesDoProjeto(): AcoesDoProjeto {
  const loja = useLoja();
  return useMemo(
    () =>
      fecharSemPerderTexto(acoesDoPrincipal(window.mimic), {
        gravar: (projetoId) => salvamentoDoEditor().gravarDoProjeto(projetoId),
        naoSalvas: (projetoId) => estadoDoEditor().doProjeto(projetoId).abas.filter((aba) => aba.suja).length,
        avisar: (projetoId, naoSalvas) => {
          const nome = loja.obter().projetos.projetos.find((p) => p.id === projetoId)?.nome ?? '';
          loja.avisarErro(projetoComArquivosNaoSalvos(nome, naoSalvas));
        },
      }),
    [loja],
  );
}
