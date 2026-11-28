// De onde a loja lê o estado do principal. Cada método corresponde a um canal ou evento do contrato (`projetos.listar`,
// `avisos.listar`, `app.estado`, `pastas.abrir` com `projetos.adicionarA`, `avisos.dispensar`, `projetos.guardarInterface`, `projetos.mudou`,
// `avisos.novo`, `projetos.ativar`), com a mesma entrada e o mesmo `Resultado`. A porta deixa a loja ser testada sem Electron (D-120);
// `fonteDoPrincipal` a liga ao `window.mimic` gerado pelo preload.
import type { ApiMimic } from '../../compartilhado/canais';
import type { Resultado } from '../../compartilhado/erros';
import type { Aviso, ParcialDaInterface, VisaoDosProjetos } from './contrato';

export interface FonteDaLoja {
  listarProjetos(): Promise<Resultado<VisaoDosProjetos>>;
  listarAvisos(): Promise<Resultado<Aviso[]>>;
  estadoDoApp(): Promise<Resultado<{ administrador: boolean }>>;
  /**
   * O principal abre o seletor de pasta; cancelar, recusa e falha de leitura devolvem `null` (as duas últimas com aviso). A pasta
   * com repositórios (R-17.8) volta com a escolha, para o diálogo "Novo workspace" fazer a procura nela (R-17.9).
   */
  abrirProjeto(): Promise<Resultado<{ projetoId: string } | { escolhaId: string } | null>>;
  dispensarAviso(entrada: { id: string }): Promise<Resultado<null>>;
  /** Não gera `projetos.mudou` (D-108). */
  guardarInterface(entrada: { projetoId: string } & ParcialDaInterface): Promise<Resultado<null>>;
  /** A troca do ativo chega pela `projetos.mudou` que o principal publica. */
  ativarProjeto(entrada: { projetoId: string }): Promise<Resultado<null>>;
  /** F-17 (R-17.5): ativa o workspace e, nele, o último projeto ativo; a troca chega pela `projetos.mudou`. */
  ativarWorkspace(entrada: { workspaceId: string }): Promise<Resultado<null>>;
  aoMudarProjetos(ouvinte: (visao: VisaoDosProjetos) => void): () => void;
  aoNovoAviso(ouvinte: (aviso: Aviso) => void): () => void;
}

/** A fonte de verdade: cada método chama a função fixa do canal em `window.mimic` (nunca um canal pelo nome). */
export function fonteDoPrincipal(api: ApiMimic): FonteDaLoja {
  return {
    listarProjetos: () => api.projetos.listar({}),
    listarAvisos: () => api.avisos.listar({}),
    estadoDoApp: () => api.app.estado({}),
    // R-17.7: "Abrir pasta…" classifica a pasta no principal. A que contém repositórios vai à procura e ao diálogo "Novo
    // workspace" (R-17.8, R-17.9). Até o "Adicionar a" (tarefa 14), a pasta de projeto abre como projeto no workspace ativo, como
    // antes; a recusa já saiu com o aviso, e a raiz de workspace aberto não abre nada.
    abrirProjeto: async () => {
      const aberta = await api.pastas.abrir({});
      if (!aberta.ok) return aberta;
      const pasta = aberta.valor;
      if (pasta === null || pasta.tipo === 'recusa' || pasta.tipo === 'raiz-aberta') return { ok: true, valor: null };
      if (pasta.tipo === 'procura') return { ok: true, valor: { escolhaId: pasta.escolhaId } };
      return api.projetos.adicionarA({ escolhaId: pasta.escolhaId, workspaceId: null });
    },
    dispensarAviso: (entrada) => api.avisos.dispensar(entrada),
    guardarInterface: (entrada) => api.projetos.guardarInterface(entrada),
    ativarProjeto: (entrada) => api.projetos.ativar(entrada),
    ativarWorkspace: (entrada) => api.workspaces.ativar(entrada),
    aoMudarProjetos: (ouvinte) => api.aoEvento.projetos.mudou(ouvinte),
    aoNovoAviso: (ouvinte) => api.aoEvento.avisos.novo(ouvinte),
  } satisfies FonteDaLoja;
}
