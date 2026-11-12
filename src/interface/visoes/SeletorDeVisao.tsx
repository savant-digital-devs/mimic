import { useRef, type KeyboardEvent } from 'react';
import { SELETOR_DE_VISAO, VISAO_DIVIDIR, VISAO_EDITOR, VISAO_TERMINAL } from '../../compartilhado/textos';
import type { Visao } from '../estado/contrato';
import './visoes.css';

const OPCOES: ReadonlyArray<{ visao: Visao; rotulo: string }> = [
  { visao: 'editor', rotulo: VISAO_EDITOR },
  { visao: 'terminal', rotulo: VISAO_TERMINAL },
  { visao: 'dividir', rotulo: VISAO_DIVIDIR },
];

/** `levarFoco`: depois de trocar, o foco vai para a visão que apareceu (clique, Enter, Espaço); com as setas, fica no seletor. */
export type AoEscolherVisao = (visao: Visao, levarFoco: boolean) => void;

interface Propriedades {
  visao: Visao;
  aoEscolher: AoEscolherVisao;
}

/**
 * Seletor de visão da barra de título (R-06.4, R-06.15): um grupo de três opções (`radiogroup`) com setas, Home e End e
 * foco móvel (só a escolhida entra na tabulação). A escolhida tem fundo `--pc`, texto `--sobre-cor` e peso 600 (o segundo
 * sinal, R-06.2). Fica fora da área de arrasto da barra (CA-D.4).
 */
export function SeletorDeVisao({ visao, aoEscolher }: Propriedades) {
  const grupo = useRef<HTMLDivElement>(null);

  const escolherPorTecla = (destino: Visao) => {
    aoEscolher(destino, false);
    grupo.current?.querySelector<HTMLElement>(`[data-visao="${destino}"]`)?.focus();
  };

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey) return;
    const indice = OPCOES.findIndex((o) => o.visao === visao);
    const ir = (i: number) => escolherPorTecla(OPCOES[(i + OPCOES.length) % OPCOES.length]!.visao);
    switch (evento.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        ir(indice + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        ir(indice - 1);
        break;
      case 'Home':
        ir(0);
        break;
      case 'End':
        ir(OPCOES.length - 1);
        break;
      default:
        return;
    }
    evento.preventDefault();
  };

  return (
    <div ref={grupo} className="seletor-de-visao" role="radiogroup" aria-label={SELETOR_DE_VISAO} onKeyDown={aoTeclar}>
      {OPCOES.map(({ visao: opcao, rotulo }) => {
        const escolhida = opcao === visao;
        return (
          <button
            key={opcao}
            type="button"
            role="radio"
            aria-checked={escolhida}
            tabIndex={escolhida ? 0 : -1}
            className="seletor-de-visao__opcao"
            data-visao={opcao}
            // F6 entra na barra de título pela opção escolhida (não pela última focada, que pode já não ser a escolhida).
            data-foco-inicial={escolhida || undefined}
            // Enter, Espaço e clique chegam como clique no botão.
            onClick={() => aoEscolher(opcao, true)}
          >
            {rotulo}
          </button>
        );
      })}
    </div>
  );
}
