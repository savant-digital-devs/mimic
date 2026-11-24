// Canal e evento da branch na barra de status (F-10; fatia 04) sobre o gerente da leitura de git. A interface só manda o id
// do projeto (D-050): nenhum caminho nem argumento do git vem dela, e a resposta leva só o estado (nome da branch ou hash
// curto, contagens e um motivo de lista fechada), nunca caminho absoluto.
import { falha, ok } from '../../compartilhado/erros';
import { gitDetalhes, gitEstado, gitMudou } from '../../compartilhado/canais-git';
import type { LeitorDeDetalhes } from '../git/detalhes';
import type { GerenteDeGit } from '../git/gerente-de-git';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoGit {
  servico: Pick<ServicoDeProjetos, 'visao' | 'raizDe'>;
  gerente: Pick<GerenteDeGit, 'estado' | 'aoMudar'>;
  /** D-258: branches e arquivos alterados do menu da branch. */
  detalhes: LeitorDeDetalhes;
}

export function instalarIpcDoGit(registro: Registro, deps: DependenciasDosCanaisDoGit): void {
  const { servico, gerente } = deps;

  const mudou = registro.emissor(gitMudou);
  gerente.aoMudar((m) => mudou.paraTodos(m));

  registro.registrarCanal(gitEstado, ({ projetoId }) => {
    // Só projeto aberto: o fechado e o id desconhecido não dizem nem se existem.
    if (!servico.visao().projetos.some((p) => p.id === projetoId)) return falha('NAO_ENCONTRADO');
    return ok({ estado: gerente.estado(projetoId) });
  });

  registro.registrarCanal(gitDetalhes, async ({ projetoId }) => {
    const projetos = servico.visao().projetos;
    const projeto = projetos.find((p) => p.id === projetoId);
    if (!projeto) return falha('NAO_ENCONTRADO');
    const raiz = servico.raizDe(projeto.id, projeto.pastaId);
    if (raiz === null) return ok({ detalhes: null });
    const pastas = projetos.map((p) => servico.raizDe(p.id, p.pastaId)).filter((r): r is string => r !== null);
    return ok({ detalhes: await deps.detalhes.ler(raiz, pastas) });
  });
}
