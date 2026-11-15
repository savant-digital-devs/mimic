// De onde a barra de status lê o git: a `PortaDoGit` ligada às funções fixas de `window.mimic` (`git.estado` e o evento
// `git.mudou`) e o armazém único da página.
import type { ApiMimic } from '../../compartilhado/canais';
import { criarEstadoDoGit, type EstadoDoGitNaInterface } from './estado-do-git';
import type { PortaDoGit } from './porta-do-git';

/** A porta do armazém sobre a ponte do preload: cada método chama a função fixa do canal (nunca pelo nome). */
export function portaDoPrincipal(api: ApiMimic): PortaDoGit {
  return {
    estado: (e) => api.git.estado(e),
    aoMudar: (ouvinte) => api.aoEvento.git.mudou(ouvinte),
  } satisfies PortaDoGit;
}

let unico: EstadoDoGitNaInterface | null = null;

/** O armazém do git da página: um só, criado na primeira chamada. */
export function estadoDoGit(): EstadoDoGitNaInterface {
  unico ??= criarEstadoDoGit(portaDoPrincipal(window.mimic));
  return unico;
}
