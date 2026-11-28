import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { acoesDoProjeto, FILTRAR_PROJETOS, LISTA_DE_PROJETOS, ROTULO_DO_SELETOR_DE_PROJETOS } from '../../compartilhado/textos';
import { abaEmAlerta } from '../editor/estado-do-editor';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { useAcoesDoProjeto } from '../projetos/acoes-do-projeto';
import { ConfiguracoesDoProjeto } from '../projetos/ConfiguracoesDoProjeto';
import { abreOMenu } from '../projetos/menu-do-projeto';
import { MenuDoProjeto } from '../projetos/MenuDoProjeto';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';
import { reservaDaBarra } from '../foco/precedencia';
import { seletorDeProjetos } from './abrir-seletor';
import { comFiltro, descreverOpcoes, filtrarOpcoes, indiceDaBusca, indiceDaTeclaNaLista, type OpcaoDescrita } from './seletor';
import './seletor.css';

/** A busca pela digitação junta as teclas que chegam com menos deste intervalo entre elas (ms). */
const INTERVALO_DA_BUSCA_MS = 700;

/**
 * D-135 (item 1), R-06.9: "Fechar projeto", "Remover da lista" ou "Mover para…" pelo menu tira o projeto da lista e o menu
 * devolve o foco ao seletor. Quando quem sai é o projeto ativo, o explorador do novo ativo é outro (outro seletor) e o combobox
 * focado sai da página: o seletor recém-montado põe o foco no combobox dele e marca a reserva da barra, que vence a volta à
 * região lembrada do novo ativo (como fazia a barra de ícones antes de F-17). Vale uma vez e por pouco tempo.
 */
const VALIDADE_DO_FOCO_AO_SAIR_MS = 2_000;
let focoAoSair: number | null = null;

interface Propriedades {
  /**
   * `false`: o do topo do explorador. `true`: o que Ctrl+Shift+O (ou o nome do projeto na barra de título) abre sob a barra de
   * título quando a árvore não está na tela; já nasce com a lista aberta e sai da tela quando ela fecha.
   */
  flutuante: boolean;
}

/** Tecla que escreve um caractere (a busca pela digitação), sem Ctrl, Alt nem Meta. */
const imprimivel = (evento: KeyboardEvent): boolean => evento.key.length === 1 && !evento.ctrlKey && !evento.altKey && !evento.metaKey;

/**
 * O seletor de projetos (F-17, R-17.4): um combobox desenhado ("Projeto") com a lista dos projetos do workspace ativo, na ordem;
 * cada opção tem a marca da cor, o nome e os indicadores de R-17.17 (nome falado "geopay-back, terminal em execução").
 * Teclado: setas, Home e End andam (o foco fica no combobox, com `aria-activedescendant`), a digitação busca pelo começo do
 * nome, Enter escolhe, Esc fecha e devolve o foco. Com mais de 8 projetos, um campo de filtro no topo da lista recebe o foco.
 * Escolher torna o projeto o ativo (R-01.2). Botão direito, tecla de menu ou Shift+F10 numa opção, e o "⋯" ao lado ("Ações do
 * projeto <nome>"), abrem o menu do projeto (R-07.2 com "Mover para…").
 */
