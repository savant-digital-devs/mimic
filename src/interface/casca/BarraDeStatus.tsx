import { REGIAO_BARRA_DE_STATUS } from '../../compartilhado/textos';
import type { ProjetoNaBarra } from '../estado/contrato';
import { BranchNaBarra } from '../git/BranchNaBarra';

/**
 * A barra de status (.st do mockup, 26 px): à esquerda, o estado git do projeto ativo (F-10) e, por enquanto, o caminho da
 * pasta (da fatia 02, até o editor ocupar a barra); o lado direito (linha e coluna, linguagem…) e "N arquivos não salvos"
 * são das fatias do editor (R-03.13). Só existe com projeto ativo: na tela inicial a casca não a monta.
 */
export function BarraDeStatus({ ativo }: { ativo: ProjetoNaBarra }) {
  return (
    <footer className="barra-de-status" aria-label={REGIAO_BARRA_DE_STATUS} data-regiao="barra-de-status">
      <BranchNaBarra projetoId={ativo.id} />
      <span className="barra-de-status__item">{ativo.caminho}</span>
    </footer>
  );
}
