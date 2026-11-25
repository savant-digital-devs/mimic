import { memo, useCallback, useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LIMITE_DA_CONSULTA } from '../../compartilhado/indice/contrato';
import {
  CAMPO_DA_PESQUISA,
  DICA_DA_PESQUISA,
  DIFERENCIAR_MAIUSCULAS,
  LISTANDO_ARQUIVOS,
  NA_PASTA_DO_PROJETO,
  ocorrenciaDaPesquisa,
  ocorrenciasNoTexto,
  PALAVRA_INTEIRA,
  PESQUISA_COM_FALHA,
  PESQUISA_SEM_RESULTADO,
  PESQUISANDO,
  PESQUISAR_NOS_ARQUIVOS,
  limiteDaPesquisa,
  resultadosDaBusca,
  RESULTADOS_DA_PESQUISA,
  secaoDaPesquisa,
  SECAO_ARQUIVOS,
  SECAO_NO_TEXTO,
  SECAO_PASTAS,
  FECHAR_PESQUISA,
  RODAPE_DA_PESQUISA,
} from '../../compartilhado/textos';
import { PREFIXO_DO_ITEM } from '../arvore/LinhaDaArvore';
import { estadoDaArvore } from '../arvore/fonte-da-arvore';
import { NomeDoItem } from '../arvore/NomeDoItem';
import { Tooltip } from '../comum/Tooltip';
import { abrirArquivo } from '../editor/abrir-arquivo';
import { revelarNaArvore } from '../editor/revelar-na-arvore';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useLoja } from '../estado/usar-loja';
import { focarElemento } from '../foco/focar';
import { pedirFoco } from '../foco/foco-pendente';
import { IconeDoArquivo } from '../icones/IconeDoArquivo';
import { partesDoTrecho, pontoDaOcorrencia, type ArquivoDoTexto, type ItemDaPesquisa, type ItemDeArquivo, type ItemDeOcorrencia, type ItemDePasta } from './agrupar';
import { CAMPO_DA_PESQUISA_FOCO, pesquisaGlobal } from './fonte-da-pesquisa';
import { PASSO_DA_PAGINA, type FaseDaPesquisa } from './pesquisa';
import './pesquisa.css';

const FASES_OCUPADAS: readonly FaseDaPesquisa[] = ['aguardando', 'buscando'];

type NomeDoIcone = 'lupa' | 'pasta' | 'arquivo' | 'texto' | 'enter' | 'setas';
const TRACOS: Readonly<Record<NomeDoIcone, ReactNode>> = {
  lupa: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  pasta: <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />,
  arquivo: (
    <>
      <path d="M7 3.5h6.5l4.5 4.5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15.5a1 1 0 0 1 1-1z" />
      <path d="M13.5 3.5V8H18" />
    </>
  ),
  texto: <path d="M5 7h14M5 12h9M5 17h11" />,
  enter: <path d="M19 6v5a3 3 0 0 1-3 3H6m0 0l3.5-3.5M6 14l3.5 3.5" />,
  setas: <path d="M8 4v16M8 4L5 7M8 4l3 3M16 20V4M16 20l-3-3M16 20l3-3" />,
};

function Icone({ nome, tamanho = 16, classe }: { nome: NomeDoIcone; tamanho?: number; classe?: string }) {
  return (
    <svg className={classe} width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TRACOS[nome]}
    </svg>
  );
}

/**
 * D-276: a pesquisa global abre sobre a janela inteira, como o Spotlight: um `<dialog>` modal no centro, com o resto da janela
 * desfocado atrás (`::backdrop`). Esc limpa o texto e, vazio, fecha; o clique fora fecha; escolher um resultado fecha e abre
 * a aba. As teclas não chegam aos atalhos da janela enquanto ela está aberta.
 */
