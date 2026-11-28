import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { falhaAoCriarTerminal, REGIAO_AREA_PRINCIPAL, REGIAO_ARVORE, VISAO_EDITOR, VISAO_TERMINAL } from '../../compartilhado/textos';
import { registrarAtalho } from '../atalhos/atalhos';
import { ArvoreDeArquivos } from '../arvore/ArvoreDeArquivos';
import { moduloAtivo, MODULOS_EM_TELA_CHEIA } from '../modulos/modulos';
import { PainelDoModulo } from '../modulos/PainelDoModulo';
import { ConversaDoKaiser } from '../kaiser/ConversaDoKaiser';
import { painelDoKaiser } from '../kaiser/conversas';
import { TelaDoModulo } from '../modulos/TelaDoModulo';
import { TelaDeIntegracoes } from '../modulos/TelaDeIntegracoes';
import { MenuDaArvore } from '../arvore/MenuDaArvore';
import { DivisoriaDoPainel } from '../contexto/DivisoriaDoPainel';
import { alternarPainel } from '../contexto/painel';
import { PainelDeContexto } from '../contexto/PainelDeContexto';
import { abrirArquivo } from '../editor/abrir-arquivo';
import { AreaDoEditor } from '../editor/AreaDoEditor';
import type { ProjetoNaBarra } from '../estado/contrato';
import { regiaoDoElemento, type Regiao } from '../estado/regiao';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { focarRegiao, regioesFocaveis } from '../foco/focar';
import { cumprirFocoPendente, haFocoPendente, pedirFoco } from '../foco/foco-pendente';
import { consumirFocoQueSaiu } from '../foco/foco-que-saiu';
import { focoAoTrocarDeProjeto, focoQuandoSomeOElemento, pedidoAoAbrir, reservaDaBarra } from '../foco/precedencia';
import { aoAlternarDividir, aoAlternarEditorETerminal, ladoAoEntrarEm, ladoDaRegiao, proximaRegiao } from '../foco/regioes';
import { pesquisaGlobal } from '../pesquisa/fonte-da-pesquisa';
import { PainelDePesquisa } from '../pesquisa/PainelDePesquisa';
import { useAcoesDoProjeto } from '../projetos/acoes-do-projeto';
import { ProjetoIndisponivel } from '../projetos/ProjetoIndisponivel';
import { AreaDeTerminais } from '../terminal/AreaDeTerminais';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';
import { ganchoTeste } from '../terminal/gancho-teste';
import { motivoDoCodigo } from '../terminal/servicos-da-sessao';
import { Divisoria } from './Divisoria';
import { DivisoriaDaArvore } from './DivisoriaDaArvore';
import { distribuir, distribuirComPainel, larguraDoEditor, maximoDaArvore, maximoDoPainel, type Lado } from './layout';
import { prontoParaMarcar } from './pronto';
import type { AoEscolherVisao } from './SeletorDeVisao';
import './visoes.css';

/** Largura da página em px CSS (a escala já entra nela), acompanhando a janela. */
function useLarguraDaPagina(): number {
  const [largura, setLargura] = useState(() => document.documentElement.clientWidth);
  useEffect(() => {
    const observador = new ResizeObserver(() => setLargura(document.documentElement.clientWidth));
    observador.observe(document.documentElement);
    return () => observador.disconnect();
  }, []);
  return largura;
}

/** O lado da área principal em que o foco está agora, ou `null`. */
const ladoComFocoAgora = (): Lado | null => ladoDaRegiao(regiaoDoElemento(document.activeElement));

/**
 * Troca de visão do projeto, com o foco (R-06.13): aplica na loja na hora (gravada em segundo plano, D-108) e, com
 * `levarFoco`, leva o foco ao lado que apareceu, no elemento em que estava. Usada pelo seletor e pelos atalhos.
 */
