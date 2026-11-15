// A porta por onde o estado do git fala com o principal: a mesma forma do canal `git.estado` e do evento `git.mudou`
// (fatia 04). O armazém só conhece esta interface; quem a liga ao `window.mimic` é `fonte-do-git.ts`. A interface manda só
// o `projetoId`, nunca caminho (D-050).
import type { Resultado } from '../../compartilhado/erros';
import type { EstadoDoGit, MudancaDoGit } from '../../compartilhado/git/estado';

export interface PortaDoGit {
  estado(e: { projetoId: string }): Promise<Resultado<{ estado: EstadoDoGit | null }>>;
  /** Assina `git.mudou`; devolve a função que cancela a assinatura. */
  aoMudar(ouvinte: (m: MudancaDoGit) => void): () => void;
}