export function PainelDePesquisa({ projeto }: { projeto: ProjetoNaBarra }) {
  const loja = useLoja();
  const dialogo = useRef<HTMLDialogElement>(null);
  const pesquisa = pesquisaGlobal();
  const retrato = useSyncExternalStore(pesquisa.assinar, pesquisa.obter);
  const campo = useRef<HTMLInputElement>(null);
  const resultados = useRef<HTMLDivElement>(null);
  const idDaLista = useId();
  const idDoTitulo = useId();
  const idDaDica = useId();
  const { consulta, modelo, selecionado, fase, maiusculas, palavraInteira } = retrato;
  const comResultados = modelo !== null && modelo.navegaveis.length > 0;

  useLayoutEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    const origem = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!elemento.open) elemento.showModal();
    const aoCancelar = (evento: Event) => evento.preventDefault();
    elemento.addEventListener('cancel', aoCancelar);
    return () => {
      elemento.removeEventListener('cancel', aoCancelar);
      if (elemento.open) elemento.close();
      // O foco volta para onde estava; quem abre um arquivo leva o foco ao editor logo depois.
      if (origem?.isConnected) origem.focus();
    };
  }, []);

  useEffect(() => {
    if (!campo.current) return;
    focarElemento(campo.current);
    campo.current.select();
  }, [retrato.pedidoDeFoco]);

  useEffect(() => {
    resultados.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selecionado, modelo]);

  const fechar = useCallback(() => pesquisa.fechar(), [pesquisa]);

  const revelarPasta = useCallback(
    (relativo: string) => {
      revelarNaArvore(projeto.id, relativo);
      estadoDaArvore().abrir(projeto.id, relativo);
      pesquisa.fechar();
      pedirFoco({ regiao: 'arvore', elemento: `${PREFIXO_DO_ITEM}${relativo}` });
    },
    [pesquisa, projeto.id],
  );

  const escolher = useCallback(
    (item: ItemDaPesquisa | null) => {
      if (item === null) return;
      if (item.tipo === 'pasta') {
        revelarPasta(item.relativo);
        return;
      }
      pesquisa.fechar();
      void abrirArquivo(loja, projeto, item.relativo, item.tipo === 'ocorrencia' ? { ponto: pontoDaOcorrencia(item.ocorrencia) } : {});
    },
    [loja, pesquisa, projeto, revelarPasta],
  );

  const aoClicarNoItem = useCallback(
    (item: ItemDaPesquisa) => {
      pesquisa.selecionar(item.indice);
      escolher(item);
    },
    [pesquisa, escolher],
  );

  const aoTeclar = (evento: KeyboardEvent<HTMLElement>) => {
    // Modal: nada do que se tecla aqui chega aos atalhos da janela.
    evento.stopPropagation();
    if (evento.key === 'Escape') {
      evento.preventDefault();
      if (consulta === '') fechar();
      else pesquisa.digitar('');
      return;
    }
    if (evento.target !== campo.current || evento.altKey || evento.metaKey || evento.ctrlKey) return;
    if (evento.key === 'ArrowDown') pesquisa.mover(1);
    else if (evento.key === 'ArrowUp') pesquisa.mover(-1);
    else if (evento.key === 'PageDown') pesquisa.mover(PASSO_DA_PAGINA, false);
    else if (evento.key === 'PageUp') pesquisa.mover(-PASSO_DA_PAGINA, false);
    else if (evento.key === 'Enter' && !evento.nativeEvent.isComposing) escolher(pesquisa.escolhido());
    else return;
    evento.preventDefault();
  };

  const idDoItem = (indice: number): string => `${idDaLista}-${indice}`;
  const ocupada = FASES_OCUPADAS.includes(fase);

  return createPortal(
    <dialog
      ref={dialogo}
      className="pesquisa"
      aria-labelledby={idDoTitulo}
      data-parte="pesquisa-global"
      onKeyDown={aoTeclar}
      // O clique fora da caixa cai no próprio <dialog> (que ocupa a janela): fecha.
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) fechar();
      }}
    >
      <div className="pesquisa__caixa">
      <h2 className="pesquisa__titulo" id={idDoTitulo}>
        {PESQUISAR_NOS_ARQUIVOS}
      </h2>
      <div className="pesquisa__campo">
        <Icone nome="lupa" tamanho={22} classe={ocupada ? 'pesquisa__lupa pesquisa__lupa--ocupada' : 'pesquisa__lupa'} />
        <input
          ref={campo}
          type="text"
          role="combobox"
          className="pesquisa__entrada"
          value={consulta}
          maxLength={LIMITE_DA_CONSULTA}
          placeholder={CAMPO_DA_PESQUISA}
          aria-label={CAMPO_DA_PESQUISA}
          aria-autocomplete="list"
          aria-expanded={comResultados}
          aria-controls={comResultados ? idDaLista : undefined}
          aria-activedescendant={comResultados && selecionado >= 0 ? idDoItem(selecionado) : undefined}
          aria-describedby={idDaDica}
          data-foco={CAMPO_DA_PESQUISA_FOCO}
          data-foco-inicial
          autoComplete="off"
          spellCheck={false}
          onChange={(evento) => pesquisa.digitar(evento.target.value)}
        />
        <div className="pesquisa__opcoes">
          <Tooltip texto={DIFERENCIAR_MAIUSCULAS} lado="abaixo-fim">
            <button type="button" className="pesquisa__opcao" aria-pressed={maiusculas} aria-label={DIFERENCIAR_MAIUSCULAS} onClick={() => pesquisa.alternarMaiusculas()}>
              <span aria-hidden="true">Aa</span>
            </button>
          </Tooltip>
          <Tooltip texto={PALAVRA_INTEIRA} lado="abaixo-fim">
            <button type="button" className="pesquisa__opcao" aria-pressed={palavraInteira} aria-label={PALAVRA_INTEIRA} onClick={() => pesquisa.alternarPalavraInteira()}>
              <span className="pesquisa__palavra" aria-hidden="true">
                ab
              </span>
            </button>
          </Tooltip>
          <button type="button" className="pesquisa__esc" aria-label={FECHAR_PESQUISA} onClick={fechar}>
            Esc
          </button>
        </div>
      </div>

      <div className="pesquisa__vazio" hidden={fase !== 'ociosa'}>
        <p className="pesquisa__dica" id={idDaDica}>
          {DICA_DA_PESQUISA}
        </p>
        <ul className="pesquisa__tipos" aria-hidden="true">
          <li className="pesquisa__tipo">
            <span className="pesquisa__azulejo pesquisa__azulejo--pasta">
              <Icone nome="pasta" />
            </span>
            {SECAO_PASTAS}
          </li>
          <li className="pesquisa__tipo">
            <span className="pesquisa__azulejo pesquisa__azulejo--arquivo">
              <Icone nome="arquivo" />
            </span>
            {SECAO_ARQUIVOS}
          </li>
          <li className="pesquisa__tipo">
            <span className="pesquisa__azulejo pesquisa__azulejo--texto">
              <Icone nome="texto" />
            </span>
            {SECAO_NO_TEXTO}
          </li>
        </ul>
      </div>


      {fase === 'pronta' && modelo !== null && !comResultados && (
        <div className="pesquisa__nada" aria-hidden="true">
          <Icone nome="lupa" tamanho={30} />
          <p className="pesquisa__nada-texto">{PESQUISA_SEM_RESULTADO}</p>
        </div>
      )}
      {comResultados && (
        <div ref={resultados} id={idDaLista} className="pesquisa__resultados" role="listbox" aria-label={RESULTADOS_DA_PESQUISA} aria-busy={ocupada || undefined}>
          {modelo.pastas.length > 0 && (
            <Secao titulo={SECAO_PASTAS} total={modelo.totalDePastas} icone="pasta">
              {modelo.pastas.map((item) => (
                <LinhaDeNome key={item.relativo} item={item} id={idDoItem(item.indice)} selecionada={item.indice === selecionado} aoEscolher={aoClicarNoItem} />
              ))}
            </Secao>
          )}
          {modelo.arquivos.length > 0 && (
            <Secao titulo={SECAO_ARQUIVOS} total={modelo.totalDeArquivos} icone="arquivo">
              {modelo.arquivos.map((item) => (
                <LinhaDeNome key={item.relativo} item={item} id={idDoItem(item.indice)} selecionada={item.indice === selecionado} aoEscolher={aoClicarNoItem} />
              ))}
            </Secao>
          )}
          {modelo.texto.length > 0 && (
            <Secao titulo={SECAO_NO_TEXTO} total={modelo.totalDeOcorrencias} icone="texto" detalhe={ocorrenciasNoTexto(modelo.totalDeOcorrencias, modelo.texto.length)}>
              {modelo.texto.map((arquivo) => (
                <GrupoDoArquivo key={arquivo.relativo} arquivo={arquivo} idDoItem={idDoItem} selecionado={selecionado} aoEscolher={aoClicarNoItem} />
              ))}
            </Secao>
          )}
        </div>
      )}
      <footer className="pesquisa__rodape">
        <span className="pesquisa__atalhos" aria-hidden="true">
          {RODAPE_DA_PESQUISA.map(([tecla, acao]) => (
            <span key={tecla} className="pesquisa__atalho">
              <kbd className="pesquisa__tecla">{tecla === '↑↓' ? <Icone nome="setas" tamanho={12} /> : tecla === 'Enter' ? <Icone nome="enter" tamanho={12} /> : tecla}</kbd>
              {acao}
            </span>
          ))}
        </span>
          <div role="status" className="pesquisa__estado">
            {ocupada && <p className="pesquisa__mensagem">{PESQUISANDO}</p>}
            {fase === 'indexando' && <p className="pesquisa__mensagem">{LISTANDO_ARQUIVOS}</p>}
            {fase === 'erro' && <p className="pesquisa__mensagem pesquisa__mensagem--erro">{PESQUISA_COM_FALHA}</p>}
            {fase === 'pronta' && modelo !== null && !comResultados && <p className="pesquisa__mensagem">{PESQUISA_SEM_RESULTADO}</p>}
            {fase === 'pronta' && modelo !== null && comResultados && (
              <p className="pesquisa__mensagem">{resultadosDaBusca(modelo.totalDePastas + modelo.totalDeArquivos + modelo.totalDeOcorrencias)}</p>
            )}
            {fase === 'pronta' && modelo !== null && modelo.limitado && <p className="pesquisa__mensagem">{limiteDaPesquisa(modelo.totalDeOcorrencias)}</p>}
          </div>
      </footer>
      </div>
    </dialog>,
    document.body,
  );
}

