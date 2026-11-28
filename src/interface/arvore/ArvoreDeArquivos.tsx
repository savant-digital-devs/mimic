import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { motivoDe } from '../../compartilhado/erros';
import { ACESSO_NEGADO_NA_ARVORE, PASTA_VAZIA, PESQUISAR_NOS_ARQUIVOS, semLeitura } from '../../compartilhado/textos';
import { Tooltip } from '../comum/Tooltip';
import { useDepoisDe } from '../comum/usar-depois-de';
import { aoRevelarNaArvore, pastasMae } from '../editor/revelar-na-arvore';
import type { ProjetoNaBarra } from '../estado/contrato';
import { focarElemento } from '../foco/focar';
import { SeletorDeProjetos } from '../workspaces/SeletorDeProjetos';
import { FaixaDaObservacao } from './FaixaDaObservacao';
import { estadoDaArvore } from './fonte-da-arvore';
import { LinhaDaArvore, PREFIXO_DO_ITEM } from './LinhaDaArvore';
import { achatar, type Linha } from './linhas';
import { NomeDoItem } from './NomeDoItem';
import type { PedidoDeMenu } from './pedido-de-menu';
import { acaoDaTecla } from './teclado-da-arvore';
import { ALTURA_DA_LINHA, indicesDesenhados, janela } from './virtualizacao';
import '../comum/tooltip.css';
import './arvore.css';

/** R-06.10: o indicador de carregando da raiz só aparece depois de 200 ms. */
const ATRASO_DO_INDICADOR_MS = 200;
/** A tecla de menu e Shift+F10 também geram `contextmenu`; o pedido feito pelo teclado já basta. */
const JANELA_DO_MENU_PELO_TECLADO_MS = 400;
/** Folga mínima entre a dica fixa e as bordas de cima e de baixo da janela (px), como no `Tooltip`. */
const MARGEM_DA_JANELA = 8;
const SEM_LINHAS: readonly Linha[] = [];

interface Propriedades {
  projeto: ProjetoNaBarra;
  /** O `data-foco` lembrado na árvore deste projeto (R-06.9): a árvore volta a ele. */
  lembrado: string | null;
  /** Chamado quando a primeira leitura da raiz termina (lida ou com erro): a marca `pronto`. */
  aoTerminarLeitura?: () => void;
  /** Clique ou Enter num arquivo (R-02.3): quem recebe abre a aba, ou ativa a que já existe, e leva o foco ao editor. */
  aoAbrirArquivo?: (relativo: string) => void;
  aoPesquisar?: () => void;
  /** O menu de contexto (tarefa 9): o que devolve é desenhado enquanto o pedido está aberto; `fechar` o fecha. */
  menu?: (pedido: PedidoDeMenu, fechar: () => void) => ReactNode;
}

/**
 * A árvore de arquivos completa (F-02, D-146, D-149): o seletor de projetos (F-17, R-17.4) e o nome do projeto no topo, a faixa da observação (D-153) e a lista
 * virtualizada das pastas abertas, um `tree` com foco móvel. Só as linhas da janela visível são desenhadas, mais a linha
 * com foco quando ela está fora; o espaço das outras vai por dois blocos vazios da lista (`arvore.css`). Uma instância por projeto e pasta (a
 * troca de projeto refaz a lista e devolve a rolagem guardada no armazém).
 */
export function ArvoreDeArquivos(propriedades: Propriedades) {
  const { projeto } = propriedades;
  return <ConteudoDaArvore key={`${projeto.id}|${projeto.pastaId}`} {...propriedades} />;
}

function indiceDe(alvo: EventTarget | null): number | null {
  if (!(alvo instanceof Element)) return null;
  const li = alvo.closest<HTMLElement>('[data-linha]');
  if (!li) return null;
  const indice = Number(li.dataset['linha']);
  return Number.isInteger(indice) ? indice : null;
}

/** O nome foi cortado na linha (R-02.9): a dica com o nome inteiro vale. */
function nomeCortado(li: Element): boolean {
  const nome = li.querySelector<HTMLElement>('.nome-do-item');
  return nome !== null && nome.scrollWidth > nome.clientWidth;
}

interface Dica {
  chave: string;
  nome: string;
  alvo: HTMLElement;
}

