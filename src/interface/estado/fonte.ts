// De onde a loja lê o estado do principal. Cada método corresponde a um canal ou evento do contrato (`projetos.listar`,
// `avisos.listar`, `app.estado`, `pastas.abrir` com `projetos.adicionarA`, `avisos.dispensar`, `projetos.guardarInterface`, `projetos.mudou`,
// `avisos.novo`, `projetos.ativar`), com a mesma entrada e o mesmo `Resultado`. A porta deixa a loja ser testada sem Electron (D-120);
// `fonteDoPrincipal` a liga ao `window.mimic` gerado pelo preload.
import type { ApiMimic } from '../../compartilhado/canais';
import type { Resultado } from '../../compartilhado/erros';
import type { Aviso, ParcialDaInterface, VisaoDosProjetos } from './contrato';

/**
 * F-17 (R-17.7): o que fazer com a pasta escolhida em "Abrir pasta…". `projeto`: vira um projeto ("Adicionar a", ou o "Novo
 * workspace" sem workspace nenhum), com o nome da pasta; `procura`: a procura de R-17.8 no diálogo "Novo workspace"; `raiz-aberta`:
 * a raiz de um workspace aberto. Cancelar, recusa e falha de leitura (as duas últimas com aviso) são `null`.
 */
export type PastaEscolhida = { tipo: 'projeto'; escolhaId: string; nome: string } | { tipo: 'procura'; escolhaId: string } | { tipo: 'raiz-aberta'; workspaceId: string } | null;

export interface FonteDaLoja {
  listarProjetos(): Promise<Resultado<VisaoDosProjetos>>;
  listarAvisos(): Promise<Resultado<Aviso[]>>;
  estadoDoApp(): Promise<Resultado<{ administrador: boolean }>>;
  /** O principal abre o seletor de pasta e classifica a pasta (R-17.7); nada é aberto aqui. */
  abrirProjeto(): Promise<Resultado<PastaEscolhida>>;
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
    // R-17.7: "Abrir pasta…" classifica a pasta no principal; a loja decide o diálogo ("Adicionar a" ou "Novo workspace"). A
    // recusa já saiu com o aviso.
    abrirProjeto: async (): Promise<Resultado<PastaEscolhida>> => {
      const aberta = await api.pastas.abrir({});
      if (!aberta.ok) return aberta;
      const pasta = aberta.valor;
      if (pasta === null || pasta.tipo === 'recusa') return { ok: true, valor: null };
      if (pasta.tipo === 'raiz-aberta') return { ok: true, valor: { tipo: 'raiz-aberta', workspaceId: pasta.workspaceId } };
      if (pasta.tipo === 'procura') return { ok: true, valor: { tipo: 'procura', escolhaId: pasta.escolhaId } };
      return { ok: true, valor: { tipo: 'projeto', escolhaId: pasta.escolhaId, nome: pasta.nome } };
    },
    dispensarAviso: (entrada) => api.avisos.dispensar(entrada),
    guardarInterface: (entrada) => api.projetos.guardarInterface(entrada),
    ativarProjeto: (entrada) => api.projetos.ativar(entrada),
    ativarWorkspace: (entrada) => api.workspaces.ativar(entrada),
    aoMudarProjetos: (ouvinte) => api.aoEvento.projetos.mudou(ouvinte),
    aoNovoAviso: (ouvinte) => api.aoEvento.avisos.novo(ouvinte),
  } satisfies FonteDaLoja;
}