export function SeletorDeProjetos({ flutuante }: Propriedades) {
  const loja = useLoja();
  const { projetos, ativoId, workspaces, workspaceAtivoId } = useEstadoDaLoja().projetos;
  // R-17.17: execução (D-047) e aba em alerta (R-03.7) são estado da interface, como na coluna de workspaces.
  const terminais = useSyncExternalStore(estadoDosTerminais().assinar, estadoDosTerminais().obter);
  const editor = useSyncExternalStore(estadoDoEditor().assinar, estadoDoEditor().obter);
  const workspace = workspaces.find((w) => w.id === workspaceAtivoId);
  const opcoes = descreverOpcoes(
    workspace?.projetoIds ?? [],
    projetos,
    ativoId,
    (id) => terminais.porProjeto.get(id)?.abas.some((aba) => aba.emExecucao) ?? false,
    (id) => editor.porProjeto.get(id)?.abas.some(abaEmAlerta) ?? false,
  );
  const ativo = projetos.find((p) => p.id === ativoId) ?? null;
  const acoes = useAcoesDoProjeto();

  const idBase = useId();
  const idDaLista = `${idBase}-lista`;
  const idDaOpcao = (projetoId: string) => `${idBase}-opcao-${projetoId}`;
  const raiz = useRef<HTMLDivElement>(null);
  const combobox = useRef<HTMLButtonElement>(null);
  const campoDoFiltro = useRef<HTMLInputElement>(null);
  const elementosDasOpcoes = useRef(new Map<string, HTMLLIElement>());
  /** Quem recebe o foco de volta com Esc (o terminal, no Ctrl+Shift+O; o próprio combobox, no clique). */
  const origem = useRef<HTMLElement | null>(null);
  const busca = useRef({ texto: '', ate: 0 });

  // D-135 (item 1): o seletor do novo ativo, montado depois de o ativo sair pelo menu, recebe o foco que caiu no corpo.
  useLayoutEffect(() => {
    if (flutuante || focoAoSair === null) return;
    const valido = performance.now() - focoAoSair <= VALIDADE_DO_FOCO_AO_SAIR_MS;
    focoAoSair = null;
    const foco = document.activeElement;
    if (!valido || (foco && foco !== document.body && foco.isConnected)) return;
    combobox.current?.focus();
    reservaDaBarra.registrar(loja.obter().projetos.ativoId);
    // Só na montagem.
  }, []);

  const [aberta, setAberta] = useState(flutuante);
  const [filtro, setFiltro] = useState('');
  const [destacadoId, setDestacadoId] = useState<string | null>(flutuante ? ativoId : null);
  const [menu, setMenu] = useState<{ projetoId: string; ancora: HTMLElement } | null>(null);

  const filtravel = comFiltro(opcoes.length);
  const visiveis = filtravel ? filtrarOpcoes(opcoes, filtro) : opcoes;
  const destacado = visiveis.findIndex((o) => o.id === destacadoId);
  const campoComFoco = (): HTMLElement | null => (filtravel && aberta ? campoDoFiltro.current : combobox.current);

  const abrirLista = (deOnde: HTMLElement | null) => {
    origem.current = deOnde;
    setFiltro('');
    setDestacadoId(ativoId ?? opcoes[0]?.id ?? null);
    setMenu(null);
    setAberta(true);
  };
  // O pedido de fora (Ctrl+Shift+O, nome na barra de título) chama a versão da hora.
  const abrirDaHora = useRef(abrirLista);
  abrirDaHora.current = abrirLista;

  /** Fecha a lista. `devolver`: o foco volta a quem o tinha antes (Esc) ou ao combobox. */
  const fecharLista = (devolver: boolean) => {
    setAberta(false);
    setFiltro('');
    busca.current = { texto: '', ate: 0 };
    if (flutuante) {
      const { origem: antes } = seletorDeProjetos.flutuante.obter();
      seletorDeProjetos.flutuante.fechar();
      if (devolver && antes?.isConnected) antes.focus();
      return;
    }
    if (!devolver) return;
    const destino = origem.current?.isConnected ? origem.current : combobox.current;
    origem.current = null;
    destino?.focus();
  };

  const escolher = (opcao: OpcaoDescrita) => {
    fecharLista(false);
    if (!flutuante) combobox.current?.focus();
    if (opcao.id !== ativoId) void loja.ativar(opcao.id);
  };

  // O do explorador atende o pedido de fora quando está na tela (a árvore pode estar escondida com `hidden`).
  useEffect(() => {
    if (flutuante) return;
    return seletorDeProjetos.registrarNoExplorador((deOnde) => {
      const alvo = combobox.current;
      if (!alvo || !alvo.isConnected || !alvo.checkVisibility()) return false;
      abrirDaHora.current(deOnde);
      return true;
    });
  }, [flutuante]);

  // Lista aberta: o foco vai ao campo de filtro (mais de 8) ou fica no combobox.
  useLayoutEffect(() => {
    if (!aberta) return;
    (filtravel ? campoDoFiltro.current : combobox.current)?.focus();
    // Só na abertura.
  }, [aberta]);

  // A opção destacada sempre à vista na lista que rola.
  useEffect(() => {
    if (aberta && destacadoId !== null) elementosDasOpcoes.current.get(destacadoId)?.scrollIntoView({ block: 'nearest' });
  }, [aberta, destacadoId]);

  // Clique fora fecha (o menu do projeto e os diálogos contam como dentro).
  useEffect(() => {
    if (!aberta && !flutuante) return;
    const aoApertar = (evento: PointerEvent) => {
      const alvo = evento.target instanceof Element ? evento.target : null;
      if (alvo && (raiz.current?.contains(alvo) || alvo.closest('.menu-raiz, [role="dialog"]'))) return;
      if (flutuante) fecharLista(false);
      else setAberta(false);
    };
    document.addEventListener('pointerdown', aoApertar, true);
    return () => document.removeEventListener('pointerdown', aoApertar, true);
  });

  const destacar = (indice: number | null) => {
    if (indice === null) return;
    const alvo = visiveis[indice];
    if (alvo) setDestacadoId(alvo.id);
  };

  const abrirMenuDa = (projetoId: string, ancora: HTMLElement) => setMenu({ projetoId, ancora });

  const aoTeclar = (evento: KeyboardEvent<HTMLElement>) => {
    const noFiltro = evento.currentTarget === campoDoFiltro.current;
    if (!aberta) {
      if (evento.ctrlKey || evento.metaKey) return;
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(evento.key) || (imprimivel(evento) && !noFiltro)) {
        evento.preventDefault();
        abrirLista(combobox.current);
        if (imprimivel(evento) && evento.key !== ' ') buscar(evento.key, ativoId);
        return;
      }
      if (evento.key === 'Escape' && flutuante) {
        evento.preventDefault();
        fecharLista(true);
      }
      return;
    }
    if (abreOMenu(evento)) {
      const opcao = visiveis[destacado];
      const elemento = opcao ? elementosDasOpcoes.current.get(opcao.id) : undefined;
      if (opcao && elemento) {
        evento.preventDefault();
        abrirMenuDa(opcao.id, elemento);
      }
      return;
    }
    if (evento.ctrlKey || evento.altKey || evento.metaKey) return;
    const movimento = indiceDaTeclaNaLista(evento.key, destacado, visiveis.length);
    // No campo de filtro, Home e End são do texto.
    if (movimento !== null && !(noFiltro && (evento.key === 'Home' || evento.key === 'End'))) {
      evento.preventDefault();
      destacar(movimento);
      return;
    }
    switch (evento.key) {
      case 'Enter': {
        evento.preventDefault();
        const opcao = visiveis[destacado];
        if (opcao) escolher(opcao);
        return;
      }
      case 'Escape':
        evento.preventDefault();
        evento.stopPropagation();
        fecharLista(true);
        return;
      case 'Tab':
        fecharLista(false);
        return;
      default:
        break;
    }
    if (noFiltro) return;
    if (evento.key === ' ' && busca.current.texto === '') {
      evento.preventDefault();
      const opcao = visiveis[destacado];
      if (opcao) escolher(opcao);
      return;
    }
    if (imprimivel(evento)) {
      evento.preventDefault();
      buscar(evento.key, destacadoId);
    }
  };

  /** A busca pela digitação (R-17.4): junta as teclas próximas e destaca a primeira opção que começa pelo texto. */
  const buscar = (tecla: string, aPartir: string | null) => {
    const agora = Date.now();
    const texto = agora < busca.current.ate ? busca.current.texto + tecla : tecla;
    busca.current = { texto, ate: agora + INTERVALO_DA_BUSCA_MS };
    const atual = opcoes.findIndex((o) => o.id === aPartir);
    const achado = indiceDaBusca(
      opcoes.map((o) => o.nome),
      atual,
      texto,
    );
    if (achado !== null) setDestacadoId(opcoes[achado]!.id);
  };

  const projetoDoMenu = menu === null ? undefined : projetos.find((p) => p.id === menu.projetoId);
  // O projeto que saiu (fechado, movido) leva junto o menu dele.
  useEffect(() => {
    if (menu !== null && !projetoDoMenu) setMenu(null);
  }, [menu, projetoDoMenu]);
  const outrosWorkspaces = workspaces.filter((w) => w.id !== projetoDoMenu?.workspaceId).map((w) => ({ id: w.id, nome: w.nome }));

  const idAtivo = aberta && destacado >= 0 ? idDaOpcao(visiveis[destacado]!.id) : undefined;

  return (
    <div
      ref={raiz}
      className={`seletor-de-projetos${flutuante ? ' seletor-de-projetos--flutuante' : ''}`}
      data-aberta={aberta || undefined}
      onBlur={(evento) => {
        // O foco saiu do seletor (e não foi para o menu do projeto, nem para um diálogo): a lista fecha.
        const para = evento.relatedTarget instanceof Element ? evento.relatedTarget : null;
        if (para && (raiz.current?.contains(para) || para.closest('.menu-raiz, [role="dialog"]'))) return;
        if (menu !== null) return;
        if (flutuante) {
          if (para) fecharLista(false);
        } else if (aberta) setAberta(false);
      }}
    >
      <div className="seletor-de-projetos__linha">
        <button
          ref={combobox}
          type="button"
          role="combobox"
          className="seletor-de-projetos__campo"
          // O nome acessível diz o rótulo e o projeto atual ("Projeto api"): `aria-label` esconderia o valor do leitor de tela.
          aria-labelledby={`${idBase}-rotulo ${idBase}-nome`}
          aria-haspopup="listbox"
          aria-expanded={aberta}
          aria-controls={aberta ? idDaLista : undefined}
          aria-activedescendant={filtravel ? undefined : idAtivo}
          data-foco="seletor-de-projetos"
          onClick={() => (aberta ? fecharLista(false) : abrirLista(combobox.current))}
          onKeyDown={aoTeclar}
        >
          <span id={`${idBase}-rotulo`} className="seletor-de-projetos__rotulo">
            {ROTULO_DO_SELETOR_DE_PROJETOS}
          </span>
          {ativo && <span className="seletor-de-projetos__cor" data-cor={ativo.cor} data-marca="cor" aria-hidden="true" />}
          <span id={`${idBase}-nome`} className="seletor-de-projetos__nome">
            {ativo?.nome ?? ''}
          </span>
          <svg className="seletor-de-projetos__seta" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        {ativo && (
          <button
            type="button"
            className="seletor-de-projetos__acoes"
            aria-label={acoesDoProjeto(ativo.nome)}
            aria-haspopup="menu"
            aria-expanded={menu !== null && menu.projetoId === ativo.id && !aberta}
            data-foco="acoes-do-projeto"
            onClick={(evento) => {
              const botao = evento.currentTarget;
              if (aberta) setAberta(false);
              setMenu((atual) => (atual === null ? { projetoId: ativo.id, ancora: botao } : null));
            }}
            onKeyDown={(evento) => {
              if (evento.key === 'Escape' && flutuante && menu === null) {
                evento.preventDefault();
                fecharLista(true);
              }
            }}
          >
            <span aria-hidden="true">⋯</span>
          </button>
        )}
      </div>
      {aberta && (
        <div className="seletor-de-projetos__popup">
          {filtravel && (
            <input
              ref={campoDoFiltro}
              type="text"
              className="seletor-de-projetos__filtro"
              aria-label={FILTRAR_PROJETOS}
              aria-controls={idDaLista}
              aria-activedescendant={idAtivo}
              autoComplete="off"
              spellCheck={false}
              value={filtro}
              onChange={(evento) => {
                const novo = evento.currentTarget.value;
                setFiltro(novo);
                setDestacadoId(filtrarOpcoes(opcoes, novo)[0]?.id ?? null);
              }}
              onKeyDown={aoTeclar}
            />
          )}
          <ul id={idDaLista} className="seletor-de-projetos__lista" role="listbox" aria-label={LISTA_DE_PROJETOS}>
            {visiveis.map((opcao, indice) => (
              <li
                key={opcao.id}
                ref={(elemento) => {
                  if (elemento) elementosDasOpcoes.current.set(opcao.id, elemento);
                  else elementosDasOpcoes.current.delete(opcao.id);
                }}
                id={idDaOpcao(opcao.id)}
                role="option"
                tabIndex={-1}
                className="seletor-de-projetos__opcao"
                aria-selected={opcao.ativo}
                aria-label={opcao.rotulo}
                data-projeto-id={opcao.id}
                data-cor={opcao.cor}
                data-estado={opcao.estado}
                data-destacada={indice === destacado || undefined}
                onPointerDown={(evento) => {
                  // O foco fica no combobox (ou no filtro), como na lista do teclado.
                  evento.preventDefault();
                }}
                onPointerMove={() => {
                  if (destacadoId !== opcao.id) setDestacadoId(opcao.id);
                }}
                onClick={() => escolher(opcao)}
                onContextMenu={(evento) => {
                  evento.preventDefault();
                  setDestacadoId(opcao.id);
                  abrirMenuDa(opcao.id, evento.currentTarget);
                }}
                onFocus={() => {
                  // O menu do projeto devolve o foco à opção de onde abriu: ele volta ao campo, com a opção destacada.
                  setDestacadoId(opcao.id);
                  campoComFoco()?.focus();
                }}
              >
                <span className="seletor-de-projetos__cor" data-marca="cor" aria-hidden="true" />
                <span className="seletor-de-projetos__nome">{opcao.nome}</span>
                {opcao.estado === 'verificando' && <span className="seletor-de-projetos__verificando" data-marca="verificando" aria-hidden="true" />}
                {(opcao.estado === 'indisponivel' || opcao.alerta) && (
                  <span className="seletor-de-projetos__alerta" data-marca="alerta" aria-hidden="true">
                    !
                  </span>
                )}
                {opcao.emExecucao && <span className="seletor-de-projetos__execucao" data-marca="em-execucao" aria-hidden="true" />}
              </li>
            ))}
          </ul>
        </div>
      )}
      {menu && projetoDoMenu && (
        <MenuDoProjeto
          projeto={projetoDoMenu}
          ancora={menu.ancora}
          acoes={acoes}
          outrosWorkspaces={outrosWorkspaces}
          aoAbrirConfiguracoes={() => {
            const deOnde = menu.ancora.classList.contains('seletor-de-projetos__acoes') ? menu.ancora : combobox.current;
            fecharLista(false);
            seletorDeProjetos.configuracoes.abrir(projetoDoMenu.id, flutuante ? null : deOnde);
          }}
          aoSairDaBarra={(pedido) => {
            focoAoSair = performance.now();
            fecharLista(true);
            void pedido.then((aceito) => {
              if (!aceito) focoAoSair = null;
            });
          }}
          aoFechar={() => setMenu(null)}
        />
      )}
    </div>
  );
}