function ConteudoDaArvore({ projeto, lembrado, aoTerminarLeitura, aoAbrirArquivo, aoPesquisar, menu }: Propriedades) {
  const estado = estadoDaArvore();
  const rotuloId = useId();
  const { id: projetoId, pastaId } = projeto;
  const disponivel = projeto.estado === 'disponivel';

  const retrato = useSyncExternalStore(estado.assinar, () => estado.retrato(projetoId));
  const linhas = useMemo(() => (disponivel ? achatar(retrato) : SEM_LINHAS), [retrato, disponivel]);
  // Chave → índice, refeito só quando as linhas mudam (nunca na rolagem).
  const mapa = useMemo(() => {
    const m = new Map<string, number>();
    for (let i = 0; i < linhas.length; i++) m.set(linhas[i]!.chave, i);
    return m;
  }, [linhas]);

  // Projeto ativo enquanto a árvore está na tela; a pronto é a primeira leitura da raiz depois de entrar.
  const aoTerminar = useRef(aoTerminarLeitura);
  aoTerminar.current = aoTerminarLeitura;
  const terminou = useRef(false);
  useEffect(() => {
    if (!disponivel) return;
    terminou.current = false;
    estado.entrar({ id: projetoId, pastaId });
    return () => estado.sair();
  }, [estado, projetoId, pastaId, disponivel]);
  useEffect(() => {
    if (!disponivel || terminou.current) return;
    // Lido do armazém agora (depois do `entrar`), não do retrato do desenho, que pode ser de antes da releitura.
    const raiz = estado.retrato(projetoId).leituras.get('');
    if (raiz?.tipo !== 'lida' && raiz?.tipo !== 'erro') return;
    terminou.current = true;
    aoTerminar.current?.();
  }, [estado, retrato, projetoId, disponivel]);

  // Estado da raiz (D-132 (1) a (4)): carregando, vazia, acesso negado, erro de leitura; a anterior fica na releitura.
  const raiz = disponivel ? retrato.leituras.get('') : undefined;
  const raizVisivel = raiz?.tipo === 'lida' ? raiz.listagem : raiz?.tipo === 'lendo' ? raiz.anterior : null;
  const carregando = raiz === undefined || (raiz.tipo === 'lendo' && raiz.anterior === null);
  const mostrarIndicador = useDepoisDe(carregando, ATRASO_DO_INDICADOR_MS);
  let textoDaRaiz: string | null = null;
  if (raiz?.tipo === 'erro') {
    textoDaRaiz =
      raiz.codigo === 'ACESSO_NEGADO' ? ACESSO_NEGADO_NA_ARVORE : semLeitura(projeto.caminho, motivoDe(raiz.codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : raiz.codigo));
  } else if (raizVisivel !== null && raizVisivel.nomes.length === 0 && raizVisivel.total === 0) {
    textoDaRaiz = PASTA_VAZIA;
  }

  // Rolagem e altura da lista. `rolagemAgora` acompanha cada evento de rolagem (a âncora das mudanças usa o valor de antes
  // do desenho); o estado `rolagem` muda no máximo uma vez por quadro e decide a janela.
  const [lista, setLista] = useState<HTMLUListElement | null>(null);
  const [rolagem, setRolagem] = useState(0);
  const [altura, setAltura] = useState(0);
  const rolagemAgora = useRef(0);
  const quadro = useRef(0);
  /** A rolagem guardada do projeto volta quando as primeiras linhas aparecem (D-149, CA-C.4). */
  const restaurar = useRef(true);
  useEffect(() => () => cancelAnimationFrame(quadro.current), []);

  useLayoutEffect(() => {
    if (!lista) return;
    // Lista nova (a raiz voltou de um estado): a janela parte da rolagem dela, não da lista anterior.
    rolagemAgora.current = lista.scrollTop;
    setRolagem(lista.scrollTop);
    setAltura(lista.clientHeight);
    const observador = new ResizeObserver(() => setAltura(lista.clientHeight));
    observador.observe(lista);
    return () => observador.disconnect();
  }, [lista]);

  const aoRolar = () => {
    if (!lista) return;
    rolagemAgora.current = lista.scrollTop;
    if (quadro.current !== 0) return;
    quadro.current = requestAnimationFrame(() => {
      quadro.current = 0;
      const px = lista.scrollTop;
      rolagemAgora.current = px;
      setRolagem(px);
      if (!restaurar.current) estado.guardarRolagem(projetoId, px);
    });
  };

  const { inicio, fim, antes, depois } = janela(rolagem, altura, linhas.length);

  // O espaço das linhas não desenhadas, pelo CSSOM (sem estilo em linha, D-123); sempre a altura de todas as linhas.
  useLayoutEffect(() => {
    if (!lista) return;
    lista.style.setProperty('--arvore-antes', `${antes}px`);
    lista.style.setProperty('--arvore-depois', `${depois}px`);
  }, [lista, antes, depois]);

  // R-02.4: as linhas mudaram (disco, abrir, fechar): a primeira linha visível de antes volta ao mesmo deslocamento, se
  // ainda existe. Na primeira vez com linhas, a rolagem guardada do projeto volta.
  const desenhadas = useRef<readonly Linha[]>(linhas);
  useLayoutEffect(() => {
    const anteriores = desenhadas.current;
    desenhadas.current = linhas;
    if (!lista || linhas.length === 0) return;
    if (restaurar.current) {
      restaurar.current = false;
      lista.scrollTop = estado.retrato(projetoId).rolagem;
    } else if (anteriores !== linhas) {
      const topo = rolagemAgora.current;
      const primeira = Math.floor(topo / ALTURA_DA_LINHA);
      const chave = anteriores[primeira]?.chave;
      const nova = chave === undefined ? undefined : mapa.get(chave);
      if (nova === undefined || nova === primeira) return;
      lista.scrollTop = nova * ALTURA_DA_LINHA + (topo - primeira * ALTURA_DA_LINHA);
    } else {
      return;
    }
    rolagemAgora.current = lista.scrollTop;
    setRolagem(lista.scrollTop);
    estado.guardarRolagem(projetoId, lista.scrollTop);
  }, [lista, linhas, mapa, estado, projetoId]);

  // Foco móvel: a chave da linha com `tabindex="0"`. Se a linha sumiu, vale a que ficou no mesmo índice, senão a anterior
  // (D-135 (4)); o item lembrado que ainda não apareceu (pasta ainda lendo) continua esperado até alguém mover o foco.
  const [atual, setAtual] = useState<string | null>(() => (lembrado?.startsWith(PREFIXO_DO_ITEM) ? lembrado.slice(PREFIXO_DO_ITEM.length) : null));
  const atualVisto = useRef(false);
  const ultimoIndice = useRef(0);
  const indiceDoAtual = atual === null ? undefined : mapa.get(atual);
  const indiceAtual = linhas.length === 0 ? -1 : (indiceDoAtual ?? Math.min(ultimoIndice.current, linhas.length - 1));
  const chaveAtual = indiceAtual < 0 ? null : linhas[indiceAtual]!.chave;
  useLayoutEffect(() => {
    if (indiceAtual < 0) return;
    ultimoIndice.current = indiceAtual;
    if (indiceDoAtual !== undefined) atualVisto.current = true;
    else if (atual === null || atualVisto.current) setAtual(chaveAtual);
  });

  // O foco que estava aqui dentro continua aqui dentro quando o elemento com ele sai (linha que sumiu do disco, raiz que
  // virou estado), e nunca entra se não estava (R-02.4, D-135 (4)). Lido antes do commit.
  // O menu de contexto da árvore (portal no `body`) conta como dentro: fechado com a âncora já fora do DOM (linha que o disco
  // tirou), o foco volta à árvore em vez de cair no corpo da página.
  const conteudo = useRef<HTMLDivElement>(null);
  const focoDentro = useRef(false);
  const menuAberto = useRef(false);
  const ativoAgora = document.activeElement;
  focoDentro.current =
    (conteudo.current?.contains(ativoAgora) ?? false) || (menuAberto.current && ativoAgora instanceof Element && ativoAgora.closest('[role="menu"]') !== null);
  /** Índice da linha que o teclado mandou focar, cumprido depois do desenho (ela pode ainda não estar no DOM). */
  const focoPedido = useRef<number | null>(null);
  useLayoutEffect(() => {
    const raizDoConteudo = conteudo.current;
    if (!raizDoConteudo) return;
    const pedido = focoPedido.current;
    focoPedido.current = null;
    if (pedido !== null) {
      const alvo = raizDoConteudo.querySelector<HTMLElement>(`[data-linha="${pedido}"]`);
      if (alvo) {
        focarElemento(alvo);
        return;
      }
    }
    if (!focoDentro.current) return;
    // Só devolve o foco que se perdeu (o elemento com ele saiu do DOM e o foco foi ao corpo): o que foi para outro lugar de
    // propósito, como o primeiro item do menu que acabou de abrir, fica lá.
    const ativo = document.activeElement;
    if (ativo instanceof HTMLElement && ativo !== document.body && ativo.isConnected) return;
    const destino = raizDoConteudo.querySelector<HTMLElement>('[data-foco-inicial]');
    if (destino) focarElemento(destino);
  });

  /** Rola o mínimo para a linha ficar inteira na vista. */
  const mostrarLinha = (indice: number) => {
    if (!lista) return;
    const topo = indice * ALTURA_DA_LINHA;
    let alvo = lista.scrollTop;
    if (topo < alvo) alvo = topo;
    else if (topo + ALTURA_DA_LINHA > alvo + lista.clientHeight) alvo = topo + ALTURA_DA_LINHA - lista.clientHeight;
    if (alvo === lista.scrollTop) return;
    lista.scrollTop = alvo;
    rolagemAgora.current = lista.scrollTop;
    setRolagem(lista.scrollTop);
  };

  // R-02.6 e CA-02.11: o editor ativou uma aba e pede o arquivo dela à vista: as pastas-mãe abrem, a linha fica selecionada
  // e, quando aparece (a leitura das pastas é assíncrona), a lista rola até ela. O foco não se move.
  const [aRevelar, setARevelar] = useState<string | null>(null);
  useEffect(
    () =>
      aoRevelarNaArvore((doProjeto, relativo) => {
        if (doProjeto !== projetoId) return;
        const abertas = estado.retrato(projetoId).abertas;
        for (const pasta of pastasMae(relativo)) if (!abertas.has(pasta)) estado.abrir(projetoId, pasta);
        estado.selecionar(projetoId, relativo);
        setARevelar(relativo);
      }),
    [estado, projetoId],
  );
  const indiceARevelar = aRevelar === null ? undefined : mapa.get(aRevelar);
  useLayoutEffect(() => {
    if (indiceARevelar === undefined) return;
    mostrarLinha(indiceARevelar);
    setARevelar(null);
  });

  const focarLinha = (indice: number) => {
    const linha = linhas[indice];
    if (!linha) return;
    mostrarLinha(indice);
    atualVisto.current = true;
    setAtual(linha.chave);
    focoPedido.current = indice;
  };

  // Menu de contexto (tarefa 9): a árvore só faz o pedido; quem desenha é `menu`.
  const [pedido, setPedido] = useState<PedidoDeMenu | null>(null);
  const fecharMenu = useCallback(() => setPedido(null), []);
  useLayoutEffect(() => {
    menuAberto.current = pedido !== null;
  }, [pedido]);
  const menuPeloTeclado = useRef(0);
  const pedirMenuDoItem = (linha: Linha, ancora: HTMLElement) => {
    if (linha.papel !== 'item') return;
    setPedido({ alvo: { tipo: 'item', relativo: linha.chave, tipoDoItem: linha.tipo, nome: linha.nome }, ancora });
  };

  // Dica do nome inteiro (R-02.9): uma só, na linha sob o ponteiro ou com foco, quando o nome está cortado.
  const [dicaSobre, setDicaSobre] = useState<Dica | null>(null);
  const [dicaFoco, setDicaFoco] = useState<Dica | null>(null);
  const dicaDe = (li: HTMLElement, linha: Linha | undefined): Dica | null =>
    linha?.papel === 'item' && nomeCortado(li) ? { chave: linha.chave, nome: linha.nome, alvo: li } : null;

  const aoTeclar = (evento: KeyboardEvent<HTMLUListElement>) => {
    if (linhas.length === 0) return;
    const deAgora = indiceDe(evento.target) ?? indiceAtual;
    const tecla = { key: evento.key, ctrl: evento.ctrlKey, alt: evento.altKey, meta: evento.metaKey, shift: evento.shiftKey };
    const acao = acaoDaTecla(tecla, linhas, deAgora, Math.max(1, Math.floor(altura / ALTURA_DA_LINHA)));
    if (!acao) return;
    evento.preventDefault();
    const linha = linhas[acao.indice];
    if (!linha) return;
    switch (acao.tipo) {
      case 'focar':
        focarLinha(acao.indice);
        break;
      case 'abrir':
        estado.abrir(projetoId, linha.chave);
        break;
      case 'fechar':
        estado.fechar(projetoId, linha.chave);
        break;
      case 'ativar':
        // R-02.3 (no lugar da D-151): Enter num arquivo seleciona a linha e abre a aba; no que não é arquivo, só seleciona.
        if (linha.papel !== 'item') break;
        estado.selecionar(projetoId, linha.chave);
        if (linha.tipo === 'arquivo') aoAbrirArquivo?.(linha.chave);
        break;
      case 'menu': {
        const ancora = evento.target instanceof HTMLElement ? evento.target.closest<HTMLElement>('[data-linha]') : null;
        if (!ancora) break;
        menuPeloTeclado.current = performance.now();
        pedirMenuDoItem(linha, ancora);
        break;
      }
    }
  };

  const aoFocar = (evento: FocusEvent<HTMLUListElement>) => {
    const indice = indiceDe(evento.target);
    const linha = indice === null ? undefined : linhas[indice];
    if (!linha || !(evento.target instanceof HTMLElement)) return;
    atualVisto.current = true;
    setAtual(linha.chave);
    if (linha.papel === 'item') estado.selecionar(projetoId, linha.chave);
    setDicaFoco(dicaDe(evento.target, linha));
  };

  const aoDesfocar = (evento: FocusEvent<HTMLUListElement>) => {
    if (!(evento.relatedTarget instanceof Node && evento.currentTarget.contains(evento.relatedTarget))) setDicaFoco(null);
  };

  const aoClicar = (evento: MouseEvent<HTMLUListElement>) => {
    const indice = indiceDe(evento.target);
    const linha = indice === null ? undefined : linhas[indice];
    if (!linha || linha.papel !== 'item') return;
    const li = (evento.target as Element).closest<HTMLElement>('[data-linha]');
    if (li && document.activeElement !== li) li.focus();
    estado.selecionar(projetoId, linha.chave);
    if (linha.expansivel) estado.alternar(projetoId, linha.chave);
    // R-02.3: o clique simples num arquivo abre a aba (o segundo clique de um duplo clique só a ativa de novo).
    else if (linha.tipo === 'arquivo' && evento.button === 0) aoAbrirArquivo?.(linha.chave);
  };

  const aoPedirMenu = (evento: MouseEvent<HTMLUListElement>) => {
    evento.preventDefault();
    // Tecla de menu e Shift+F10 chegam pelo `keydown` (ponto ausente); aqui só o botão direito.
    if (evento.button !== 2 || performance.now() - menuPeloTeclado.current < JANELA_DO_MENU_PELO_TECLADO_MS) return;
    const li = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-linha]') : null;
    if (li) {
      const indice = indiceDe(li);
      const linha = indice === null ? undefined : linhas[indice];
      if (!linha || linha.papel !== 'item') return;
      if (document.activeElement !== li) li.focus();
      pedirMenuDoItem(linha, li);
      return;
    }
    // A âncora recebe o foco ao fechar: a linha com foco móvel (sempre desenhada, mesmo fora da janela); sem linhas, a
    // própria lista, que então tem `tabindex="0"`. Nunca o corpo da página.
    const lista = evento.currentTarget;
    const daLinha = indiceAtual < 0 ? null : lista.querySelector<HTMLElement>(`[data-linha="${indiceAtual}"]`);
    setPedido({ alvo: { tipo: 'vazio' }, ancora: daLinha ?? lista, ponto: { x: evento.clientX, y: evento.clientY } });
  };

  const aoPassar = (evento: MouseEvent<HTMLUListElement>) => {
    const li = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-linha]') : null;
    const indice = li ? indiceDe(li) : null;
    const linha = indice === null ? undefined : linhas[indice];
    if (li && linha && dicaSobre?.chave === linha.chave && dicaSobre.alvo === li) return;
    setDicaSobre(li ? dicaDe(li, linha) : null);
  };

  let corpo: ReactNode;
  if (textoDaRaiz !== null) {
    // Sem itens não há `tree` (ele exige `treeitem`): o estado é um texto focável, o destino de F6 e de Ctrl+Shift+E.
    corpo = (
      <p className="arvore__estado" tabIndex={0} data-foco="arvore-estado" data-foco-inicial aria-describedby={rotuloId}>
        {textoDaRaiz}
      </p>
    );
  } else {
    // Uma lista só de filhos (com a linha de foco fora da janela no lugar dela na ordem): a mesma chave nunca troca de
    // lugar entre listas, então o elemento com foco não é desmontado pela virtualização.
    const filhos: ReactNode[] = [];
    const desenhar = (indice: number, fora: boolean) => {
      const linha = linhas[indice]!;
      filhos.push(
        <LinhaDaArvore
          key={linha.chave}
          linha={linha}
          indice={indice}
          atual={indice === indiceAtual}
          selecionada={linha.chave === retrato.selecionado}
          topo={fora ? indice * ALTURA_DA_LINHA : null}
        />,
      );
    };
    for (const { indice, fora } of indicesDesenhados({ inicio, fim }, indiceAtual)) desenhar(indice, fora);
    corpo = (
      <>
        <ul
          ref={setLista}
          className="arvore__lista"
          role="tree"
          aria-labelledby={rotuloId}
          aria-busy={carregando || undefined}
          // Carregando, o próprio `tree` recebe o foco (ainda não há item).
          tabIndex={linhas.length === 0 ? 0 : undefined}
          data-foco-inicial={linhas.length === 0 || undefined}
          onKeyDown={aoTeclar}
          onScroll={aoRolar}
          onClick={aoClicar}
          onFocus={aoFocar}
          onBlur={aoDesfocar}
          onContextMenu={aoPedirMenu}
          onMouseOver={aoPassar}
          onMouseLeave={() => setDicaSobre(null)}
        >
          {filhos}
        </ul>
        {mostrarIndicador && <span className="indicador arvore__indicador" aria-hidden="true" />}
      </>
    );
  }

  const dica = dicaSobre ?? (dicaFoco !== null && dicaFoco.chave === chaveAtual ? dicaFoco : null);

  return (
    <div ref={conteudo} className="arvore__conteudo">
      {/* F-17 (R-17.4): o seletor de projetos do workspace ativo, antes do nome da pasta e da lupa. */}
      <SeletorDeProjetos flutuante={false} />
      <div className="arvore__topo">
        <p className="arvore__rotulo" id={rotuloId}>
          {projeto.nome}
        </p>
        {aoPesquisar && (
          <Tooltip texto={PESQUISAR_NOS_ARQUIVOS} atalho="Ctrl+Shift+F" lado="abaixo-fim">
            <button type="button" className="arvore__pesquisar" aria-label={PESQUISAR_NOS_ARQUIVOS} onClick={aoPesquisar}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="6" />
                <path d="M20 20l-4.2-4.2" />
              </svg>
            </button>
          </Tooltip>
        )}
      </div>
      <FaixaDaObservacao projeto={projeto} />
      {corpo}
      {dica && (
        <DicaDoNome
          key={dica.chave}
          dica={dica}
          aoFechar={() => {
            setDicaSobre(null);
            setDicaFoco(null);
          }}
        />
      )}
      {pedido && menu?.(pedido, fecharMenu)}
    </div>
  );
}

