import { ColunaDeWorkspaces } from '../workspaces/ColunaDeWorkspaces';

/**
 * A coluna da esquerda: desde F-17 (R-17.1) ela mostra os workspaces, não os projetos. Os ícones de projeto saíram; os projetos
 * do workspace ativo, o menu do projeto e as configurações dele estão no seletor de projetos do explorador (R-17.4, plano 18a,
 * tarefa 12: workspaces/SeletorDeProjetos.tsx). Fica com este nome porque é a região "barra-de-projetos" do F6 e da memória de foco (D-135).
 */
export function BarraDeProjetos() {
  return <ColunaDeWorkspaces />;
}
