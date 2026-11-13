import { forwardRef } from 'react';
import { ABRIR_PROJETO } from '../../compartilhado/textos';
import { useDepoisDe } from '../comum/usar-depois-de';
import { Tooltip } from '../comum/Tooltip';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { abrirProjetoEFocar } from '../foco/abrir-projeto';

export const ATALHO_ABRIR_PROJETO = 'Ctrl+O';

interface Propriedades {
  /** `primario`: o botão com texto da tela inicial. `icone`: o "+" do pé da barra de projetos, com a dica. */
  variante: 'primario' | 'icone';
}

/**
 * "Abrir projeto" (F-01, R-06.10): bloqueado enquanto o seletor de pasta está aberto (por qualquer um dos botões ou pelo
 * Ctrl+O), com o indicador só depois de 200 ms. Bloqueio por `aria-disabled`, não `disabled`: o foco não cai no corpo da
 * página enquanto o seletor está aberto.
 */
export const BotaoAbrirProjeto = forwardRef<HTMLButtonElement, Propriedades>(function BotaoAbrirProjeto({ variante }, ref) {
  const loja = useLoja();
  const { abrindo } = useEstadoDaLoja();
  const indicador = useDepoisDe(abrindo, 200);

  const botao = (
    <button
      ref={ref}
      type="button"
      className={variante === 'primario' ? 'botao botao--primario' : 'botao botao--icone'}
      aria-label={variante === 'icone' ? ABRIR_PROJETO : undefined}
      aria-keyshortcuts="Control+O"
      aria-disabled={abrindo || undefined}
      aria-busy={indicador || undefined}
      onClick={() => {
        if (!abrindo) void abrirProjetoEFocar(loja);
      }}
    >
      {indicador && <span className="indicador" aria-hidden="true" />}
      {variante === 'primario' ? ABRIR_PROJETO : !indicador && <span aria-hidden="true">+</span>}
    </button>
  );

  return variante === 'icone' ? (
    <Tooltip texto={ABRIR_PROJETO} atalho={ATALHO_ABRIR_PROJETO} lado="direita">
      {botao}
    </Tooltip>
  ) : (
    botao
  );
});
