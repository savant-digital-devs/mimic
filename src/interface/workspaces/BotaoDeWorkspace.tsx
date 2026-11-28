import { forwardRef, useSyncExternalStore } from 'react';
import { useDepoisDe } from '../comum/usar-depois-de';
import { Tooltip } from '../comum/Tooltip';
import { configuracoesDoMimic } from '../estado/configuracoes';
import { enderecoDoIcone } from '../icones/catalogo';
import { abreOMenu } from '../projetos/menu-do-projeto';
import type { WorkspaceDescrito } from './coluna';

interface Propriedades {
  workspace: WorkspaceDescrito;
  /** O único botão da lista na tabulação (os outros são alcançados pelas setas). */
  tabulavel: boolean;
  aoAtivar(): void;
  aoFocar(): void;
  /** Botão direito, tecla de menu ou Shift+F10: o menu do workspace (R-17.10), ao lado do botão. */
  aoPedirMenu(ancora: HTMLButtonElement): void;
}

/**
 * Um workspace na coluna (R-17.1): o ícone escolhido sobre a cor do workspace (`data-cor`) como bloco cheio, sem iniciais. A
 * dica e o nome falado dizem o nome (e a pasta-raiz quando o nome repete), a quantidade de projetos, os indicadores com a
 * contagem e o atalho. Ativo: `aria-current` e o anel na cor. Indicadores (R-17.17), de projetos que não são o ativo: o
 * triângulo de terminal em execução, a exclamação (pasta indisponível ou aba em alerta) e o anel tracejado de verificando
 * (depois de 200 ms, R-06.10).
 */
export const BotaoDeWorkspace = forwardRef<HTMLButtonElement, Propriedades>(function BotaoDeWorkspace({ workspace, tabulavel, aoAtivar, aoFocar, aoPedirMenu }, ref) {
  const configuracoes = configuracoesDoMimic();
  const { icones } = useSyncExternalStore(configuracoes.assinar, configuracoes.obter);
  const { indicadores } = workspace;
  const verificando = useDepoisDe(indicadores.verificando > 0, 200);
  return (
    <Tooltip texto={workspace.linha} detalhes={workspace.estados} descricao="" lado="direita" fixa>
      <button
        ref={ref}
        type="button"
        className="botao-de-workspace"
        data-cor={workspace.cor}
        data-workspace-id={workspace.id}
        data-foco={`workspace:${workspace.id}`}
        data-execucao={indicadores.execucao > 0 ? indicadores.execucao : undefined}
        data-alerta={indicadores.alerta > 0 ? indicadores.alerta : undefined}
        data-indisponivel={indicadores.indisponivel > 0 ? indicadores.indisponivel : undefined}
        data-verificando={indicadores.verificando > 0 ? indicadores.verificando : undefined}
        aria-label={workspace.rotulo}
        aria-current={workspace.ativo ? 'true' : undefined}
        aria-keyshortcuts={workspace.atalho?.aria}
        aria-busy={verificando || undefined}
        tabIndex={tabulavel ? 0 : -1}
        aria-haspopup="menu"
        onClick={aoAtivar}
        onFocus={aoFocar}
        onContextMenu={(evento) => {
          evento.preventDefault();
          aoPedirMenu(evento.currentTarget);
        }}
        onKeyDown={(evento) => {
          if (!abreOMenu(evento)) return;
          evento.preventDefault();
          evento.stopPropagation();
          aoPedirMenu(evento.currentTarget);
        }}
      >
        <img className="botao-de-workspace__icone" src={enderecoDoIcone(workspace.icone, icones)} alt="" draggable={false} width={20} height={20} />
        {(indicadores.indisponivel > 0 || indicadores.alerta > 0) && (
          <span className="botao-de-workspace__alerta" aria-hidden="true" data-marca="alerta">
            !
          </span>
        )}
        {indicadores.execucao > 0 && <span className="botao-de-workspace__execucao" aria-hidden="true" data-marca="em-execucao" />}
      </button>
    </Tooltip>
  );
});
