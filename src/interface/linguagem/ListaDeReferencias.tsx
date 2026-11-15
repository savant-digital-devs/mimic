import { useMemo, useSyncExternalStore, type KeyboardEvent } from 'react';
import { BUSCANDO_REFERENCIAS, NENHUMA_REFERENCIA, referenciaFalada, referenciasDe } from '../../compartilhado/textos';
import { pedirFoco } from '../foco/foco-pendente';
import type { ReferenciaListada } from './estado-da-linguagem';
import { gerenteDeLinguagem } from './fonte-da-linguagem';
import './problemas.css';

/** O `data-foco` da lista: o primeiro item (ou o texto do vazio) recebe o foco quando a aba abre. */
export const FOCO_DA_LISTA_DE_REFERENCIAS = 'lista-de-referencias';

const comparador = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/**
 * A aba "Referências de <símbolo>" (R-15.19): a última busca do projeto (referências, ou definições múltiplas), agrupada por
 * arquivo, com linha e trecho. Clicar (ou Enter) leva ao ponto; setas, Home e End andam na lista. Os trechos são texto dos
 * arquivos: entram como texto, nunca como HTML.
 */
export function ListaDeReferencias({ projetoId }: { projetoId: string }) {
  const gerente = gerenteDeLinguagem();
  const linguagem = useSyncExternalStore(gerente.loja.assinar, gerente.loja.obter);
  const busca = linguagem.referencias.get(projetoId);
  const grupos = useMemo(() => {
    const porArquivo = new Map<string, ReferenciaListada[]>();
    for (const item of busca?.itens ?? []) {
      const lista = porArquivo.get(item.arquivo) ?? [];
      lista.push(item);
      porArquivo.set(item.arquivo, lista);
    }
    return [...porArquivo.entries()]
      .sort(([a], [b]) => comparador.compare(a, b))
      .map(([arquivo, itens]) => ({ arquivo, itens: itens.sort((a, b) => a.linha - b.linha || a.coluna - b.coluna) }));
  }, [busca]);

  const ir = (item: ReferenciaListada) => {
    gerente.acoes.irParaLocal(projetoId, item.uri, { linha: item.linha - 1, coluna: item.coluna - 1 });
    pedirFoco({ regiao: 'editor', elemento: 'codigo' });
  };

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const botoes = [...evento.currentTarget.querySelectorAll<HTMLButtonElement>('button')];
    const atual = botoes.indexOf(document.activeElement as HTMLButtonElement);
    const destino =
      evento.key === 'ArrowDown' ? Math.min(atual + 1, botoes.length - 1) : evento.key === 'ArrowUp' ? Math.max(atual - 1, 0) : evento.key === 'Home' ? 0 : evento.key === 'End' ? botoes.length - 1 : null;
    if (destino === null || atual < 0) return;
    evento.preventDefault();
    botoes[destino]?.focus();
  };

  const titulo = busca ? referenciasDe(busca.simbolo) : referenciasDe('');
  let primeiro = true;
  return (
    <div className="lista-de-problemas" data-parte="lista-de-referencias">
      <h2 className="lista-de-problemas__titulo">{titulo}</h2>
      {!busca || busca.itens === null || grupos.length === 0 ? (
        <p className="lista-de-problemas__vazio" tabIndex={0} data-foco={FOCO_DA_LISTA_DE_REFERENCIAS} data-foco-inicial>
          {busca?.itens === null ? BUSCANDO_REFERENCIAS : NENHUMA_REFERENCIA}
        </p>
      ) : (
        <div onKeyDown={aoTeclar}>
          {grupos.map((grupo) => (
            <section key={grupo.arquivo} className="lista-de-referencias__grupo">
              <h3 className="lista-de-referencias__arquivo">{grupo.arquivo}</h3>
              <ul className="lista-de-problemas__itens" aria-label={grupo.arquivo}>
                {grupo.itens.map((item) => {
                  const foco = primeiro;
                  primeiro = false;
                  return (
                    <li key={`${item.linha}|${item.coluna}`} className="lista-de-problemas__item">
                      <button
                        type="button"
                        className="lista-de-problemas__botao"
                        tabIndex={foco ? 0 : -1}
                        aria-label={referenciaFalada(item.arquivo, item.linha, item.trecho)}
                        {...(foco ? { 'data-foco': FOCO_DA_LISTA_DE_REFERENCIAS, 'data-foco-inicial': '' } : {})}
                        onClick={() => ir(item)}
                      >
                        <span className="lista-de-problemas__lugar">{item.linha}</span>
                        <span className="lista-de-problemas__mensagem lista-de-referencias__trecho">{item.trecho}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
