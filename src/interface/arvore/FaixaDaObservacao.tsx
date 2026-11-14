import { useState, useSyncExternalStore } from 'react';
import { ARVORE_DESATUALIZADA, ATUALIZAR } from '../../compartilhado/textos';
import { useDepoisDe } from '../comum/usar-depois-de';
import type { ProjetoNaBarra } from '../estado/contrato';
import { estadoDaArvore } from './fonte-da-arvore';

/** R-06.10: indicador do botão só depois de 200 ms. */
const ATRASO_DO_INDICADOR_MS = 200;

/**
 * D-153 e R-02.4: com a observação do disco em `falhou`, a faixa no topo da árvore com "A árvore pode estar desatualizada"
 * e "Atualizar" (reassina e relista tudo). A região `status` fica sempre no DOM, vazia fora da falha, para o leitor de
 * tela anunciar quando a faixa aparece.
 */
export function FaixaDaObservacao({ projeto }: { projeto: ProjetoNaBarra }) {
  const estado = estadoDaArvore();
  const observacao = useSyncExternalStore(estado.assinar, () => estado.retrato(projeto.id).observacao);
  const [atualizando, setAtualizando] = useState(false);
  const mostrarIndicador = useDepoisDe(atualizando, ATRASO_DO_INDICADOR_MS);

  const atualizar = () => {
    if (atualizando) return;
    setAtualizando(true);
    void estado.atualizar(projeto.id).finally(() => setAtualizando(false));
  };

  return (
    <div role="status" className="faixa-da-observacao__regiao">
      {observacao === 'falhou' && (
        <div className="faixa-da-observacao">
          <span className="faixa-da-observacao__marca" aria-hidden="true">
            !
          </span>
          <span className="faixa-da-observacao__texto">{ARVORE_DESATUALIZADA}</span>
          <button type="button" className="botao faixa-da-observacao__botao" aria-disabled={atualizando || undefined} onClick={atualizar}>
            {mostrarIndicador && <span className="indicador" aria-hidden="true" />}
            {ATUALIZAR}
          </button>
        </div>
      )}
    </div>
  );
}