interface PropriedadesDaSecao {
  titulo: string;
  icone: NomeDoIcone;
  total: number;
  detalhe?: string;
  children: ReactNode;
}

function Secao({ titulo, total, icone, detalhe, children }: PropriedadesDaSecao) {
  return (
    <div role="group" className="pesquisa__secao" aria-label={detalhe === undefined ? secaoDaPesquisa(titulo, total) : `${titulo}, ${detalhe}`}>
      <div className="pesquisa__secao-titulo" aria-hidden="true">
        <span className="pesquisa__secao-nome">
          <Icone nome={icone} tamanho={13} />
          {titulo}
        </span>
        <span className="pesquisa__contagem">{total}</span>
      </div>
      {children}
    </div>
  );
}

interface PropriedadesDaLinhaDeNome {
  item: ItemDePasta | ItemDeArquivo;
  id: string;
  selecionada: boolean;
  aoEscolher: (item: ItemDaPesquisa) => void;
}

const LinhaDeNome = memo(function LinhaDeNome({ item, id, selecionada, aoEscolher }: PropriedadesDaLinhaDeNome) {
  return (
    <div
      id={id}
      role="option"
      className="pesquisa__item"
      aria-selected={selecionada}
      onMouseDown={impedirPerdaDoFoco}
      onClick={() => aoEscolher(item)}
    >
      <span className={item.tipo === 'pasta' ? 'pesquisa__azulejo pesquisa__azulejo--pasta' : 'pesquisa__azulejo'}>
        {item.tipo === 'pasta' ? <Icone nome="pasta" /> : <IconeDoArquivo nome={item.nome} tipo="arquivo" />}
      </span>
      <span className="pesquisa__textos">
        <span className="pesquisa__nome">
          <NomeDoItem nome={item.nome} />
        </span>
        <span className="pesquisa__pasta">{item.pasta === '' ? <span className="nome-do-item__leitor">{NA_PASTA_DO_PROJETO}</span> : <NomeDoItem nome={item.pasta} />}</span>
      </span>
      <Icone nome="enter" tamanho={14} classe="pesquisa__enter" />
    </div>
  );
});

