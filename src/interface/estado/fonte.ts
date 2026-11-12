// De onde a loja lê o estado do principal. Cada método corresponde a um canal ou evento do contrato da tarefa 8
// (`projetos.listar`, `avisos.listar`, `app.estado`, `projetos.abrir`, `avisos.dispensar`, `projetos.guardarInterface`,
// `projetos.mudou`, `avisos.novo`), com a mesma entrada e o mesmo `Resultado`. A tarefa 8 entrega `fonteDoPrincipal`, que
// liga cada método ao `window.mimic` gerado; até lá a casca usa `FONTE_SEM_PROJETOS`.
import { ok, type Resultado } from '../../compartilhado/erros';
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
  aoMudarProjetos(ouvinte: (visao: VisaoDosProjetos) => void): () => void;
  aoNovoAviso(ouvinte: (aviso: Aviso) => void): () => void;
}

const nada = (): (() => void) => () => undefined;

/**
 * Fonte provisória até a junção com a tarefa 8: nenhum projeto, nenhum aviso, e o seletor não é aberto (o canal
 * `projetos.abrir` ainda não existe). Não inventa canal: só deixa a casca desenhar a tela inicial.
 */
export const FONTE_SEM_PROJETOS: FonteDaLoja = {
  listarProjetos: async () => ok({ projetos: [], ativoId: null }),
  listarAvisos: async () => ok([]),
  estadoDoApp: async () => ok({ administrador: false }),
  abrirProjeto: async () => ok(null),
  dispensarAviso: async () => ok(null),
  guardarInterface: async () => ok(null),
  aoMudarProjetos: nada,
  aoNovoAviso: nada,
};
