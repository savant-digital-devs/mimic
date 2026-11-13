import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { REGIAO_AREA_PRINCIPAL, REGIAO_ARVORE, VISAO_EDITOR, VISAO_TERMINAL } from '../../compartilhado/textos';
import { registrarAtalho } from '../atalhos/atalhos';
import { ArvoreMinima } from '../arvore/ArvoreMinima';
import type { ProjetoNaBarra } from '../estado/contrato';
import { regiaoDoElemento, type Regiao } from '../estado/regiao';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { focarRegiao, regioesFocaveis } from '../foco/focar';
import { cumprirFocoPendente, pedirFoco } from '../foco/foco-pendente';
import { aoAlternarDividir, aoAlternarEditorETerminal, ladoAoEntrarEm, ladoDaRegiao, proximaRegiao } from '../foco/regioes';
import { AreaDeTerminaisProvisoria } from '../terminal/AreaDeTerminaisProvisoria';
import { ganchoTeste } from '../terminal/gancho-teste';
import { Divisoria } from './Divisoria';
import { EditorProvisorio } from './EditorProvisorio';
import { distribuir, larguraDoEditor, type Lado } from './layout';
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
 * A área entre a barra de projetos e a barra de status (R-06.5): a árvore mínima e a área principal, com Editor ou Terminal
 * ocupando a área toda, ou Dividir com o editor à esquerda, a divisória e o terminal à direita (D-074). A visão escondida
 * fica `hidden` e `inert` (nunca tem foco, R-06.13) e continua montada (o terminal escondido mantém o tamanho e só é
 * redimensionado depois de visível). Aplica as regras de largura de `layout.ts` e registra os atalhos de região e de visão.
 */
export function AreaPrincipal({ ativo }: Propriedades) {
  const loja = useLoja();
  const estado = useEstadoDaLoja();
  const largura = useLarguraDaPagina();
  const [arrasto, setArrasto] = useState<number | null>(null);
  const arvoreRef = useRef<HTMLElement>(null);
  const principalRef = useRef<HTMLElement>(null);

  const { visao, arvore, divisoria } = ativo.interface;
  const memoria = estado.memoriaDeFoco.get(ativo.id);
  const ladoLembrado: Lado = memoria?.lado ?? 'editor';
  const arvorePedida = arvore[visao] && ativo.estado !== 'indisponivel';
  const { larguraDaArvore, larguraDaArea, ladosVisiveis } = distribuir(largura, 1, { visao, arvoreVisivel: arvorePedida, ladoComFoco: ladoLembrado });
  const editorVisivel = ladosVisiveis.includes('editor');
  const terminalVisivel = ladosVisiveis.includes('terminal');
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

  // O pedido de foco feito antes deste desenho (troca de visão, árvore mostrada) é cumprido depois dele.
  useEffect(() => cumprirFocoPendente());

  // R-06.9: trocar de projeto volta à região e ao elemento em que ele estava (se o destino está escondido, à visão na tela).
  const projetoAnterior = useRef(ativo.id);
  const arvoreNaTelaAgora = useRef(larguraDaArvore !== null);
  arvoreNaTelaAgora.current = larguraDaArvore !== null;
  // Para os atalhos: a largura da página e os lados na tela de agora (a árvore pedida pode não caber, R-06.5).
  const larguraAgora = useRef(largura);
  larguraAgora.current = largura;
  const ladosAgora = useRef(ladosVisiveis);
  ladosAgora.current = ladosVisiveis;
  useEffect(() => {
    if (projetoAnterior.current === ativo.id) return;
    projetoAnterior.current = ativo.id;
    const foco = loja.obter().focoPorProjeto.get(ativo.id);
    if (!foco) return;
    const lembrados = loja.obter().memoriaDeFoco.get(ativo.id)?.porRegiao ?? {};
    const lado = ladoDaRegiao(foco.regiao);
    const escondido = (lado !== null && !ladosVisiveis.includes(lado)) || (foco.regiao === 'arvore' && !arvoreNaTelaAgora.current);
    const destino = escondido ? ladosVisiveis[0]! : foco.regiao;
    pedirFoco({ regiao: destino, elemento: destino === foco.regiao ? foco.elemento : (lembrados[destino] ?? null) });
  }, [ativo.id, loja, ladosVisiveis]);

  const trocarVisao = useTrocarVisao(ativo);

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
          pedirFoco({ regiao: lado, elemento: lembradoEm(lado) });
        },
      }),
    ];
    return () => desfazer.forEach((d) => d());
  }, [loja, ativo.id]);

  // Marca `pronto` (CA-G.4) pela regra de pronto.ts. A leitura vale para o projeto que a fez: trocar de projeto zera.
  const [arvoreLidaDe, setArvoreLidaDe] = useState<string | null>(null);
  const arvoreLida = arvoreLidaDe === ativo.id;
  // Verificando, a árvore já aparece (carregando); indisponível, não (o principal não lê a pasta).
  const arvoreNaTela = larguraDaArvore !== null;
  const pronto = prontoParaMarcar(ativo.estado, arvoreNaTela, arvoreLida);
  useEffect(() => {
    if (!__MIMIC_TESTE__ || !pronto) return;
    const quadro = requestAnimationFrame(() => ganchoTeste.marcarPronto());
    return () => cancelAnimationFrame(quadro);
  }, [pronto]);

  const aoPedirTerminal = useCallback(() => {
    const projeto = loja.obter().projetos.projetos.find((p) => p.id === ativo.id);
    if (projeto?.interface.visao === 'editor') trocarVisao('terminal', false);
  }, [loja, ativo.id, trocarVisao]);

  return (
    <>
      {arvoreNaTela && (
        <aside ref={arvoreRef} className="arvore" aria-label={REGIAO_ARVORE} data-regiao="arvore">
          <ArvoreMinima projeto={ativo} lembrado={memoria?.porRegiao.arvore ?? null} aoTerminarLeitura={() => setArvoreLidaDe(ativo.id)} />
        </aside>
      )}
      <main ref={principalRef} className="area-principal" aria-label={REGIAO_AREA_PRINCIPAL} data-visao={visao} data-lados={ladosVisiveis.join(' ')}>
        <section className="area-principal__lado area-principal__lado--editor" aria-label={VISAO_EDITOR} data-regiao="editor" hidden={!editorVisivel} inert={!editorVisivel}>
          <EditorProvisorio />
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
          <AreaDeTerminaisProvisoria visivel={terminalVisivel} aoPedirTerminal={aoPedirTerminal} />
        </section>
      </main>
    </>
  );
}

