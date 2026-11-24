import { useMemo, useSyncExternalStore, type KeyboardEvent } from 'react';
import {
  arquivoELinha,
  NENHUM_PROBLEMA_NOS_ARQUIVOS_ABERTOS,
  NOMES_DAS_GRAVIDADES,
  PROBLEMAS_DOS_ARQUIVOS_ABERTOS,
  problemaFalado,
} from '../../compartilhado/textos';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import { mandarAoKaiser } from '../kaiser/conversas';
import { pedirFoco } from '../foco/foco-pendente';
import { listaDeProblemas, type ItemDaLista } from './estado-da-linguagem';
import { gerenteDeLinguagem } from './fonte-da-linguagem';
import './problemas.css';

/** O `data-foco` da lista: o primeiro item (ou o texto do vazio) recebe o foco quando a aba abre. */
export const FOCO_DA_LISTA_DE_PROBLEMAS = 'lista-de-problemas';

/**
 * A aba "Problemas" (R-15.2, R-15.16): os problemas das abas abertas do projeto, ao vivo (a lista é a loja da linguagem, que
 * muda a cada publicação do servidor), erros antes de avisos, por arquivo e linha, com a origem. Clicar (ou Enter) leva ao
 * ponto: ativa a aba do arquivo e põe o cursor na linha. Setas para cima e para baixo andam entre os itens. Fechar uma aba
 * tira os itens dela. As mensagens são texto do servidor: entram como texto, nunca como HTML (R-15.10).
 */
export function ListaDeProblemas({ projetoId }: { projetoId: string }) {
  const gerente = gerenteDeLinguagem();
  const armazem = estadoDoEditor();
  const linguagem = useSyncExternalStore(gerente.loja.assinar, gerente.loja.obter);
  const editor = useSyncExternalStore(armazem.assinar, armazem.obter);
  const itens = useMemo(
    () => listaDeProblemas(linguagem, projetoId, (abaId) => editor.porProjeto.get(projetoId)?.abas.find((a) => a.id === abaId)?.relativo),
    [linguagem, editor, projetoId],
  );

  // D-259, D-264: o Kaiser corrige o problema na conversa à direita. A mensagem é texto do servidor, numa linha e cortada.
  const pedirAoKaiser = (item: ItemDaLista) => {
    const mensagem = item.mensagem.replace(/\s+/g, ' ').slice(0, 300);
    mandarAoKaiser(projetoId, `Corrija este problema da linha ${item.linha}: "${mensagem}"`, { relativo: item.arquivo, selecao: { inicio: item.linha, fim: item.linha } });
  };

  const ir = (item: ItemDaLista) => {
    gerente.irPara(projetoId, item.abaId, item.linha, item.coluna);
    pedirFoco({ regiao: 'editor', elemento: 'codigo' });
  };

  // Setas andam entre os itens, Home e End vão às pontas: a lista inteira é uma parada só de Tab.
  const aoTeclar = (evento: KeyboardEvent<HTMLUListElement>) => {
    const botoes = [...evento.currentTarget.querySelectorAll<HTMLButtonElement>('.lista-de-problemas__botao')];
    const atual = botoes.indexOf(document.activeElement as HTMLButtonElement);
    const destino =
      evento.key === 'ArrowDown' ? Math.min(atual + 1, botoes.length - 1) : evento.key === 'ArrowUp' ? Math.max(atual - 1, 0) : evento.key === 'Home' ? 0 : evento.key === 'End' ? botoes.length - 1 : null;
    if (destino === null || atual < 0) return;
    evento.preventDefault();
    botoes[destino]?.focus();
  };

  return (
    <div className="lista-de-problemas" data-parte="lista-de-problemas">
      <h2 className="lista-de-problemas__titulo">{PROBLEMAS_DOS_ARQUIVOS_ABERTOS}</h2>
      {itens.length === 0 ? (
        <p className="lista-de-problemas__vazio" tabIndex={0} data-foco={FOCO_DA_LISTA_DE_PROBLEMAS} data-foco-inicial>
          {NENHUM_PROBLEMA_NOS_ARQUIVOS_ABERTOS}
        </p>
      ) : (
        <ul className="lista-de-problemas__itens" aria-label={PROBLEMAS_DOS_ARQUIVOS_ABERTOS} onKeyDown={aoTeclar}>
          {itens.map((item, indice) => (
            <li key={`${item.abaId}|${item.linha}|${item.coluna}|${indice}`} className="lista-de-problemas__item">
              <button
                type="button"
                className="lista-de-problemas__botao"
                data-gravidade={item.gravidade}
                tabIndex={indice === 0 ? 0 : -1}
                aria-label={problemaFalado(NOMES_DAS_GRAVIDADES[item.gravidade], item.arquivo, item.linha, item.mensagem, item.origem)}
                {...(indice === 0 ? { 'data-foco': FOCO_DA_LISTA_DE_PROBLEMAS, 'data-foco-inicial': '' } : {})}
                onClick={() => ir(item)}
              >
                <span className="lista-de-problemas__marca" aria-hidden="true" />
                <span className="lista-de-problemas__mensagem">{item.mensagem}</span>
                {item.origem !== null && <span className="lista-de-problemas__origem">{item.origem}</span>}
                <span className="lista-de-problemas__lugar">{arquivoELinha(item.arquivo, item.linha)}</span>
              </button>
              <button type="button" className="lista-de-problemas__kaiser" tabIndex={-1} title="Pedir ao Kaiser para corrigir" aria-label={`Pedir ao Kaiser para corrigir: ${item.mensagem}`} onClick={() => pedirAoKaiser(item)}>
                <span aria-hidden="true">K</span> Corrigir
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
