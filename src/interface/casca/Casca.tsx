import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { CONFIGURACOES, FECHAR } from '../../compartilhado/textos';
import { AbrirPeloNome } from '../abrir-pelo-nome/AbrirPeloNome';
import { registrarAtalho, tratarTecla } from '../atalhos/atalhos';
import { estadoDaArvore } from '../arvore/fonte-da-arvore';
import { Avisos } from '../avisos/Avisos';
import { abrirConfiguracoes, configuracoesSemProjeto, FOCO_DAS_CONFIGURACOES } from '../configuracoes/abrir-configuracoes';
import { PainelDeConfiguracoes } from '../configuracoes/PainelDeConfiguracoes';
import { ChipDeContexto, textoDoChip } from '../contexto/ChipDeContexto';
import { DialogoDoToken } from '../contexto/DialogoDoToken';
import { estadoDoContexto } from '../contexto/fonte-do-contexto';
import { esquecerPainel } from '../contexto/painel';
import { estadoDoEditor, salvamentoDoEditor } from '../editor/fonte-do-editor';
import { configuracoesDoMimic } from '../estado/configuracoes';
import { regiaoDoElemento } from '../estado/regiao';
import { tamanhoDaFonte } from '../estado/tamanho-da-fonte';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { abrirProjetoEFocar } from '../foco/abrir-projeto';
import { DialogoDeFechamento } from '../fechamento/DialogoDeFechamento';
import { ligarFechamento } from '../fechamento/fonte-do-fechamento';
import { acompanharModalidade } from '../foco/modalidade';
import { estadoDoGit } from '../git/fonte-do-git';
import { pesquisaGlobal } from '../pesquisa/fonte-da-pesquisa';
import { BarraDeProjetos } from '../projetos/BarraDeProjetos';
import { DialogoDeRecuperacao } from '../recuperacao/DialogoDeRecuperacao';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';
import { AreaPrincipal, useTrocarVisao } from '../visoes/AreaPrincipal';
import { SeletorDeVisao } from '../visoes/SeletorDeVisao';
import { BarraDeStatus } from './BarraDeStatus';
import { BarraDeTitulo } from './BarraDeTitulo';
import { TelaInicial } from './TelaInicial';
import { FaixaDoModoRestrito } from '../linguagem/Confianca';
import { AtalhoDoKaiser } from '../kaiser/ConversaDoKaiser';
import { seletorDeProjetos } from '../workspaces/abrir-seletor';
import { ConfiguracoesPeloSeletor, SeletorDeProjetos } from '../workspaces/SeletorDeProjetos';
import { ConfiguracoesDoWorkspace } from '../workspaces/ConfiguracoesDoWorkspace';
import { DialogoAdicionarA } from '../workspaces/DialogoAdicionarA';
import { DialogoNovoWorkspace } from '../workspaces/DialogoNovoWorkspace';
import { WorkspaceVazio } from '../workspaces/WorkspaceVazio';
import './casca.css';

interface Propriedades {
  /** A caixa de texto de medição do artefato de teste, no pé da janela. */
  caixaDeTeste?: ReactNode;
}

/**
 * A casca do mockup (R-06.5): barra de título (38 px), barra de projetos (54 px), árvore, área principal e barra de status
 * (26 px). Sem projeto ativo, a tela inicial ocupa o lugar da árvore, da área principal e da barra de status. Escuta o
 * teclado da janela para os atalhos (atalhos.ts), põe a cor e o tema do workspace ativo no <html> (`data-cor`, que define
 * `--pc`, e `data-tema`; sem workspace, o neutro de tokens.css). O título da janela é da BarraDeTitulo, junto do arquivo ou terminal ativo.
 */
