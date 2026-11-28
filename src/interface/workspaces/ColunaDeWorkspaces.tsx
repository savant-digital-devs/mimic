import { forwardRef, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import iconeDoMimic from '../../../recursos/icone/mimic.svg';
import { ABRIR_PASTA, ADICIONAR_WORKSPACE_OU_PASTA, CONFIGURACOES_DO_WORKSPACE, FECHAR_WORKSPACE, NOVO_WORKSPACE_NO_MENU, REGIAO_WORKSPACES } from '../../compartilhado/textos';
import { registrarAtalho } from '../atalhos/atalhos';
import { ATALHO_ABRIR_PROJETO } from '../casca/BotaoAbrirProjeto';
import { Menu } from '../comum/Menu';
import { Tooltip } from '../comum/Tooltip';
import { useDepoisDe } from '../comum/usar-depois-de';
import { BotaoConfiguracoes } from '../configuracoes/BotaoConfiguracoes';
import { abaEmAlerta } from '../editor/estado-do-editor';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import { coordenadorDoFechamento } from '../fechamento/fonte-do-fechamento';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { abrirProjetoEFocar } from '../foco/abrir-projeto';
import { BarraDeModulos, useModulosVisiveis } from '../modulos/BarraDeModulos';
import { registrarAtalhosDosProjetos } from '../projetos/atalhos-dos-projetos';
import { indiceDaTecla, indiceTabulavel } from '../projetos/barra';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';
import { BotaoDeWorkspace } from './BotaoDeWorkspace';
import { descreverWorkspaces, focoDepoisDeSair, modulosQueCabem } from './coluna';
import './coluna.css';

const px = (valor: string): number => Number.parseFloat(valor) || 0;

/**
 * A coluna da esquerda (F-17, R-17.1), de cima para baixo: o ícone do Mimic (decorativo, fora da tabulação); os botões de
 * workspace; uma divisória; os módulos (`toolbar` "Módulos", D-266); no pé, "+" e "Configurações". Tudo dentro do `nav`
 * "Workspaces", que é a região da barra para o F6 (`data-regiao="barra-de-projetos"`).
 *
 * Clique, Enter e Espaço ativam o workspace (o principal ativa nele o último projeto ativo, R-17.5); Ctrl+1 a Ctrl+9 ativam pela
 * posição. Teclado: um só botão na tabulação; setas e Home/End andam entre eles. Em janela baixa (R-17.2) o ícone e o pé nunca
 * saem, a lista rola e mostra no mínimo 2 botões, e os módulos que não cabem recolhem em "Mais módulos". Workspace focado que sai
 * (fechado) passa o foco ao seguinte, ou ao "+" (R-17.15, CA-17.29).
 */
export function ColunaDeWorkspaces() {
  const loja = useLoja();
  const { projetos, ativoId, workspaces, workspaceAtivoId } = useEstadoDaLoja().projetos;
  // R-17.17: execução (D-047) e aba em alerta (R-03.7) são estado da interface; os projetos que não são o ativo entram na contagem.
  const terminais = useSyncExternalStore(estadoDosTerminais().assinar, estadoDosTerminais().obter);
  const editor = useSyncExternalStore(estadoDoEditor().assinar, estadoDoEditor().obter);
  const descritos = descreverWorkspaces(
    workspaces,
    workspaceAtivoId,
    projetos,
    ativoId,
    (id) => terminais.porProjeto.get(id)?.abas.some((aba) => aba.emExecucao) ?? false,
    (id) => editor.porProjeto.get(id)?.abas.some(abaEmAlerta) ?? false,
  );

  const navegacao = useRef<HTMLElement>(null);
  const topo = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const divisoria = useRef<HTMLHRElement>(null);
  const modulos = useRef<HTMLDivElement>(null);
  const pe = useRef<HTMLDivElement>(null);
  const botaoAdicionar = useRef<HTMLButtonElement>(null);
  const botoes = useRef(new Map<string, HTMLButtonElement>());
  const [focadoId, setFocadoId] = useState<string | null>(null);
  /** O menu do workspace (R-17.10): "Configurações do workspace" e "Fechar workspace". */
  const [menu, setMenu] = useState<{ workspaceId: string; ancora: HTMLButtonElement } | null>(null);

  const quantos = workspaces.length;
  useEffect(
    () =>
      registrarAtalhosDosProjetos(registrarAtalho, quantos, (posicao) => {
        // A coluna da hora da tecla, não a do registro.
        const alvo = loja.obter().projetos.workspaces[posicao];
        if (alvo) void loja.ativarWorkspace(alvo.id);
      }),
    [loja, quantos],
  );

  useEffect(() => {
    if (workspaceAtivoId) botoes.current.get(workspaceAtivoId)?.scrollIntoView({ block: 'nearest' });
  }, [workspaceAtivoId]);

  // R-17.2: quantos módulos cabem sem a lista de workspaces ficar abaixo da altura mínima (2 botões). Recalcula quando a coluna
  // muda de tamanho e quando muda a quantidade de módulos; o ativo volta à vista na lista que encolheu.
  const totalDeModulos = useModulosVisiveis().length;
  const [limiteDeModulos, setLimiteDeModulos] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const coluna = navegacao.current;
    if (!coluna) return;
    const medir = () => {
      const estiloDosModulos = modulos.current ? getComputedStyle(modulos.current) : null;
      const primeiro = modulos.current?.querySelector<HTMLElement>('.botao-de-modulo');
      const porModulo = (primeiro?.offsetHeight ?? 0) + px(estiloDosModulos?.rowGap ?? '0');
      const fixo =
        (topo.current?.offsetHeight ?? 0) +
        (divisoria.current?.offsetHeight ?? 0) +
        (pe.current?.offsetHeight ?? 0) +
        px(lista.current ? getComputedStyle(lista.current).minHeight : '0') +
        px(estiloDosModulos?.paddingTop ?? '0') +
        px(estiloDosModulos?.paddingBottom ?? '0');
      // O último vão entre módulos não existe: soma-se de volta um vão ao espaço.
      const espaco = coluna.clientHeight - fixo + px(estiloDosModulos?.rowGap ?? '0');
      setLimiteDeModulos(porModulo > 0 ? modulosQueCabem(espaco, totalDeModulos, porModulo) : undefined);
      const ativo = loja.obter().projetos.workspaceAtivoId;
      if (ativo) botoes.current.get(ativo)?.scrollIntoView({ block: 'nearest' });
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(coluna);
    return () => observador.disconnect();
  }, [loja, totalDeModulos]);

  // R-17.15, CA-17.29: o workspace focado que saiu da coluna leva o foco ao seguinte (ou ao "+"), se o foco ficou sem dono.
  const ids = descritos.map((w) => w.id);
  const chaveDosIds = ids.join(' ');
  const idsAnteriores = useRef<readonly string[]>(ids);
  useLayoutEffect(() => {
    const antes = idsAnteriores.current;
    idsAnteriores.current = ids;
    const destino = focoDepoisDeSair(antes, ids, focadoId);
    if (destino === undefined) return;
    const foco = document.activeElement;
    if (foco && foco !== document.body && foco.isConnected) return;
    setFocadoId(destino);
    (destino === null ? botaoAdicionar.current : botoes.current.get(destino))?.focus();
    // `ids` e `focadoId` são os do render; o efeito só roda quando a lista muda.
  }, [chaveDosIds]);

  /**
   * R-17.15: "Fechar workspace" passa pela confirmação única (o coordenador de F-14 junta as pendências de todos os projetos).
   * Fechado, o foco vai ao botão do workspace seguinte, ou ao "+" (CA-17.29): o diálogo devolveria o foco ao botão que saiu.
   */
  const fecharWorkspace = async (workspaceId: string) => {
    const alvo = loja.obter().projetos.workspaces.find((w) => w.id === workspaceId);
    if (!alvo) return;
    const antes = loja.obter().projetos.workspaces.map((w) => w.id);
    const fechou = await coordenadorDoFechamento(loja).pedir({ tipo: 'workspace', workspaceId, nome: alvo.nome, projetoIds: [...alvo.projetoIds] });
    if (!fechou) return;
    requestAnimationFrame(() => {
      const depois = loja.obter().projetos.workspaces.map((w) => w.id);
      const destino = focoDepoisDeSair(antes, depois, workspaceId);
      if (destino === undefined) return;
      setFocadoId(destino);
      (destino === null ? botaoAdicionar.current : botoes.current.get(destino))?.focus();
    });
  };

  const tabulavel = indiceTabulavel(ids, workspaceAtivoId, focadoId);
  const aoTeclar = (evento: KeyboardEvent<HTMLUListElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey) return;
    const atual = evento.target instanceof HTMLElement ? ids.indexOf(evento.target.dataset['workspaceId'] ?? '') : -1;
    if (atual < 0) return;
    const proximo = indiceDaTecla(evento.key, atual, ids.length);
    if (proximo === null) return;
    evento.preventDefault();
    botoes.current.get(ids[proximo]!)?.focus();
  };

  return (
    <nav ref={navegacao} className="coluna-de-workspaces" aria-label={REGIAO_WORKSPACES} data-regiao="barra-de-projetos">
      <div ref={topo} className="coluna-de-workspaces__topo">
        <img className="coluna-de-workspaces__icone" src={iconeDoMimic} alt="" aria-hidden="true" draggable={false} width={24} height={24} />
      </div>
      {/* A lista não leva papel além de lista: os itens são botões; as setas andam entre eles (um só na tabulação). */}
      <ul ref={lista} className="coluna-de-workspaces__lista" onKeyDown={aoTeclar}>
        {descritos.map((workspace, posicao) => (
          <li key={workspace.id} className="coluna-de-workspaces__item">
            <BotaoDeWorkspace
              ref={(botao) => {
                if (botao) botoes.current.set(workspace.id, botao);
                else botoes.current.delete(workspace.id);
              }}
              workspace={workspace}
              tabulavel={posicao === tabulavel}
              aoAtivar={() => void loja.ativarWorkspace(workspace.id)}
              aoFocar={() => {
                setFocadoId(workspace.id);
                botoes.current.get(workspace.id)?.scrollIntoView({ block: 'nearest' });
              }}
              aoPedirMenu={(ancora) => setMenu({ workspaceId: workspace.id, ancora })}
            />
          </li>
        ))}
      </ul>
      {/* Separador estático (`<hr>`, papel implícito): o `role="separator"` explícito sem foco se passaria por divisória arrastável. */}
      <hr ref={divisoria} className="coluna-de-workspaces__divisoria" />
      <BarraDeModulos ref={modulos} limite={limiteDeModulos} />
      <div ref={pe} className="coluna-de-workspaces__pe">
        <BotaoAdicionar ref={botaoAdicionar} />
        <BotaoConfiguracoes />
      </div>
      {menu && (
        <Menu
          rotulo={workspaces.find((w) => w.id === menu.workspaceId)?.nome ?? REGIAO_WORKSPACES}
          itens={[
            { id: 'configuracoes', rotulo: CONFIGURACOES_DO_WORKSPACE },
            { id: 'fechar', rotulo: FECHAR_WORKSPACE },
          ]}
          ancora={menu.ancora}
          aoEscolher={(id) => {
            const { workspaceId } = menu;
            setMenu(null);
            if (id === 'configuracoes') loja.abrirConfiguracoesDoWorkspace(workspaceId);
            if (id === 'fechar') void fecharWorkspace(workspaceId);
          }}
          aoFechar={() => setMenu(null)}
        />
      )}
    </nav>
  );
}

