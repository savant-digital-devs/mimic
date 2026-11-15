// De onde o painel de contexto lê: a `PortaDoContexto` ligada às funções fixas de `window.mimic` (os canais `contexto.*` e
// `clickup.*` e os dois eventos) e o armazém único da página.
import type { ApiMimic } from '../../compartilhado/canais';
import { criarEstadoDoContexto, type EstadoDoContextoNaInterface, type PortaDoContexto } from './estado-do-contexto';

/** A porta do armazém sobre a ponte do preload: cada método chama a função fixa do canal (nunca pelo nome). */
export function portaDoPrincipal(api: ApiMimic): PortaDoContexto {
  return {
    estado: (e) => api.contexto.estado(e),
    atualizar: (e) => api.contexto.atualizar(e),
    vincular: (e) => api.contexto.vincular(e),
    desvincular: (e) => api.contexto.desvincular(e),
    definirModelo: (e) => api.contexto.definirModelo(e),
    abrirFora: (e) => api.contexto.abrirFora(e),
    estadoDoClickUp: () => api.clickup.estado({}),
    guardarToken: (e) => api.clickup.guardarToken(e),
    removerToken: () => api.clickup.removerToken({}),
    aoMudar: (ouvinte) => api.aoEvento.contexto.mudou(ouvinte),
    aoMudarClickUp: (ouvinte) => api.aoEvento.clickup.mudou(ouvinte),
  } satisfies PortaDoContexto;
}

let unico: EstadoDoContextoNaInterface | null = null;

/** O armazém do painel de contexto da página: um só, criado na primeira chamada. */
export function estadoDoContexto(): EstadoDoContextoNaInterface {
  unico ??= criarEstadoDoContexto(portaDoPrincipal(window.mimic));
  return unico;
}