interface PropriedadesDoGrupo {
  arquivo: ArquivoDoTexto;
  idDoItem: (indice: number) => string;
  selecionado: number;
  aoEscolher: (item: ItemDaPesquisa) => void;
}

function GrupoDoArquivo({ arquivo, idDoItem, selecionado, aoEscolher }: PropriedadesDoGrupo) {
  return (
    <>
      <div className="pesquisa__arquivo" aria-hidden="true">
        <span className="pesquisa__azulejo pesquisa__azulejo--pequeno">
          <IconeDoArquivo nome={arquivo.nome} tipo="arquivo" />
        </span>
        <span className="pesquisa__nome">
          <NomeDoItem nome={arquivo.nome} />
        </span>
        <span className="pesquisa__pasta">{arquivo.pasta === '' ? '' : <NomeDoItem nome={arquivo.pasta} />}</span>
        <span className="pesquisa__contagem">{arquivo.total}</span>
      </div>
      {arquivo.itens.map((item) => (
        <LinhaDeOcorrencia key={item.indice} item={item} id={idDoItem(item.indice)} selecionada={item.indice === selecionado} aoEscolher={aoEscolher} />
      ))}
    </>
  );
}

interface PropriedadesDaOcorrencia {
  item: ItemDeOcorrencia;
  id: string;
  selecionada: boolean;
  aoEscolher: (item: ItemDaPesquisa) => void;
}

const LinhaDeOcorrencia = memo(function LinhaDeOcorrencia({ item, id, selecionada, aoEscolher }: PropriedadesDaOcorrencia) {
  const { ocorrencia } = item;
  const { antes, achado, depois } = partesDoTrecho(ocorrencia.trecho, ocorrencia.inicio, ocorrencia.fim);
  return (
    <div
      id={id}
      role="option"
      className="pesquisa__item pesquisa__item--ocorrencia"
      aria-selected={selecionada}
      aria-label={ocorrenciaDaPesquisa(ocorrencia.linha, ocorrencia.trecho, item.relativo.replaceAll('\\', '/'))}
      onMouseDown={impedirPerdaDoFoco}
      onClick={() => aoEscolher(item)}
    >
      <span className="pesquisa__linha" aria-hidden="true">
        {ocorrencia.linha}
      </span>
      <span className="pesquisa__trecho" aria-hidden="true">
        {antes}
        <mark className="pesquisa__achado">{achado}</mark>
        {depois}
      </span>
      <Icone nome="enter" tamanho={14} classe="pesquisa__enter" />
    </div>
  );
});

function impedirPerdaDoFoco(evento: MouseEvent<HTMLElement>): void {
  evento.preventDefault();
}
