// Armazém do estado git na interface (F-10): o último estado de cada projeto aberto, guardado pela sessão da página, para a
// barra de status mostrar na hora o do projeto ativo ao trocar (CA-10.3). Alimentado pelo evento `git.mudou` (de todos os
// projetos) e, na primeira vez que um projeto aparece na barra, por um pedido de `git.estado` — a página pode ter carregado
// depois de o principal já ter lido. Sem React e sem `window`: a porta é injetada, para testar sem Electron.
import type { EstadoDoGit } from '../../compartilhado/git/estado';
import type { PortaDoGit } from './porta-do-git';

export interface EstadoDoGitNaInterface {
  /** O estado do projeto, ou `null` antes da primeira leitura (R-10.2: nada aparece). A mesma referência enquanto não muda. */
  retrato(projetoId: string): EstadoDoGit | null;
  assinar(ouvinte: () => void): () => void;
  /** Pede ao principal o estado do projeto, uma vez por projeto; depois valem os eventos. */
  pedir(projetoId: string): void;
  /** O projeto saiu da barra: a memória dele some (reaberto, pede de novo). */
  esquecer(projetoId: string): void;
}

export function criarEstadoDoGit(porta: PortaDoGit): EstadoDoGitNaInterface {
  const estados = new Map<string, EstadoDoGit>();
  /** Sobe a cada evento do projeto: a resposta de um pedido feito antes de um evento não o sobrescreve. */
  const versoes = new Map<string, number>();
  const pedidos = new Set<string>();
  const ouvintes = new Set<() => void>();

  const avisar = (): void => {
    for (const ouvinte of [...ouvintes]) ouvinte();
  };

  const guardar = (projetoId: string, estado: EstadoDoGit | null): void => {
    if (estado === null) {
      if (!estados.delete(projetoId)) return;
    } else {
      estados.set(projetoId, estado);
    }
    avisar();
  };

  porta.aoMudar(({ projetoId, estado }) => {
    versoes.set(projetoId, (versoes.get(projetoId) ?? 0) + 1);
    guardar(projetoId, estado);
  });

  return {
    retrato: (projetoId) => estados.get(projetoId) ?? null,

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    pedir(projetoId) {
      if (pedidos.has(projetoId)) return;
      pedidos.add(projetoId);
      const versao = versoes.get(projetoId) ?? 0;
      void porta.estado({ projetoId }).then(
        (resposta) => {
          // Falhou, o projeto foi esquecido ou chegou evento mais novo no caminho: a resposta não vale.
          if (!pedidos.has(projetoId) || (versoes.get(projetoId) ?? 0) !== versao) return;
          if (!resposta.ok) {
            pedidos.delete(projetoId);
            return;
          }
          guardar(projetoId, resposta.valor.estado);
        },
        () => {
          pedidos.delete(projetoId);
        },
      );
    },

    esquecer(projetoId) {
      pedidos.delete(projetoId);
      versoes.delete(projetoId);
      guardar(projetoId, null);
    },
  };
}
