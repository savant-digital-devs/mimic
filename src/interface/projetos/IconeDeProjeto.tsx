import { forwardRef } from 'react';
import { useDepoisDe } from '../comum/usar-depois-de';
import { Tooltip } from '../comum/Tooltip';
import type { IconeDescrito } from './barra';
import { abreOMenu } from './menu-do-projeto';

interface Propriedades {
  icone: IconeDescrito;
  /** O único ícone da barra na tabulação (os outros são alcançados pelas setas). */
  tabulavel: boolean;
  aoAtivar(): void;
  aoFocar(): void;
  /** O menu do projeto (tarefa 13) está aberto a partir deste ícone. */
  menuAberto: boolean;
  /** Botão direito, tecla de menu ou Shift+F10 (R-07.2). */
  aoPedirMenu(): void;
}

/**
 * Um projeto na barra (o .pj do mockup; estados de tokens.md): as iniciais sobre a cor do projeto, marcada pelo `data-cor`
 * do próprio botão. Nome acessível "<nome> (<caminho>)"; a dica visível traz nome, caminho, o estado em texto quando não
 * está disponível e o atalho; a descrição para o leitor de tela só o estado e o atalho (sem repetir o nome). Ativo: `aria-current`. Verificando: `aria-busy` e o anel tracejado só depois de 200 ms
 * (R-06.10). Indisponível: traço diagonal e exclamação, e pode ser ativado (R-01.11). Projeto que não é o ativo e tem terminal em execução
 * mostra o triângulo no canto (R-01.9; o .run do mockup), com o texto na dica e na descrição. Botão direito, tecla de menu e Shift+F10 pedem o menu do projeto
 * (R-07.2, tarefa 13); com ele aberto, a dica não abre (ficaria por baixo do menu).
 */
export const IconeDeProjeto = forwardRef<HTMLButtonElement, Propriedades>(function IconeDeProjeto({ icone, tabulavel, aoAtivar, aoFocar, menuAberto, aoPedirMenu }, ref) {
  const verificando = useDepoisDe(icone.estado === 'verificando', 200);
  const [nome = '', ...detalhes] = icone.dica;

  return (
    <Tooltip texto={nome} detalhes={detalhes} atalho={icone.atalho?.texto} descricao={icone.descricao} lado="direita" fixa ativa={!menuAberto}>
      <button
        ref={ref}
        type="button"
        className="icone-projeto"
        data-cor={icone.cor}
        data-estado={icone.estado}
        data-projeto-id={icone.id}
        data-foco={`projeto:${icone.id}`}
        aria-label={icone.rotulo}
        aria-current={icone.ativo ? 'true' : undefined}
        aria-keyshortcuts={icone.atalho?.aria}
        aria-busy={verificando || undefined}
        aria-haspopup="menu"
        aria-expanded={menuAberto}
        tabIndex={tabulavel ? 0 : -1}
        onClick={aoAtivar}
        onFocus={aoFocar}
        onContextMenu={(evento) => {
          evento.preventDefault();
          aoPedirMenu();
        }}
        onKeyDown={(evento) => {
          if (!abreOMenu(evento)) return;
          evento.preventDefault();
          evento.stopPropagation();
          aoPedirMenu();
        }}
      >
        <span aria-hidden="true">{icone.iniciais}</span>
        {/* A exclamação: pasta indisponível ou aba do editor com falha ou em conflito (R-03.7); o texto está na dica. */}
        {(icone.estado === 'indisponivel' || icone.alerta) && (
          <span className="icone-projeto__alerta" aria-hidden="true" data-marca={icone.alerta ? 'aba-em-alerta' : undefined}>
            !
          </span>
        )}
        {/* O texto alternativo ("terminal em execução") está na dica e na descrição do botão. */}
        {icone.emExecucao && <span className="icone-projeto__execucao" aria-hidden="true" data-marca="em-execucao" />}
      </button>
    </Tooltip>
  );
});