export function useTrocarVisao(projeto: ProjetoNaBarra | null): AoEscolherVisao {
  const loja = useLoja();
  return useCallback<AoEscolherVisao>(
    (visao, levarFoco) => {
      if (!projeto) return;
      const atual = loja.obter().projetos.projetos.find((p) => p.id === projeto.id);
      if (!atual) return;
      const memoria = loja.obter().memoriaDeFoco.get(projeto.id);
      const lado = ladoAoEntrarEm(visao, atual.interface.visao, ladoComFocoAgora(), memoria?.lado ?? null);
      if (visao !== atual.interface.visao) void loja.mudarInterface(projeto.id, { visao });
      if (levarFoco) pedirFoco({ regiao: lado, elemento: memoria?.porRegiao[lado] ?? null });
    },
    [loja, projeto],
  );
}

interface Propriedades {
  ativo: ProjetoNaBarra;
}

/**
 * A área entre a barra de projetos e a barra de status (R-06.5): a árvore de arquivos, com a largura ajustável pela divisória
 * dela (R-02.13), e a área principal, com Editor ou Terminal
 * ocupando a área toda, ou Dividir com o editor à esquerda, a divisória e o terminal à direita (D-074). A visão escondida
 * fica `hidden` e `inert` (nunca tem foco, R-06.13) e continua montada (o terminal escondido mantém o tamanho e só é
 * redimensionado depois de visível). Aplica as regras de largura de `layout.ts` e registra os atalhos de região e de visão.
 * Com o ativo indisponível, a área mostra `ProjetoIndisponivel` no lugar das visões, sem árvore (R-01.11, tarefa 14). O foco
 * ao trocar de projeto e quando o elemento com ele sai da tela segue a D-135.
 */
