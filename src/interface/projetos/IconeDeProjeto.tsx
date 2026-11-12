import { forwardRef } from 'react';
import { useDepoisDe } from '../comum/usar-depois-de';
import { Tooltip } from '../comum/Tooltip';
import type { IconeDescrito } from './barra';

interface Propriedades {
  icone: IconeDescrito;
  /** O único ícone da barra na tabulação (os outros são alcançados pelas setas). */
  tabulavel: boolean;
  aoAtivar(): void;
  aoFocar(): void;
}

/**
 * Um projeto na barra (o .pj do mockup; estados de tokens.md): as iniciais sobre a cor do projeto, marcada pelo `data-cor`
 * do próprio botão. Nome acessível "<nome> (<caminho>)"; a dica visível traz nome, caminho, o estado em texto quando não
 * está disponível e o atalho; a descrição para o leitor de tela só o estado e o atalho (sem repetir o nome). Ativo: `aria-current`. Verificando: `aria-busy` e o anel tracejado só depois de 200 ms
 * (R-06.10). Indisponível: traço diagonal e exclamação, e pode ser ativado (R-01.11). O indicador de terminal em execução
 * (R-01.9, triângulo no canto) entra na fatia 05.
 */
export const IconeDeProjeto = forwardRef<HTMLButtonElement, Propriedades>(function IconeDeProjeto({ icone, tabulavel, aoAtivar, aoFocar }, ref) {
  const verificando = useDepoisDe(icone.estado === 'verificando', 200);
  const [nome = '', ...detalhes] = icone.dica;

  return (
    <Tooltip texto={nome} detalhes={detalhes} atalho={icone.atalho?.texto} descricao={icone.descricao} lado="direita" fixa>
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
        tabIndex={tabulavel ? 0 : -1}
        onClick={aoAtivar}
        onFocus={aoFocar}
      >
        <span aria-hidden="true">{icone.iniciais}</span>
        {icone.estado === 'indisponivel' && (
          <span className="icone-projeto__alerta" aria-hidden="true">
            !
          </span>
        )}
      </button>
    </Tooltip>
  );
});