/**
 * O "+" do pé (R-17.1): abre o menu com "Novo workspace…" (o diálogo sem pasta, R-17.9) e "Abrir pasta…" (Ctrl+O). Bloqueado enquanto o seletor de pasta está aberto, com o indicador só depois de 200 ms (R-06.10), como o
 * "Abrir projeto" de antes.
 */
const BotaoAdicionar = forwardRef<HTMLButtonElement>(function BotaoAdicionar(_propriedades, ref) {
  const loja = useLoja();
  const { abrindo } = useEstadoDaLoja();
  const indicador = useDepoisDe(abrindo, 200);
  const [ancora, setAncora] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <Tooltip texto={ADICIONAR_WORKSPACE_OU_PASTA} detalhes={[NOVO_WORKSPACE_NO_MENU, ABRIR_PASTA]} atalho={ATALHO_ABRIR_PROJETO} lado="direita" ativa={ancora === null}>
        <button
          ref={ref}
          type="button"
          className="botao botao--icone"
          aria-label={ADICIONAR_WORKSPACE_OU_PASTA}
          aria-haspopup="menu"
          aria-expanded={ancora !== null}
          aria-disabled={abrindo || undefined}
          aria-busy={indicador || undefined}
          data-acao="adicionar"
          onClick={(evento) => {
            if (abrindo) return;
            const botao = evento.currentTarget;
            setAncora((atual) => (atual === null ? botao : null));
          }}
        >
          {indicador ? <span className="indicador" aria-hidden="true" /> : <span aria-hidden="true">+</span>}
        </button>
      </Tooltip>
      {ancora && (
        <Menu
          rotulo={ADICIONAR_WORKSPACE_OU_PASTA}
          itens={[
            { id: 'novo-workspace', rotulo: NOVO_WORKSPACE_NO_MENU },
            { id: 'abrir-pasta', rotulo: ABRIR_PASTA, atalho: ATALHO_ABRIR_PROJETO },
          ]}
          ancora={ancora}
          aoEscolher={(id) => {
            setAncora(null);
            if (id === 'novo-workspace') loja.abrirNovoWorkspace();
            if (id === 'abrir-pasta') void abrirProjetoEFocar(loja);
          }}
          aoFechar={() => setAncora(null)}
        />
      )}
    </>
  );
});
