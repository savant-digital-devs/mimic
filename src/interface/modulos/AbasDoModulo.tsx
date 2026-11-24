import { useRef, type KeyboardEvent } from 'react';
import './abas-modulo.css';

export interface ItemDeAba {
  id: string;
  rotulo: string;
  contagem?: number;
}

interface PropriedadesDasAbas {
  rotulo: string;
  itens: readonly ItemDeAba[];
  ativo: string;
  idDoPainel: string;
  aoEscolher: (id: string) => void;
  aoFechar?: (id: string) => void;
  aoAdicionar?: () => void;
  rotuloDoAdicionar?: string;
}

export function idDaAba(idDoPainel: string, id: string): string {
  return `${idDoPainel}-aba-${id}`;
}

function proximoId(itens: readonly ItemDeAba[], atual: string, tecla: string): string | null {
  const posicao = itens.findIndex((i) => i.id === atual);
  if (posicao < 0 || itens.length === 0) return null;
  if (tecla === 'Home') return itens[0]?.id ?? null;
  if (tecla === 'End') return itens[itens.length - 1]?.id ?? null;
  const passo = tecla === 'ArrowRight' ? 1 : tecla === 'ArrowLeft' ? -1 : 0;
  if (passo === 0) return null;
  return itens[(posicao + passo + itens.length) % itens.length]?.id ?? null;
}

export function AbasDoModulo({ rotulo, itens, ativo, idDoPainel, aoEscolher, aoFechar, aoAdicionar, rotuloDoAdicionar = 'Nova aba' }: PropriedadesDasAbas) {
  const lista = useRef<HTMLDivElement>(null);

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (!(evento.target instanceof HTMLElement) || evento.target.getAttribute('role') !== 'tab') return;
    const destino = proximoId(itens, ativo, evento.key);
    if (destino === null) return;
    evento.preventDefault();
    aoEscolher(destino);
    lista.current?.querySelector<HTMLElement>(`[data-aba="${CSS.escape(destino)}"]`)?.focus();
  };

  return (
    <div className="abas-modulo" role="tablist" aria-label={rotulo} ref={lista} onKeyDown={aoTeclar}>
      {itens.map((item) => (
        <span key={item.id} className="abas-modulo__item" data-ativa={item.id === ativo}>
          <button
            type="button"
            role="tab"
            id={idDaAba(idDoPainel, item.id)}
            data-aba={item.id}
            aria-selected={item.id === ativo}
            aria-controls={idDoPainel}
            tabIndex={item.id === ativo ? 0 : -1}
            className="abas-modulo__aba"
            onClick={() => aoEscolher(item.id)}
          >
            {item.rotulo}
            {item.contagem !== undefined && <span className="abas-modulo__contagem">{item.contagem}</span>}
          </button>
          {aoFechar && itens.length > 1 && (
            <button type="button" className="abas-modulo__fechar" aria-label={`Fechar ${item.rotulo}`} onClick={() => aoFechar(item.id)}>
              ×
            </button>
          )}
        </span>
      ))}
      {aoAdicionar && (
        <button type="button" className="abas-modulo__adicionar" aria-label={rotuloDoAdicionar} onClick={aoAdicionar}>
          +
        </button>
      )}
    </div>
  );
}