/**
 * A dica com o nome inteiro, com as classes do `Tooltip` (fixa, à direita da linha). O `Tooltip` envolve o próprio filho
 * num `span`, o que poria um elemento que não é `treeitem` dentro do `tree`; aqui a dica é uma só para a lista inteira.
 * Só visual: o nome inteiro já é o texto da linha para o leitor de tela.
 */
function DicaDoNome({ dica, aoFechar }: { dica: Dica; aoFechar: () => void }) {
  const elemento = useRef<HTMLSpanElement>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  useEffect(() => {
    const aoTeclar = (evento: globalThis.KeyboardEvent) => {
      if (evento.key === 'Escape') fechar.current();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, []);

  // Posição pelo CSSOM (D-123), recalculada na rolagem; a linha desmontada pela virtualização esconde a dica.
  useLayoutEffect(() => {
    const posicionar = () => {
      const caixa = elemento.current;
      if (!caixa) return;
      if (!dica.alvo.isConnected) {
        caixa.hidden = true;
        return;
      }
      const ret = dica.alvo.getBoundingClientRect();
      const metade = caixa.offsetHeight / 2;
      const centro = ret.top + ret.height / 2;
      const y = Math.max(MARGEM_DA_JANELA + metade, Math.min(centro, window.innerHeight - MARGEM_DA_JANELA - metade));
      caixa.style.setProperty('--tooltip-x', `${ret.right}px`);
      caixa.style.setProperty('--tooltip-y', `${y}px`);
    };
    posicionar();
    window.addEventListener('scroll', posicionar, true);
    window.addEventListener('resize', posicionar);
    return () => {
      window.removeEventListener('scroll', posicionar, true);
      window.removeEventListener('resize', posicionar);
    };
  }, [dica.alvo]);

  return (
    <span ref={elemento} className="tooltip tooltip--direita tooltip--fixa arvore__dica" aria-hidden="true">
      <NomeDoItem nome={dica.nome} />
    </span>
  );
}
