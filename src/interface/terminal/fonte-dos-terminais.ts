// De onde a área de terminais fala com o principal: a `PortaDosTerminais` ligada às funções fixas de `window.mimic` (os
// canais `terminais.*` e o evento `terminais.mudou`), o armazém único da página e os serviços que cada sessão de terminal
// usa fora dela (área de transferência e links, sempre pelo principal: D-163, D-164).
import type { ApiMimic } from '../../compartilhado/canais';
import type { Resultado } from '../../compartilhado/erros';
import { criarEstadoDosTerminais, type EstadoDosTerminais, type PortaDosTerminais } from './estado-dos-terminais';

/** A porta do armazém sobre a ponte do preload: cada método chama a função fixa do canal (nunca pelo nome). */
export function portaDoPrincipal(api: ApiMimic): PortaDosTerminais {
  return {
    listar: (e) => api.terminais.listar(e),
    criar: (e) => api.terminais.criar(e),
    fechar: (e) => api.terminais.fechar(e),
    reiniciar: (e) => api.terminais.reiniciar(e),
    ativar: (e) => api.terminais.ativar(e),
    retomar: (e) => api.terminais.retomar(e),
    dispensarFaixa: (e) => api.terminais.dispensarFaixa(e),
    aoMudar: (ouvinte) => api.aoEvento.terminais.mudou(ouvinte),
  } satisfies PortaDosTerminais;
}

let unico: EstadoDosTerminais | null = null;

/** O armazém dos terminais da página: um só, criado na primeira chamada. */
export function estadoDosTerminais(): EstadoDosTerminais {
  unico ??= criarEstadoDosTerminais(portaDoPrincipal(window.mimic));
  return unico;
}

/** O que a sessão de terminal pede ao principal além da porta: copiar, colar e abrir link. */
export interface SistemaDoTerminal {
  lerAreaDeTransferencia(): Promise<Resultado<{ texto: string }>>;
  escreverNaAreaDeTransferencia(texto: string): Promise<Resultado<null>>;
  /** `aberto: false`: o principal bloqueou o link e já publicou o aviso "Link bloqueado: <esquema>". */
  abrirLink(url: string): Promise<Resultado<{ aberto: boolean }>>;
}

export function sistemaDoPrincipal(api: ApiMimic): SistemaDoTerminal {
  return {
    lerAreaDeTransferencia: () => api.areaDeTransferencia.ler({}),
    escreverNaAreaDeTransferencia: (texto) => api.areaDeTransferencia.escrever({ texto }),
    abrirLink: (url) => api.links.abrir({ url }),
  } satisfies SistemaDoTerminal;
}
