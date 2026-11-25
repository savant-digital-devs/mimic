import { useEffect, useSyncExternalStore } from 'react';
import { explicacaoDoGit, faladoDoGit, partesDoGit, tituloDaDicaDoGit } from '../../compartilhado/git/estado';
import { Tooltip } from '../comum/Tooltip';
import { estadoDoGit } from './fonte-do-git';
import './branch-na-barra.css';

/**
 * F-10: o estado git do projeto ativo, à esquerda da barra de status. Nada aparece antes da primeira leitura (R-10.2). O nome
 * da branch corta com reticências e a dica própria traz o nome completo e a explicação (R-10.4), com o mouse e com o foco:
 * por isso o item recebe foco, mas não tem ação nem aparência de clicável. Todo texto vindo do git entra como texto puro.
 *
 * Para o leitor de tela, o item tem um nome falado (sem as setas) e a região `aria-live` — sempre no DOM, vazia antes da
 * primeira leitura — anuncia cada mudança (R-10.3), inclusive a troca de projeto.
 */
/** D-283: o que a dica diz sobre o ↑↓, com e sem a busca automática (que só roda em pasta confiável). */
export const avisoDaBusca = (buscaAutomatica: boolean): string =>
  buscaAutomatica ? 'O Mimic busca o remoto (git fetch) a cada 5 min.' : 'Pasta em modo restrito: o Mimic não busca o remoto sozinho; ↑↓ contam até o último git fetch.';

export function BranchNaBarra({
  projetoId,
  aoAbrir,
  buscaAutomatica = false,
}: {
  projetoId: string;
  /** D-258: clique, Enter ou Espaço abrem o painel do git. */
  aoAbrir?: () => void;
  /** D-283: a pasta é confiável e o Mimic faz fetch sozinho. */
  buscaAutomatica?: boolean;
}) {
  const armazem = estadoDoGit();
  const estado = useSyncExternalStore(armazem.assinar, () => armazem.retrato(projetoId));

  useEffect(() => armazem.pedir(projetoId), [armazem, projetoId]);

  const partes = estado ? partesDoGit(estado) : null;
  const falado = estado ? faladoDoGit(estado) : '';

  return (
    <>
      {estado && partes && (
        // `descricao=""`: o nome falado do item já traz a explicação; a dica não é lida de novo como descrição.
        <Tooltip texto={tituloDaDicaDoGit(estado)} detalhes={estado.tipo === 'branch' ? [explicacaoDoGit(estado), avisoDaBusca(buscaAutomatica)] : [explicacaoDoGit(estado)]} lado="acima" descricao="">
          <span
            className={aoAbrir ? 'branch-na-barra branch-na-barra--clicavel' : 'branch-na-barra'}
            role={aoAbrir ? 'button' : 'group'}
            aria-label={falado}
            aria-haspopup={aoAbrir ? 'dialog' : undefined}
            tabIndex={0}
            data-foco="branch"
            data-foco-inicial
            data-estado-do-git={estado.tipo}
            onClick={aoAbrir}
            onKeyDown={(evento) => {
              if (!aoAbrir || (evento.key !== 'Enter' && evento.key !== ' ')) return;
              evento.preventDefault();
              aoAbrir();
            }}
          >
            {partes.nome !== null && (
              <b className="branch-na-barra__nome" aria-hidden="true">
                {partes.nome}
              </b>
            )}
            {partes.complemento !== '' && (
              <span className="branch-na-barra__complemento" aria-hidden="true">
                {partes.complemento}
              </span>
            )}
          </span>
        </Tooltip>
      )}
      <span className="branch-na-barra__anuncio" aria-live="polite" data-parte="anuncio-do-git">
        {falado}
      </span>
    </>
  );
}