export function AreaPrincipal({ ativo }: Propriedades) {
  const loja = useLoja();
  const estado = useEstadoDaLoja();
  const largura = useLarguraDaPagina();
  const [arrasto, setArrasto] = useState<number | null>(null);
  /** A largura da árvore durante o arrasto da divisória dela (R-02.13); gravada ao soltar. */
  const [arrastoDaArvore, setArrastoDaArvore] = useState<number | null>(null);
  const arvoreRef = useRef<HTMLElement>(null);
  const principalRef = useRef<HTMLElement>(null);
  const acoes = useAcoesDoProjeto();

  /** A largura do painel de contexto durante o arrasto da divisória dele (R-16.2); gravada ao soltar. */
  const [arrastoDoPainel, setArrastoDoPainel] = useState<number | null>(null);

  const { visao, arvore, divisoria, larguraDaArvore: larguraGravada, painelAberto, larguraDoPainel: larguraGravadaDoPainel } = ativo.interface;
  const memoria = estado.memoriaDeFoco.get(ativo.id);
  const ladoLembrado: Lado = memoria?.lado ?? 'editor';
  const arvorePedida = arvore[visao] && ativo.estado !== 'indisponivel';
  // O painel só existe com o projeto disponível (R-06.12: sem projeto e em projeto indisponível, seletor e chip não aparecem).
  const painelPedido = painelAberto && ativo.estado === 'disponivel';
  const { larguraDaArvore, larguraDaArea, ladosVisiveis, larguraDoPainel, painelSobreposto } = distribuirComPainel(largura, 1, {
    visao,
    arvoreVisivel: arvorePedida,
    ladoComFoco: ladoLembrado,
    larguraDaArvore: arrastoDaArvore ?? larguraGravada,
    painelAberto: painelPedido,
    larguraDoPainel: arrastoDoPainel ?? larguraGravadaDoPainel,
  });
  // Indisponível (R-01.11, tarefa 14): a área do indisponível ocupa a área principal, na região do editor; as visões ficam
  // montadas (os terminais seguem), escondidas e `inert`, e não há divisória.
  const indisponivel = ativo.estado === 'indisponivel';
  const ladosNaTela: Lado[] = indisponivel ? ['editor'] : ladosVisiveis;
  const editorVisivel = !indisponivel && ladosVisiveis.includes('editor');
  const terminalVisivel = !indisponivel && ladosVisiveis.includes('terminal');
  const comDivisoria = editorVisivel && terminalVisivel;
  const fracao = arrasto ?? divisoria;

  // Medidas pelo CSSOM (a política de conteúdo não aceita estilo em linha): árvore encolhida e largura do editor em Dividir.
  // Sem dependências: a árvore escondida e mostrada de novo é outro elemento, que precisa da medida também.
  useLayoutEffect(() => {
    if (larguraDaArvore !== null) arvoreRef.current?.style.setProperty('--largura-arvore-atual', `${larguraDaArvore}px`);
  });
  useLayoutEffect(() => {
    principalRef.current?.style.setProperty('--largura-do-editor', `${larguraDoEditor(fracao, larguraDaArea)}px`);
  }, [fracao, larguraDaArea]);
  // A largura do painel fica no corpo da casca: o painel e a divisória dele (irmãos da área principal) leem a mesma medida.
  useLayoutEffect(() => {
    if (larguraDoPainel !== null) principalRef.current?.parentElement?.style.setProperty('--largura-painel-atual', `${larguraDoPainel}px`);
  }, [larguraDoPainel]);

  // O pedido de foco feito antes deste desenho (troca de visão, árvore mostrada) é cumprido depois dele.
  useEffect(() => cumprirFocoPendente());

  // R-06.9: trocar de projeto volta à região e ao elemento em que ele estava (se o destino está escondido, à visão na tela),
  // salvo quando a barra acabou de pôr o foco no ícone do novo ativo, depois de "Fechar projeto" ou "Remover da lista" pelo
  // menu (D-135, item 1). A marca da barra é consumida a cada desenho, para nunca valer numa troca posterior.
  const projetoAnterior = useRef(ativo.id);
  const arvoreNaTela = larguraDaArvore !== null;
  // Para os atalhos: a largura da página e os lados na tela de agora (a árvore pedida pode não caber, R-06.5).
  const larguraAgora = useRef(largura);
  larguraAgora.current = largura;
  const ladosAgora = useRef(ladosNaTela);
  ladosAgora.current = ladosNaTela;
  useEffect(() => {
    const focoPostoPelaBarra = reservaDaBarra.consumir(ativo.id);
    if (projetoAnterior.current === ativo.id) return;
    projetoAnterior.current = ativo.id;
    const pedido = focoAoTrocarDeProjeto({
      focoPostoPelaBarra,
      lembrado: loja.obter().focoPorProjeto.get(ativo.id) ?? null,
      lembrados: loja.obter().memoriaDeFoco.get(ativo.id)?.porRegiao ?? {},
      ladosNaTela,
      arvoreNaTela,
    });
    if (pedido) pedirFoco(pedido);
  });

  // R-06.9 (D-135, itens 3 e 4): a área montou no lugar de uma tela que saiu com o elemento focado (o workspace vazio depois de
  // Ctrl+N, a tela inicial): o foco, que ficou no corpo da página, vai à região lembrada do projeto ativo, senão à árvore (ou à
  // visão na tela). Um pedido já feito (abrir, criar) vence; na abertura do Mimic nada muda.
  const montagem = useRef({ ativo, arvoreNaTela, ladosNaTela });
  useEffect(() => {
    if (!consumirFocoQueSaiu() || haFocoPendente()) return;
    const foco = document.activeElement;
    if (foco && foco !== document.body && foco.isConnected) return;
    const { ativo: projeto, arvoreNaTela: arvore, ladosNaTela: lados } = montagem.current;
    const lembrados = loja.obter().memoriaDeFoco.get(projeto.id)?.porRegiao ?? {};
    const pedido = focoAoTrocarDeProjeto({ focoPostoPelaBarra: false, lembrado: loja.obter().focoPorProjeto.get(projeto.id) ?? null, lembrados, ladosNaTela: lados, arvoreNaTela: arvore });
    pedirFoco(pedido ?? pedidoAoAbrir(lembrados));
  }, [loja]);

  // D-135, item 4: o elemento com o foco saiu da área (a árvore com o projeto que ficou indisponível, a área do indisponível
  // com "Tentar de novo" ou "Localizar pasta" que deu certo): o foco vai ao destino novo, não fica no corpo da página. Um
  // clique em área vazia também deixa o foco no corpo, mas aí o elemento continua na página: não conta.
  const focoNaArea = useRef(false);
  useEffect(() => {
    const dentro = (alvo: EventTarget | null) => alvo instanceof Node && (principalRef.current?.contains(alvo) === true || arvoreRef.current?.contains(alvo) === true);
    const aoEntrar = (evento: FocusEvent) => {
      focoNaArea.current = dentro(evento.target);
    };
    const aoSair = (evento: FocusEvent) => {
      if (evento.relatedTarget !== null || !(evento.target instanceof Node)) return;
      const alvo = evento.target;
      // Saída para lugar nenhum: se o elemento continua na página, foi um clique fora ou a janela que perdeu o foco.
      queueMicrotask(() => {
        if (alvo.isConnected) focoNaArea.current = false;
      });
    };
    document.addEventListener('focusin', aoEntrar);
    document.addEventListener('focusout', aoSair);
    return () => {
      document.removeEventListener('focusin', aoEntrar);
      document.removeEventListener('focusout', aoSair);
    };
  }, []);
  useEffect(() => {
    if (!focoNaArea.current || haFocoPendente()) return;
    const foco = document.activeElement;
    if (foco && foco !== document.body && foco.isConnected) return;
    focoNaArea.current = false;
    pedirFoco(focoQuandoSomeOElemento({ estado: ativo.estado, arvoreNaTela, ladosNaTela, lembrados: loja.obter().memoriaDeFoco.get(ativo.id)?.porRegiao ?? {} }));
  });

  const trocarVisao = useTrocarVisao(ativo);

  /**
   * Novo terminal no projeto ativo (R-05.1: Ctrl+Shift+', o "+" e o botão do estado vazio; Ctrl+' sem terminal também conta
   * como pedido). Estando na visão Editor, muda para Terminal; em Dividir nada muda (R-06.5). O terminal novo recebe o foco
   * (R-06.9): o armazém pede, e o painel dele entrega quando aparece. Recusa do principal vira aviso, com o motivo.
   */
  const novoTerminal = useCallback(async () => {
    const projeto = loja.obter().projetos.projetos.find((p) => p.id === ativo.id);
    if (!projeto || projeto.estado !== 'disponivel') return;
    if (projeto.interface.visao === 'editor') trocarVisao('terminal', false);
    const criado = await estadoDosTerminais().criar(ativo.id);
    if (!criado.ok) loja.avisarErro(falhaAoCriarTerminal(motivoDoCodigo(criado.codigo)));
  }, [loja, ativo.id, trocarVisao]);

  // Atalhos de região e de visão (R-06.8, D-121), registrados enquanto há projeto ativo.
  useEffect(() => {
    const projetoAtual = () => loja.obter().projetos.projetos.find((p) => p.id === ativo.id);
    const lembradoEm = (regiao: Regiao) => loja.obter().memoriaDeFoco.get(ativo.id)?.porRegiao[regiao] ?? null;
    /** Com o seletor escondido (projeto verificando ou indisponível, R-06.12), os atalhos não mudam a visão gravada. */
    const comSeletor = (projeto: ProjetoNaBarra | undefined): projeto is ProjetoNaBarra => projeto?.estado === 'disponivel';
    const mudarArvore = (visivel: boolean) => {
      const projeto = projetoAtual();
      if (!projeto) return;
      void loja.mudarInterface(ativo.id, { arvore: { ...projeto.interface.arvore, [projeto.interface.visao]: visivel } });
    };
    const percorrer = (sentido: 1 | -1) => {
      const destino = proximaRegiao(regiaoDoElemento(document.activeElement), regioesFocaveis(), sentido);
      if (destino) focarRegiao(destino, loja.obter().memoriaDeFoco.get(ativo.id)?.porRegiao[destino]);
    };
    const desfazer = [
      registrarAtalho({ codigo: 'F6', contexto: 'global', acao: () => percorrer(1) }),
      registrarAtalho({ codigo: 'F6', shift: true, contexto: 'global', acao: () => percorrer(-1) }),
      // Ctrl+Shift+E foca a árvore, mostrando-a se estava escondida nesta visão.
      registrarAtalho({
        codigo: 'KeyE',
        ctrl: true,
        shift: true,
        contexto: 'global',
        acao: () => {
          const projeto = projetoAtual();
          if (!projeto) return;
          if (!projeto.interface.arvore[projeto.interface.visao]) mudarArvore(true);
          // Árvore que não cabe (escondida sozinha por largura) ou projeto indisponível: o destino está escondido, então o
          // foco vai para a visão na tela (R-06.9); a árvore pedida volta quando a janela alargar.
          const cabe =
            projeto.estado !== 'indisponivel' &&
            distribuir(larguraAgora.current, 1, { visao: projeto.interface.visao, arvoreVisivel: true, ladoComFoco: ladosAgora.current[0] }).larguraDaArvore !== null;
          const lado = ladosAgora.current[0]!;
          pedirFoco(cabe ? { regiao: 'arvore', elemento: lembradoEm('arvore') } : { regiao: lado, elemento: lembradoEm(lado) });
        },
      }),
      // Ctrl+Shift+B mostra ou esconde a árvore desta visão; o foco que estava nela vai para a área principal.
      registrarAtalho({
        codigo: 'KeyB',
        ctrl: true,
        shift: true,
        contexto: 'global',
        acao: () => {
          const projeto = projetoAtual();
          if (!projeto) return;
          const visivel = projeto.interface.arvore[projeto.interface.visao];
          const tinhaFoco = regiaoDoElemento(document.activeElement) === 'arvore';
          mudarArvore(!visivel);
          if (visivel && tinhaFoco) {
            const lado = loja.obter().memoriaDeFoco.get(ativo.id)?.lado ?? (projeto.interface.visao === 'terminal' ? 'terminal' : 'editor');
            pedirFoco({ regiao: lado, elemento: lembradoEm(lado) });
          }
        },
      }),
      // Ctrl+Shift+J liga e desliga Dividir; desligar volta à visão do lado com foco (R-06.13).
      registrarAtalho({
        codigo: 'KeyJ',
        ctrl: true,
        shift: true,
        contexto: 'global',
        acao: () => {
          const projeto = projetoAtual();
          if (!comSeletor(projeto)) return;
          const { visao: nova, lado } = aoAlternarDividir(projeto.interface.visao, ladoComFocoAgora(), loja.obter().memoriaDeFoco.get(ativo.id)?.lado ?? null);
          void loja.mudarInterface(ativo.id, { visao: nova });
          pedirFoco({ regiao: lado, elemento: lembradoEm(lado) });
        },
      }),
      // Ctrl+' alterna entre editor e terminal: troca a visão ou, em Dividir, o lado do foco.
      registrarAtalho({
        codigo: 'Quote',
        ctrl: true,
        contexto: 'global',
        acao: () => {
          const projeto = projetoAtual();
          if (!comSeletor(projeto)) return;
          const { visao: nova, lado } = aoAlternarEditorETerminal(projeto.interface.visao, ladoComFocoAgora());
          if (nova !== projeto.interface.visao) void loja.mudarInterface(ativo.id, { visao: nova });
          // Em Dividir com um lado só na tela, o lado lembrado decide qual aparece: trocar o lado antes de focar.
          else loja.guardarFoco(ativo.id, { regiao: lado, elemento: lembradoEm(lado) });
          // Indo ao terminal sem terminal nenhum, o atalho cria um (R-06.8; conta como pedido do usuário, R-05.1).
          if (lado === 'terminal' && estadoDosTerminais().doProjeto(ativo.id).abas.length === 0) {
            void novoTerminal();
            return;
          }
          pedirFoco({ regiao: lado, elemento: lembradoEm(lado) });
        },
      }),
      registrarAtalho({
        codigo: 'KeyF',
        ctrl: true,
        shift: true,
        contexto: 'global',
        acao: () => {
          const projeto = projetoAtual();
          if (!projeto || projeto.estado !== 'disponivel') return;
          // D-276: a pesquisa abre sobre a janela inteira, com ou sem a árvore na tela.
          pesquisaGlobal().abrir({ id: projeto.id, pastaId: projeto.pastaId });
        },
      }),
      // Ctrl+Shift+K abre e fecha o painel de contexto (R-06.8), de qualquer região: com o foco no editor o atalho é do
      // Mimic (o CodeMirror não o trata, D-179) e o texto não muda (CA-06.13).
      registrarAtalho({ codigo: 'KeyK', ctrl: true, shift: true, contexto: 'global', acao: () => alternarPainel(loja, ativo.id) }),
      // Ctrl+Shift+' cria um terminal no projeto ativo, de qualquer região.
      registrarAtalho({ codigo: 'Quote', ctrl: true, shift: true, contexto: 'global', acao: () => void novoTerminal() }),
    ];
    return () => desfazer.forEach((d) => d());
  }, [loja, ativo.id, novoTerminal]);

  // Marca `pronto` (CA-G.4) pela regra de pronto.ts. A leitura vale para o projeto que a fez: trocar de projeto zera.
  const [arvoreLidaDe, setArvoreLidaDe] = useState<string | null>(null);
  const arvoreLida = arvoreLidaDe === ativo.id;
  // Verificando, a árvore já aparece (carregando); indisponível, não (o principal não lê a pasta).
  const pronto = prontoParaMarcar(ativo.estado, arvoreNaTela, arvoreLida);
  const naTelaAgora = useRef('');
  naTelaAgora.current = `${ativo.id} ${ativo.estado}`;
  useEffect(() => {
    if (!__MIMIC_TESTE__ || !pronto) return;
    const quadro = requestAnimationFrame(() => ganchoTeste.marcarPronto(naTelaAgora.current));
    return () => cancelAnimationFrame(quadro);
  }, [pronto]);

  const modulo = useSyncExternalStore(moduloAtivo.assinar, moduloAtivo.obter);
  const kaiserAberto = useSyncExternalStore(painelDoKaiser.assinar, () => painelDoKaiser.obter().aberto);
  // D-279: os módulos também no executável; os de protótipo levam o selo "Prévia · dados de exemplo".
  const revisaoEmTelaCheia = MODULOS_EM_TELA_CHEIA.has(modulo);
  const pesquisa = pesquisaGlobal();
  const pesquisaAberta = useSyncExternalStore(pesquisa.assinar, () => pesquisa.obter().aberta && pesquisa.obter().projeto?.id === ativo.id);
  useEffect(() => {
    const { aberta, projeto } = pesquisa.obter();
    if (aberta && projeto?.id !== ativo.id) pesquisa.fechar();
  }, [pesquisa, ativo.id]);
  useEffect(() => {
    if (ativo.estado !== 'disponivel' && pesquisaAberta) pesquisa.fechar();
  }, [pesquisa, ativo.estado, pesquisaAberta]);

  const aoPedirTerminal = useCallback(() => {
    const projeto = loja.obter().projetos.projetos.find((p) => p.id === ativo.id);
    if (projeto?.interface.visao === 'editor') trocarVisao('terminal', false);
  }, [loja, ativo.id, trocarVisao]);

  return (
    <>
      {pesquisaAberta && <PainelDePesquisa projeto={ativo} />}
      {arvoreNaTela && !revisaoEmTelaCheia && (
        <aside ref={arvoreRef} className="arvore" aria-label={REGIAO_ARVORE} data-regiao="arvore">
          {/* D-251: com outro módulo escolhido, o painel dele fica no lugar da árvore. */}
          {modulo !== 'arquivos' && <PainelDoModulo id={modulo} projetoId={ativo.id} />}
          <div className="arvore__envolto" hidden={modulo !== 'arquivos'}>
          <ArvoreDeArquivos
            projeto={ativo}
            lembrado={memoria?.porRegiao.arvore ?? null}
            aoTerminarLeitura={() => setArvoreLidaDe(ativo.id)}
            aoPesquisar={() => pesquisa.abrir({ id: ativo.id, pastaId: ativo.pastaId })}
            // R-02.3: clique ou Enter num arquivo abre a aba (ou ativa a que já existe) e leva o foco ao editor.
            aoAbrirArquivo={(relativo) => void abrirArquivo(loja, ativo, relativo)}
            menu={(pedido, fechar) => <MenuDaArvore projeto={ativo} pedido={pedido} aoFechar={fechar} />}
          />
          </div>
        </aside>
      )}
      {larguraDaArvore !== null && !revisaoEmTelaCheia && (
        <DivisoriaDaArvore
          largura={larguraDaArvore}
          maximo={maximoDaArvore(largura, 1, visao)}
          aoArrastar={setArrastoDaArvore}
          aoGravar={(nova) => {
            setArrastoDaArvore(null);
            void loja.mudarInterface(ativo.id, { larguraDaArvore: nova });
          }}
        />
      )}
      <main ref={principalRef} className="area-principal" aria-label={REGIAO_AREA_PRINCIPAL} data-visao={visao} data-lados={indisponivel ? '' : ladosVisiveis.join(' ')}>
        {indisponivel && <ProjetoIndisponivel key={ativo.id} projeto={ativo} acoes={acoes} />}
        {/* D-253: a tela de integrações por cima do editor e do terminal (que seguem montados). */}
        {modulo === 'integracoes' && <TelaDeIntegracoes />}
        {revisaoEmTelaCheia && <TelaDoModulo id={modulo} />}
        <section className="area-principal__lado area-principal__lado--editor" aria-label={VISAO_EDITOR} data-regiao="editor" hidden={!editorVisivel} inert={!editorVisivel}>
          <AreaDoEditor projeto={ativo} visivel={editorVisivel} />
        </section>
        {comDivisoria && (
          <Divisoria
            fracao={fracao}
            largura={larguraDaArea}
            aoArrastar={setArrasto}
            aoGravar={(nova) => {
              setArrasto(null);
              void loja.mudarInterface(ativo.id, { divisoria: nova });
            }}
          />
        )}
        <section className="area-principal__lado area-principal__lado--terminal" aria-label={VISAO_TERMINAL} data-regiao="terminal" hidden={!terminalVisivel} inert={!terminalVisivel}>
          <AreaDeTerminais projeto={ativo} visivel={terminalVisivel} aoNovoTerminal={() => void novoTerminal()} aoPedirTerminal={aoPedirTerminal} />
        </section>
      </main>
      {/* Painel de contexto (F-16): à direita da área principal ou, sem espaço, por cima dela (R-06.5). Fora das visões. */}
      {larguraDoPainel !== null && (
        <>
          <DivisoriaDoPainel
            largura={larguraDoPainel}
            maximo={maximoDoPainel(largura, 1, visao, larguraDaArvore, painelSobreposto)}
            sobreposto={painelSobreposto}
            aoArrastar={setArrastoDoPainel}
            aoGravar={(nova) => {
              setArrastoDoPainel(null);
              void loja.mudarInterface(ativo.id, { larguraDoPainel: nova });
            }}
          />
          <PainelDeContexto projeto={ativo} sobreposto={painelSobreposto} />
        </>
      )}
      {/* D-264: a conversa com o Kaiser, à direita de tudo, com a largura na divisória dela. */}
      {kaiserAberto && !indisponivel && <ConversaDoKaiser key={ativo.id} projetoId={ativo.id} />}
    </>
  );
}

