// De onde a loja lê o estado do principal. Cada método corresponde a um canal ou evento do contrato (`projetos.listar`,
// `avisos.listar`, `app.estado`, `projetos.abrir`, `avisos.dispensar`, `projetos.guardarInterface`, `projetos.mudou`,
// `avisos.novo`, `projetos.ativar`), com a mesma entrada e o mesmo `Resultado`. A porta deixa a loja ser testada sem Electron (D-120);
// `fonteDoPrincipal` a liga ao `window.mimic` gerado pelo preload.
import type { ApiMimic } from '../../compartilhado/canais';
import type { Resultado } from '../../compartilhado/erros';
import type { Aviso, ParcialDaInterface, VisaoDosProjetos } from './contrato';

export interface FonteDaLoja {
  listarProjetos(): Promise<Resultado<VisaoDosProjetos>>;
  listarAvisos(): Promise<Resultado<Aviso[]>>;
  estadoDoApp(): Promise<Resultado<{ administrador: boolean }>>;
  /** O principal abre o seletor de pasta; cancelar, recusa e falha de leitura devolvem `null` (as duas últimas com aviso). */
  abrirProjeto(): Promise<Resultado<{ projetoId: string } | null>>;
  dispensarAviso(entrada: { id: string }): Promise<Resultado<null>>;
  /** Não gera `projetos.mudou` (D-108). */
  guardarInterface(entrada: { projetoId: string } & ParcialDaInterface): Promise<Resultado<null>>;
  /** A troca do ativo chega pela `projetos.mudou` que o principal publica. */
  ativarProjeto(entrada: { projetoId: string }): Promise<Resultado<null>>;
  aoMudarProjetos(ouvinte: (visao: VisaoDosProjetos) => void): () => void;
  aoNovoAviso(ouvinte: (aviso: Aviso) => void): () => void;
}

/** A fonte de verdade: cada método chama a função fixa do canal em `window.mimic` (nunca um canal pelo nome). */
export function fonteDoPrincipal(api: ApiMimic): FonteDaLoja {
  return {
    listarProjetos: () => api.projetos.listar({}),
    listarAvisos: () => api.avisos.listar({}),
    estadoDoApp: () => api.app.estado({}),
    abrirProjeto: () => api.projetos.abrir({}),
    dispensarAviso: (entrada) => api.avisos.dispensar(entrada),
    guardarInterface: (entrada) => api.projetos.guardarInterface(entrada),
    ativarProjeto: (entrada) => api.projetos.ativar(entrada),
    aoMudarProjetos: (ouvinte) => api.aoEvento.projetos.mudou(ouvinte),
    aoNovoAviso: (ouvinte) => api.aoEvento.avisos.novo(ouvinte),
  } satisfies FonteDaLoja;
}
