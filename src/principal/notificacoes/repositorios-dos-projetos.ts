// F-18 (D-316, decisão 7): o repositório do GitHub de cada projeto aberto, lido pelo mesmo leitor de remoto do painel de PR
// (o do upstream da branch, ou `origin`). Só `tipo: 'github'` vale; relido quando a branch ou a lista de projetos muda. Só em
// memória: dono e nome nunca vão a disco nem a log por aqui.
import type { LeitorDeRemoto } from '../git/remoto';

export interface RepositoriosDosProjetos {
  atualizar(projetos: readonly { id: string; raiz: string }[]): Promise<void>;
  de(projetoId: string): { dono: string; nome: string } | null;
}

export interface DependenciasDosRepositorios {
  remoto: LeitorDeRemoto;
  branch(projetoId: string): string | null;
  pastasDeProjeto(): string[];
}

export function repositoriosDosProjetos(deps: DependenciasDosRepositorios): RepositoriosDosProjetos {
  /** Por projeto: a leitura de que raiz e branch, e o resultado (até a leitura terminar, o da anterior não vale). */
  const lidos = new Map<string, { chave: string; repositorio: { dono: string; nome: string } | null }>();

  return {
    async atualizar(projetos) {
      const ids = new Set(projetos.map((p) => p.id));
      for (const id of [...lidos.keys()]) if (!ids.has(id)) lidos.delete(id);
      await Promise.all(
        projetos.map(async ({ id, raiz }) => {
          const branch = deps.branch(id);
          const chave = `${raiz}\0${branch ?? ''}`;
          if (lidos.get(id)?.chave === chave) return;
          const estado = { chave, repositorio: null as { dono: string; nome: string } | null };
          lidos.set(id, estado);
          if (branch === null) return;
          try {
            const remoto = await deps.remoto.ler(raiz, deps.pastasDeProjeto(), branch);
            // Uma leitura mais nova (outra branch, projeto fechado) passou na frente: esta é descartada.
            if (lidos.get(id) !== estado) return;
            estado.repositorio = remoto.tipo === 'github' ? { dono: remoto.dono, nome: remoto.nome } : null;
          } catch {
            // O leitor nunca rejeita; se rejeitar, fica sem repositório.
          }
        }),
      );
    },
    de(projetoId) {
      const repositorio = lidos.get(projetoId)?.repositorio ?? null;
      return repositorio ? { ...repositorio } : null;
    },
  };
}