export function Casca({ caixaDeTeste }: Propriedades) {
  const loja = useLoja();
  const estado = useEstadoDaLoja();
  const ativo = estado.projetos.projetos.find((p) => p.id === estado.projetos.ativoId) ?? null;
  const workspaceAtivo = estado.projetos.workspaces.find((w) => w.id === estado.projetos.workspaceAtivoId) ?? null;
  // O workspace das configurações abertas; o que foi fechado com elas abertas as leva junto.
  const configuracoesDoWorkspace = estado.configuracoesDoWorkspace === null ? null : (estado.projetos.workspaces.find((w) => w.id === estado.configuracoesDoWorkspace!.workspaceId) ?? null);

  // R-17.16: a cor do workspace ativo (também vazio, R-17.6) no <html>, que define `--pc`; sem workspace, o neutro. A cor do
  // projeto é só marca (seletor, aba de terminal, dica).
  const cor = workspaceAtivo?.cor ?? null;
  useEffect(() => {
    const raiz = document.documentElement;
    if (cor) raiz.dataset['cor'] = cor;
    else delete raiz.dataset['cor'];
  }, [cor]);

  // D-292 e R-17.16: o tema do workspace ativo no <html> (temas.css); sem workspace ou no padrão, os tokens de tokens.css.
  const tema = workspaceAtivo?.tema ?? 'padrao';
  useEffect(() => {
    const raiz = document.documentElement;
    if (tema !== 'padrao') raiz.dataset['tema'] = tema;
    else delete raiz.dataset['tema'];
  }, [tema]);

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (tratarTecla(evento, regiaoDoElemento(document.activeElement))) evento.preventDefault();
    };
    window.addEventListener('keydown', aoTeclar);
    const pararModalidade = acompanharModalidade(window);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      pararModalidade();
    };
  }, []);

  useEffect(() => registrarAtalho({ codigo: 'KeyO', ctrl: true, contexto: 'global', acao: () => void abrirProjetoEFocar(loja) }), [loja]);

  // F-17 (R-17.4): Ctrl+Shift+O abre o seletor de projetos de qualquer lugar (também com o foco no terminal, teclas-do-mimic.ts):
  // o do explorador quando a árvore está na tela; senão, o flutuante sob a barra de título. Sem projeto ativo não há o que escolher.
  useEffect(
    () =>
      registrarAtalho({
        codigo: 'KeyO',
        ctrl: true,
        shift: true,
        contexto: 'global',
        acao: () => {
          if (loja.obter().projetos.ativoId !== null) seletorDeProjetos.abrir();
        },
      }),
    [loja],
  );
  const flutuanteAberto = useSyncExternalStore(seletorDeProjetos.flutuante.assinar, () => seletorDeProjetos.flutuante.obter().aberto);
  useEffect(() => {
    if (ativo === null && flutuanteAberto) seletorDeProjetos.flutuante.fechar();
  }, [ativo, flutuanteAberto]);

  // R-12.1 e D-286: Ctrl+P abre a pesquisa global (a do Spotlight, D-276) para o projeto ativo e disponível: uma pesquisa só,
  // com pastas, arquivos e texto. Com o foco no terminal a tecla é do programa (R-05.14): o xterm já a consome antes do
  // registro de atalhos, e a conferência aqui vale para o resto do lado dele.
  useEffect(
    () =>
      registrarAtalho({
        codigo: 'KeyP',
        ctrl: true,
        contexto: 'global',
        acao: () => {
          const { projetos, ativoId } = loja.obter().projetos;
          const projeto = projetos.find((p) => p.id === ativoId);
          if (!projeto || projeto.estado !== 'disponivel' || regiaoDoElemento(document.activeElement) === 'terminal') return;
          pesquisaGlobal().abrir({ id: projeto.id, pastaId: projeto.pastaId });
        },
      }),
    [loja],
  );

  // R-03.4: o tamanho da fonte gravado vale desde a carga, para o editor e para todo terminal que abrir.
  useEffect(() => tamanhoDaFonte().iniciar(), []);

  // R-08.5: as configurações do Mimic valem desde a carga (salvamento automático e ícones por tipo), e Ctrl+vírgula as abre.
  // O salvamento automático nasce aqui, e não com a área do editor, para existir também sem projeto na tela.
  useEffect(() => {
    salvamentoDoEditor();
    configuracoesDoMimic().iniciar();
    return registrarAtalho({ codigo: 'Comma', ctrl: true, contexto: 'global', acao: () => abrirConfiguracoes(loja) });
  }, [loja]);

  // F-13 e F-14: as cópias de recuperação das abas sujas (a cada 5 segundos) e os dois avisos do principal, o de que a
  // pessoa pediu para fechar a janela e o de que a sessão do Windows está terminando. Aqui, e não na área do editor, para
  // valer também sem projeto na tela.
  useEffect(() => ligarFechamento(loja), [loja]);

  // R-08.1: trocar de projeto grava na hora todas as abas sujas do projeto que sai.
  const ativoId = ativo?.id ?? null;
  const projetoAnterior = useRef(ativoId);
  useEffect(() => {
    const anterior = projetoAnterior.current;
    projetoAnterior.current = ativoId;
    if (anterior !== null && anterior !== ativoId) void salvamentoDoEditor().gravarDoProjeto(anterior);
    // Com projeto ativo, as configurações são a aba especial dele: o painel sem projeto sai.
    if (ativoId !== null) configuracoesSemProjeto.definir(false);
  }, [ativoId]);
  const configurandoSemProjeto = useSyncExternalStore(configuracoesSemProjeto.assinar, configuracoesSemProjeto.obter);
  // Aberto sem projeto, o painel recebe o foco no primeiro controle (R-06.9: o foco vai para o que abriu).
  const painelSemProjeto = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!configurandoSemProjeto || ativoId !== null) return;
    // O pedido de quem abriu (a linha Atualização, pelo aviso de versão nova); sem ele, o primeiro controle.
    const pedido = configuracoesSemProjeto.focoPedido();
    const painel = painelSemProjeto.current;
    (painel?.querySelector<HTMLElement>(`[data-foco="${pedido}"]`) ?? painel?.querySelector<HTMLElement>(`[data-foco="${FOCO_DAS_CONFIGURACOES}"]`))?.focus();
  }, [configurandoSemProjeto, ativoId]);

  // R-06.9: cada projeto lembra a região e o elemento em que o foco estava (a tarefa 12 devolve o foco ao trocar).
  useEffect(() => {
    const aoFocar = (evento: FocusEvent) => {
      const projetoId = loja.obter().projetos.ativoId;
      const alvo = evento.target instanceof HTMLElement ? evento.target : null;
      const regiao = regiaoDoElemento(alvo);
      if (projetoId && alvo && regiao) loja.guardarFoco(projetoId, { regiao, elemento: alvo.dataset['foco'] ?? null });
    };
    document.addEventListener('focusin', aoFocar);
    return () => document.removeEventListener('focusin', aoFocar);
  }, [loja]);

  // D-149: a memória da árvore de um projeto some quando ele sai da barra (fechado ou removido da lista). Aqui, e não na
  // área principal, porque ela sai da tela quando o último projeto fecha; reaberto, o projeto volta com o mesmo id. O mesmo
  // vale para o estado git (F-10), que além disso é pedido para todo projeto que entra na barra: ao trocar de projeto, a
  // barra de status já tem o do novo ativo (CA-10.3).
  const naBarra = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const agora = new Set(estado.projetos.projetos.map((p) => p.id));
    for (const id of naBarra.current) {
      if (agora.has(id)) continue;
      estadoDaArvore().esquecer(id);
      estadoDoGit().esquecer(id);
      estadoDoContexto().esquecer(id);
      esquecerPainel(id);
      estadoDosTerminais().esquecer(id);
      // As abas do editor do projeto que saiu somem; o principal já soltou os arquivos dele (planos/06-editor-contrato.md).
      estadoDoEditor().esquecer(id);
    }
    for (const id of agora) {
      estadoDoGit().pedir(id);
      // O contexto (task e PR) de todo projeto aberto: ao trocar de projeto, o chip já mostra o que se tinha (R-16.5).
      estadoDoContexto().pedir(id);
      // As abas de terminal de todo projeto aberto (F-05): os terminais seguem montados em segundo plano e o ícone do
      // projeto mostra "em execução" (R-01.9); a página pode ter carregado depois de eles existirem.
      estadoDosTerminais().pedir(id);
    }
    naBarra.current = agora;
  }, [estado.projetos]);

  const trocarVisao = useTrocarVisao(ativo);

  // F-18 (D-316): o principal sabe qual terminal está na tela ("Agente aguardando" só vale fora dela): o da aba ativa do
  // projeto ativo e disponível, com a visão Terminal ou Dividir; senão, nenhum. Um terminal que acabou de fechar dá
  // NAO_ENCONTRADO, que não muda nada aqui (o principal já o trata como nenhum).
  const terminais = estadoDosTerminais();
  const comTerminalNaTela = ativo !== null && ativo.estado === 'disponivel' && ativo.interface.visao !== 'editor';
  const terminalNaTela = useSyncExternalStore(terminais.assinar, () => (comTerminalNaTela ? terminais.doProjeto(ativo.id).ativaId : null));
  useEffect(() => {
    void window.mimic.notificacoes.terminalVisivel({ terminalId: terminalNaTela }).catch(() => undefined);
  }, [terminalNaTela]);

  // O texto do chip do projeto ativo, para a barra de título medir de novo quando ele muda (R-06.12).
  const contextos = estadoDoContexto();
  const contextoDoAtivo = useSyncExternalStore(contextos.assinar, () => (ativoId === null ? null : contextos.retrato(ativoId)));
  const chaveDoChip = contextoDoAtivo?.comGit ? textoDoChip(contextoDoAtivo, 'inteiro') : '';

  return (
    <div className="casca">
      <BarraDeTitulo
        ativo={ativo}
        workspace={workspaceAtivo}
        aoEscolherProjeto={() => seletorDeProjetos.abrir()}
        administrador={estado.administrador}
        chip={ativo ? (corte) => <ChipDeContexto projeto={ativo} corte={corte} /> : undefined}
        chaveDoChip={chaveDoChip}
      />
      {ativo && <FaixaDoModoRestrito projeto={ativo} />}
      <div className="casca__corpo">
        <BarraDeProjetos />
        {/* Árvore e área principal com as visões (tarefa 12): visoes/AreaPrincipal.tsx. */}
        {ativo ? (
          <AreaPrincipal ativo={ativo} />
        ) : configurandoSemProjeto ? (
          // Sem projeto não há área do editor: as configurações do Mimic ocupam o lugar da tela inicial, com "Fechar".
          <main ref={painelSemProjeto} className="casca__configuracoes" aria-label={CONFIGURACOES}>
            <header className="casca__configuracoes-topo">
              <h1 className="casca__configuracoes-titulo">{CONFIGURACOES}</h1>
              <button type="button" className="botao" data-acao="fechar-configuracoes" onClick={() => configuracoesSemProjeto.definir(false)}>
                {FECHAR}
              </button>
            </header>
            <PainelDeConfiguracoes />
          </main>
        ) : workspaceAtivo ? (
          // R-17.6: o workspace ativo sem projetos abertos; sem workspace nenhum, a tela inicial de F-01.
          <WorkspaceVazio workspace={workspaceAtivo} />
        ) : (
          estado.carregado && <TelaInicial />
        )}
      </div>
      {ativo && (
        <BarraDeStatus
          ativo={ativo}
          // D-254: o seletor de visão (Editor, Terminal, Dividir) fica no fim da barra de status.
          seletor={ativo.estado === 'disponivel' ? <SeletorDeVisao projetoId={ativo.id} visao={ativo.interface.visao} aoEscolher={trocarVisao} compacto={false} ladoDaDica="acima-fim" /> : undefined}
        />
      )}
      {caixaDeTeste}
      {/* F-17 (R-17.4): o seletor de projetos flutuante (Ctrl+Shift+O sem a árvore na tela) e as configurações abertas por ele. */}
      {flutuanteAberto && ativo && <SeletorDeProjetos flutuante />}
      <ConfiguracoesPeloSeletor />
      <Avisos />
      {/* O campo de "abrir arquivo pelo nome" (F-12), sobre a janela. */}
      <AbrirPeloNome projeto={ativo} />
      {/* O diálogo único de fechamento (R-14.2) e a oferta de recuperação (R-13.2); os dois são modais. */}
      <DialogoDeFechamento />
      <DialogoDeRecuperacao />
      {/* O diálogo do token do ClickUp (R-16.6): só abre por gesto da pessoa, no painel ou nas configurações. */}
      <DialogoDoToken />
      {/* F-17 (R-17.9): "Abrir pasta…" numa pasta com repositórios, ou "+" → "Novo workspace…". */}
      {estado.novoWorkspace && (
        <DialogoNovoWorkspace key={estado.novoWorkspace.vez} escolhaId={estado.novoWorkspace.escolhaId} pasta={estado.novoWorkspace.pasta} aoFechar={() => loja.fecharNovoWorkspace()} />
      )}
      {/* F-17 (R-17.7): a pasta que vira projeto pergunta "Adicionar a" (com o workspace ativo pré-selecionado). */}
      {estado.adicionarA && <DialogoAdicionarA key={estado.adicionarA.vez} escolhaId={estado.adicionarA.escolhaId} aoFechar={() => loja.fecharAdicionarA()} />}
      {/* F-17 (R-17.10): as configurações do workspace, abertas pelo menu do botão dele na coluna. */}
      {configuracoesDoWorkspace && (
        <ConfiguracoesDoWorkspace
          key={estado.configuracoesDoWorkspace!.vez}
          workspace={configuracoesDoWorkspace}
          devolverFocoA={() => document.querySelector<HTMLElement>(`nav[aria-label] button[data-workspace-id="${CSS.escape(configuracoesDoWorkspace.id)}"]`)}
          aoFechar={() => loja.fecharConfiguracoesDoWorkspace()}
        />
      )}
      {/* D-259: "Perguntar ao Kaiser", aberto pela árvore, por Ctrl+I e pelo botão do Kaiser na barra de título. */}
      <AtalhoDoKaiser projetoId={ativo?.estado === 'disponivel' ? ativo.id : null} />
    </div>
  );
}
