import { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { LIMITE_DA_CONSULTA } from '../../compartilhado/indice/contrato';
import {
  ABRIR_ARQUIVO_PELO_NOME,
  ARQUIVOS_ABERTOS,
  ARQUIVOS_ENCONTRADOS,
  LISTA_LIMITADA,
  LISTANDO_ARQUIVOS,
  NA_PASTA_DO_PROJETO,
  NENHUM_ARQUIVO_ENCONTRADO,
  resultadosDaBusca,
} from '../../compartilhado/textos';
import { NomeDoItem } from '../arvore/NomeDoItem';
import { abrirArquivo } from '../editor/abrir-arquivo';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useLoja } from '../estado/usar-loja';
import { IconeDoArquivo } from '../icones/IconeDoArquivo';
import type { BuscaDeArquivos, ItemDaBusca, RetratoDaBusca } from './busca';
import { buscaDeArquivos, origemDoFoco } from './fonte-da-busca';
import './abrir-pelo-nome.css';

/** Quantos itens PageDown e PageUp andam. */
const PAGINA = 10;

/**
 * "Abrir arquivo pelo nome" (F-12; `.pal2` do mockup): Ctrl+P abre o campo sobre a janela, para o projeto ativo. O campo é do
 * projeto em que abriu: se ele deixa de ser o ativo ou fica indisponível, o campo fecha.
 */
export function AbrirPeloNome({ projeto }: { projeto: ProjetoNaBarra | null }) {
  const busca = buscaDeArquivos();
  const retrato = useSyncExternalStore(busca.assinar, busca.obter);
  const valido = retrato.aberta && projeto !== null && retrato.projeto?.id === projeto.id && projeto.estado === 'disponivel';
  useEffect(() => {
    if (retrato.aberta && !valido) busca.fechar();
  }, [busca, retrato.aberta, valido]);
  if (!valido || projeto === null) return null;
  return <Caixa busca={busca} retrato={retrato} projeto={projeto} />;
}

/**
 * O campo e a lista. `<dialog>` aberto por `showModal()`: o resto da janela fica inerte e as teclas não chegam aos atalhos
 * dela. O foco fica sempre no campo; a lista é um `listbox` e o item selecionado vai em `aria-activedescendant`. Setas
 * escolhem (dando a volta), PageUp e PageDown andam dez, Enter abre em aba, Esc e o clique fora fecham (R-12.1). Os nomes e
 * as pastas são sempre texto, com o marcador de caractere invisível da árvore.
 */