/**
 * As configurações do projeto abertas pelo menu do seletor (R-07.3): ficam fora do seletor porque o flutuante sai da tela quando
 * elas abrem. As cores "em uso" são as dos outros projetos do mesmo workspace (R-01.6, alterada por F-17). Ao fechar, o foco volta
 * a quem abriu (o "⋯" ou o seletor), se ainda estiver na tela; senão, ao seletor do explorador.
 */
export function ConfiguracoesPeloSeletor() {
  const aberta = useSyncExternalStore(seletorDeProjetos.configuracoes.assinar, seletorDeProjetos.configuracoes.obter);
  const { projetos } = useEstadoDaLoja().projetos;
  const acoes = useAcoesDoProjeto();
  const projeto = aberta === null ? undefined : projetos.find((p) => p.id === aberta.projetoId);
  // O projeto que saiu com o diálogo aberto leva o diálogo junto.
  useEffect(() => {
    if (aberta !== null && !projeto) seletorDeProjetos.configuracoes.fechar();
  }, [aberta, projeto]);
  if (aberta === null || !projeto) return null;
  return (
    <ConfiguracoesDoProjeto
      projeto={projeto}
      coresEmUso={new Set(projetos.filter((p) => p.id !== projeto.id && p.workspaceId === projeto.workspaceId).map((p) => p.cor))}
      acoes={acoes}
      devolverFocoA={() => (aberta.origem?.isConnected ? aberta.origem : document.querySelector<HTMLElement>('.seletor-de-projetos:not(.seletor-de-projetos--flutuante) [role="combobox"]'))}
      aoFechar={() => seletorDeProjetos.configuracoes.fechar()}
    />
  );
}