function Caixa({ busca, retrato, projeto }: { busca: BuscaDeArquivos; retrato: RetratoDaBusca; projeto: ProjetoNaBarra }) {
  const loja = useLoja();
  const dialogo = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const idDaLista = useId();
  const { itens, selecionado, consulta } = retrato;

  useLayoutEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (!elemento.open) elemento.showModal();
    campo.current?.focus();
    return () => {
      if (elemento.open) elemento.close();
      // R-06.9: o foco volta à origem; se um arquivo foi aberto, quem o abre leva o foco ao editor logo depois.
      origemDoFoco()?.focus();
    };
  }, []);

  // `cancel` (Esc pelo navegador) e `close` sem pedido: os dois fecham o campo.
  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    const aoCancelar = (evento: Event) => {
      evento.preventDefault();
      busca.fechar();
    };
    const aoFecharSozinho = () => {
      if (!elemento.open) busca.fechar();
    };
    elemento.addEventListener('cancel', aoCancelar);
    elemento.addEventListener('close', aoFecharSozinho);
    return () => {
      elemento.removeEventListener('cancel', aoCancelar);
      elemento.removeEventListener('close', aoFecharSozinho);
    };
  }, [busca]);

  // O item selecionado fica à vista quando as setas passam do que cabe na lista.
  useEffect(() => {
    lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selecionado, itens]);

  const escolher = (item: ItemDaBusca | null) => {
    if (!item) return;
    busca.fechar();
    void abrirArquivo(loja, projeto, item.relativo);
  };

  const aoTeclar = (evento: KeyboardEvent<HTMLDialogElement>) => {
    // Modal: nada do que se tecla aqui chega aos atalhos da janela.
    evento.stopPropagation();
    if (evento.key === 'Escape') {
      evento.preventDefault();
      busca.fechar();
      return;
    }
    // Só o campo recebe o foco: Tab não sai dele.
    if (evento.key === 'Tab') {
      evento.preventDefault();
      return;
    }
    if (evento.altKey || evento.metaKey) return;
    if (evento.ctrlKey) {
      // Ctrl+P com o campo aberto só seleciona o que está digitado.
      if (evento.code === 'KeyP' && !evento.shiftKey) {
        evento.preventDefault();
        campo.current?.select();
      }
      return;
    }
    if (evento.key === 'ArrowDown') busca.mover(1);
    else if (evento.key === 'ArrowUp') busca.mover(-1);
    else if (evento.key === 'PageDown') busca.mover(PAGINA, false);
    else if (evento.key === 'PageUp') busca.mover(-PAGINA, false);
    // Enter que confirma a composição de um caractere (teclado com acento morto, IME) não abre arquivo.
    else if (evento.key === 'Enter' && !evento.nativeEvent.isComposing) escolher(busca.escolhido());
    else return;
    evento.preventDefault();
  };

  const comTexto = consulta.trim() !== '';
  const semResultado = comTexto && !retrato.esperando && !retrato.indexando && itens.length === 0;
  const idDoItem = (indice: number): string => `${idDaLista}-${indice}`;

  return createPortal(
    <dialog
      ref={dialogo}
      className="abrir-pelo-nome"
      aria-label={ABRIR_ARQUIVO_PELO_NOME}
      data-parte="abrir-pelo-nome"
      onKeyDown={aoTeclar}
      // O clique fora da caixa cai no próprio <dialog> (que ocupa a janela, transparente): fecha.
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) busca.fechar();
      }}
    >
      <div className="abrir-pelo-nome__caixa">
        <div className="abrir-pelo-nome__campo">
          <input
            ref={campo}
            type="text"
            role="combobox"
            className="abrir-pelo-nome__entrada"
            value={consulta}
            maxLength={LIMITE_DA_CONSULTA}
            placeholder={ABRIR_ARQUIVO_PELO_NOME}
            aria-label={ABRIR_ARQUIVO_PELO_NOME}
            aria-autocomplete="list"
            aria-expanded={itens.length > 0}
            aria-controls={idDaLista}
            aria-activedescendant={selecionado >= 0 ? idDoItem(selecionado) : undefined}
            autoComplete="off"
            spellCheck={false}
            onChange={(evento) => busca.digitar(evento.target.value)}
          />
          {/* O contador do mockup ("3 resultados"); anunciado ao leitor de tela quando muda. */}
          <span className="abrir-pelo-nome__contador" aria-live="polite" data-parte="contador-da-busca">
            {retrato.origem === 'busca' && itens.length > 0 ? resultadosDaBusca(retrato.total) : ''}
          </span>
        </div>
        <ul ref={lista} id={idDaLista} className="abrir-pelo-nome__lista" role="listbox" aria-label={retrato.origem === 'abertos' ? ARQUIVOS_ABERTOS : ARQUIVOS_ENCONTRADOS} hidden={itens.length === 0}>
          {itens.map((item, indice) => (
            <li
              key={item.relativo}
              id={idDoItem(indice)}
              role="option"
              className={indice === selecionado ? 'abrir-pelo-nome__item abrir-pelo-nome__item--selecionado' : 'abrir-pelo-nome__item'}
              aria-selected={indice === selecionado}
              // O foco não sai do campo quando o mouse escolhe.
              onMouseDown={(evento) => evento.preventDefault()}
              onClick={() => escolher(item)}
            >
              <IconeDoArquivo nome={item.nome} tipo="arquivo" />
              <span className="abrir-pelo-nome__nome">
                <NomeDoItem nome={item.nome} />
              </span>
              <span className="abrir-pelo-nome__pasta">{item.pasta === '' ? <span className="nome-do-item__leitor">{NA_PASTA_DO_PROJETO}</span> : <NomeDoItem nome={item.pasta} />}</span>
            </li>
          ))}
        </ul>
        {/* Sempre no DOM, para o leitor de tela anunciar o que aparece: listando, nenhum resultado, lista limitada. */}
        <div role="status" className="abrir-pelo-nome__estado">
          {retrato.indexando && <p className="abrir-pelo-nome__mensagem">{LISTANDO_ARQUIVOS}</p>}
          {semResultado && <p className="abrir-pelo-nome__mensagem">{NENHUM_ARQUIVO_ENCONTRADO}</p>}
          {retrato.limitado && <p className="abrir-pelo-nome__mensagem">{LISTA_LIMITADA}</p>}
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
