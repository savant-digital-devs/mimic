import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { selectAll } from '@codemirror/commands';
import type { EditorView } from '@codemirror/view';
import {
  ARQUIVO_APAGADO_NO_DISCO,
  ARQUIVO_BINARIO,
  ARQUIVO_GRANDE_DEMAIS,
  ARQUIVO_MUDOU_NO_DISCO,
  arquivoPendente,
  arquivoSalvo,
  ATALHO_DA_VISUALIZACAO,
  CANCELAR,
  COLAR,
  COPIAR,
  COPIAR_CAMINHO,
  COPIAR_CAMINHO_RELATIVO,
  CORRECOES_RAPIDAS,
  DESFEZ_ALTERACAO_EXTERNA,
  DICAS_DO_EDITOR,
  faixaDeSomenteLeitura,
  falhaAoColarNoEditor,
  falhaAoCopiarCaminho,
  falhaAoCopiarDoEditor,
  falhaAoMostrarNoExplorer,
  falhaAoSalvarArquivo,
  FECHAR,
  FECHAR_ABA,
  FECHAR_OUTRAS,
  FECHAR_TODAS,
  FORMATAR_DOCUMENTO,
  IR_PARA_A_IMPLEMENTACAO,
  IR_PARA_DEFINICAO,
  IR_PARA_O_TIPO,
  LOCALIZAR_REFERENCIAS,
  MANTER_MINHA_VERSAO,
  MANTEVE_A_SUA_VERSAO,
  MENU_DA_ABA,
  MENU_DO_EDITOR,
  MOSTRAR_NO_EXPLORER,
  NAO_SALVAR,
  ORGANIZAR_IMPORTACOES,
  RECARREGAR_DO_DISCO,
  RECORTAR,
  RECRIAR,
  RECRIAR_ARQUIVO_APAGADO,
  RENOMEAR_SIMBOLO,
  SALVAR,
  SALVAR_PARA_RECRIAR,
  salvarAntesDeFechar,
  SELECIONAR_TUDO,
  SOBRESCREVER,
  SOBRESCREVER_COM_A_SUA_VERSAO,
  TENTAR_DE_NOVO,
  TEXTO_RECUPERADO,
  VER_CODIGO,
  VER_VISUALIZACAO,
  VISAO_EDITOR,
} from '../../compartilhado/textos';
import { motivoDaAba } from '../fechamento/coordenador';
import { textoDoMotivo } from '../fechamento/DialogoDeFechamento';
import { motivoDe, type Resultado } from '../../compartilhado/erros';
import { registrarAtalho } from '../atalhos/atalhos';
import { Dialogo } from '../comum/Dialogo';
import { Menu, type ItemDeMenu } from '../comum/Menu';
import type { ProjetoNaBarra } from '../estado/contrato';
import { ladoDaRegiao, regiaoDoElemento } from '../estado/regiao';
import { tamanhoDaFonte } from '../estado/tamanho-da-fonte';
import { useLoja } from '../estado/usar-loja';
import { pedirFoco } from '../foco/foco-pendente';
import { motivoDoCodigo } from '../terminal/servicos-da-sessao';
import { AbasDoEditor, focoDaAba, idDaAbaDoEditor } from './AbasDoEditor';
import { BarraDeLocalizar, BarraIrParaLinha } from './BarraDeLocalizar';
import { EditorDeCodigo } from './EditorDeCodigo';
import { PainelDeConfiguracoes } from '../configuracoes/PainelDeConfiguracoes';
import { gerenteDeLinguagem } from '../linguagem/fonte-da-linguagem';
import { ListaDeProblemas } from '../linguagem/ListaDeProblemas';
import { ListaDeReferencias } from '../linguagem/ListaDeReferencias';
import { PonteDaInteligencia } from '../linguagem/PonteDaInteligencia';
import { Previa } from '../previa/Previa';
import { abaDeBiblioteca, abaSemArquivo, podeGravarSozinha, podeVisualizar, type AbaDoEditor } from './estado-do-editor';
import { estadoDoEditor, salvamentoDoEditor } from './fonte-do-editor';
import { abrirLocalizar, diferenciarMaiusculas, estadoDeLocalizar, fecharLocalizar, irParaOcorrencia, mudarConsulta } from './localizar';
import { revelarNaArvore } from './revelar-na-arvore';
import './editor.css';

interface Propriedades {
  /** O projeto ativo: as abas da barra são as dele; as dos outros projetos abertos ficam guardadas no armazém. */
  projeto: ProjetoNaBarra;
  /** A visão Editor (ou o lado do editor em Dividir) está na tela: os atalhos que mexem na tela só valem assim. */
  visivel: boolean;
}

/** O `data-foco` do texto do editor (posto pelo estado do CodeMirror, `extensoes.ts`). */
const FOCO_DO_CODIGO = 'codigo';

type Fechamento = { abaId: string; nome: string; motivo: string; restantes: string[]; origem: HTMLElement | null; volta: VoltaDoFoco };
/** Para onde o foco vai depois de fechar: fica onde está, volta à barra de abas ou ao editor (sem aba, à árvore: R-06.9). */
type VoltaDoFoco = 'nenhuma' | 'abas' | 'editor';
/** A pergunta de Ctrl+S na aba em conflito (R-03.8) ou de arquivo apagado (R-03.9). */
type Confirmacao = { abaId: string; tipo: 'sobrescrever' | 'recriar'; origem: HTMLElement | null };
/** Uma faixa da aba: o texto e as ações dela. `tipo` vai em `data-faixa`. */
type Faixa = { tipo: string; texto: string; acoes: ReadonlyArray<{ id: string; rotulo: string; fazer(): void }> };

const ITENS_DO_MENU_DA_ABA: readonly ItemDeMenu[] = [
  { id: 'fechar', rotulo: FECHAR },
  { id: 'fechar-outras', rotulo: FECHAR_OUTRAS },
  { id: 'fechar-todas', rotulo: FECHAR_TODAS },
  { id: 'copiar', rotulo: COPIAR_CAMINHO },
  { id: 'copiar-relativo', rotulo: COPIAR_CAMINHO_RELATIVO },
];
const RECORTAR_E_COLAR: readonly ItemDeMenu[] = [
  { id: 'recortar', rotulo: RECORTAR },
  { id: 'copiar', rotulo: COPIAR },
  { id: 'colar', rotulo: COLAR },
  { id: 'selecionar-tudo', rotulo: SELECIONAR_TUDO },
];
/** A aba das configurações não tem arquivo: o menu dela só fecha. */
const ITENS_DO_MENU_SEM_ARQUIVO: readonly ItemDeMenu[] = ITENS_DO_MENU_DA_ABA.filter((item) => item.id.startsWith('fechar'));
const SO_COPIAR: readonly ItemDeMenu[] = RECORTAR_E_COLAR.filter((item) => item.id === 'copiar' || item.id === 'selecionar-tudo');

/**
 * Os itens da inteligência no menu de contexto do editor (R-15.21), com o atalho ao lado e desabilitados com o motivo quando a
 * aba não tem inteligência pronta (os que mudam o texto, também em aba somente leitura).
 */
function itensDaInteligencia(abaId: string): ItemDeMenu[] {
  const acoes = gerenteDeLinguagem().acoes;
  const leitura = acoes.motivoDeIndisponivel(abaId, false);
  const edicao = acoes.motivoDeIndisponivel(abaId, true);
  const item = (id: string, rotulo: string, atalho: string | null, motivo: string | null): ItemDeMenu => ({
    id,
    rotulo,
    ...(atalho === null ? {} : { atalho }),
    ...(motivo === null ? {} : { desabilitado: motivo }),
  });
  return [
    item('ir-definicao', IR_PARA_DEFINICAO, 'F12', leitura),
    item('ir-tipo', IR_PARA_O_TIPO, null, leitura),
    item('ir-implementacao', IR_PARA_A_IMPLEMENTACAO, 'Ctrl+F12', leitura),
    item('referencias', LOCALIZAR_REFERENCIAS, 'Shift+F12', leitura),
    item('renomear', RENOMEAR_SIMBOLO, 'F2', edicao),
    item('corrigir', CORRECOES_RAPIDAS, 'Ctrl+.', edicao),
    item('organizar', ORGANIZAR_IMPORTACOES, 'Shift+Alt+O', edicao),
    item('formatar', FORMATAR_DOCUMENTO, 'Shift+Alt+F', edicao),
  ];
}

/** O foco está no lado do terminal: aí Ctrl+S, Ctrl+W e os demais atalhos do editor não são dele (R-05.14). */
const focoNoTerminal = (): boolean => ladoDaRegiao(regiaoDoElemento(document.activeElement)) === 'terminal';

/**
 * A área do editor (F-03, F-04): a barra de abas do projeto ativo, as faixas da aba (somente leitura, falha ao salvar, arquivo
 * que mudou no disco), o editor da aba ativa com a barra de localizar e, sem aba, a orientação de R-03.12. Daqui saem o
 * diálogo curto de fechar aba suja (R-14.6), os menus da aba e do editor e os atalhos do editor (R-06.8): Ctrl+S, Ctrl+W,
 * Ctrl+Tab, Ctrl+Shift+Tab, Ctrl+F, F3, Ctrl+G, Ctrl+=, Ctrl+- e Ctrl+0. Com o foco no terminal essas teclas vão para o
 * programa (o xterm as consome antes do registro de atalhos, R-05.14).
 */
export function AreaDoEditor({ projeto, visivel }: Propriedades) {
  const loja = useLoja();
  const armazem = estadoDoEditor();
  const retrato = useSyncExternalStore(armazem.assinar, armazem.obter);
  const { abas, ativaId } = retrato.porProjeto.get(projeto.id) ?? armazem.doProjeto(projeto.id);
  const ativa = abas.find((a) => a.id === ativaId) ?? null;
  const texto = ativa?.tipo === 'texto' ? ativa : null;

  const vista = useRef<EditorView | null>(null);
  const campoDeLocalizar = useRef<HTMLInputElement>(null);
  const focarCampo = useRef(false);
  const localizar = useSyncExternalStore(armazem.assinarTexto, () => {
    const estado = texto === null ? undefined : armazem.estadoDe(texto.id);
    return estado === undefined ? null : estadoDeLocalizar(estado);
  });

  const [fechamento, setFechamento] = useState<Fechamento | null>(null);
  const [menuDaAba, setMenuDaAba] = useState<{ aba: AbaDoEditor; ancora: HTMLElement; ponto?: { x: number; y: number } } | null>(null);
  const [menuDoEditor, setMenuDoEditor] = useState<{ x: number; y: number } | null>(null);
  const [indoParaLinha, setIndoParaLinha] = useState(false);
  /** Sobe a cada tentativa de editar uma aba somente leitura: a faixa do motivo é destacada de novo (R-03.5). */
  const [tentativas, setTentativas] = useState(0);
  const botaoSalvar = useRef<HTMLButtonElement>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const botaoConfirmar = useRef<HTMLButtonElement>(null);
  const automatico = salvamentoDoEditor();

  // O que é da aba que estava na tela não passa para a seguinte.
  useEffect(() => {
    setIndoParaLinha(false);
    setTentativas(0);
    setMenuDoEditor(null);
  }, [ativaId]);

  // R-02.6: ativar uma aba destaca o arquivo na árvore. Só na troca de aba dentro do projeto: ao trocar de projeto a árvore
  // volta como estava (R-02.5).
  const anterior = useRef({ projetoId: projeto.id, abaId: ativaId });
  useEffect(() => {
    const antes = anterior.current;
    anterior.current = { projetoId: projeto.id, abaId: ativaId };
    if (ativa !== null && !abaSemArquivo(ativa) && antes.projetoId === projeto.id && antes.abaId !== ativaId) revelarNaArvore(projeto.id, ativa.relativo);
  }, [projeto.id, ativaId, ativa]);

  // Ctrl+F: o campo recebe o foco e fica selecionado depois de a barra aparecer.
  useEffect(() => {
    if (!focarCampo.current || !campoDeLocalizar.current) return;
    focarCampo.current = false;
    campoDeLocalizar.current.focus();
    campoDeLocalizar.current.select();
  });

  const focarEditor = useCallback(() => pedirFoco({ regiao: 'editor', elemento: FOCO_DO_CODIGO }), []);

  // Preview de Markdown (F-11): a aba ativa de `.md` ou `.markdown` alterna entre o código e a visualização. O modo é da aba
  // (guardado no armazém), então continua valendo ao trocar de aba e de projeto (R-11.2, CA-11.5).
  const comPrevia = podeVisualizar(ativa);
  const emPrevia = comPrevia && ativa.previa;
  /** Alternou pelo atalho ou pelo botão: depois de a tela trocar, o foco vai para o que apareceu (R-06.9). */
  const focarAoAlternar = useRef(false);
  const alternarPrevia = useCallback(
    (abaId: string) => {
      focarAoAlternar.current = true;
      armazem.alternarPrevia(abaId);
    },
    [armazem],
  );
  useEffect(() => {
    if (!focarAoAlternar.current) return;
    focarAoAlternar.current = false;
    focarEditor();
  }, [emPrevia, focarEditor]);

  const ativar = useCallback(
    (abaId: string, levarFoco: boolean) => {
      armazem.ativar(projeto.id, abaId);
      if (levarFoco) focarEditor();
    },
    [armazem, projeto.id, focarEditor],
  );

  /** O foco depois de fechar abas (R-06.9: fechar a última aba foca a árvore; se ela não está na tela, a área do editor). */
  const devolverFoco = useCallback(
    (volta: VoltaDoFoco) => {
      if (volta === 'nenhuma') return;
      const proxima = armazem.doProjeto(projeto.id).ativaId;
      const lembrados = loja.obter().memoriaDeFoco.get(projeto.id)?.porRegiao ?? {};
      if (proxima === null) pedirFoco({ regiao: 'arvore', elemento: lembrados.arvore ?? null, senao: [{ regiao: 'editor', elemento: null }] });
      else if (volta === 'abas') pedirFoco({ regiao: 'abas-do-editor', elemento: focoDaAba(proxima), senao: [{ regiao: 'editor', elemento: FOCO_DO_CODIGO }] });
      else focarEditor();
    },
    [armazem, loja, projeto.id, focarEditor],
  );

  /** Fecha as abas da fila, na ordem; na primeira suja, para e pergunta (R-14.6). A resposta do diálogo continua a fila. */
  const fecharEmFila = useCallback(
    async (ids: readonly string[], origem: HTMLElement | null, volta: VoltaDoFoco) => {
      const fila = [...ids];
      while (fila.length > 0) {
        const id = fila.shift()!;
        let aba = armazem.aba(id);
        if (!aba) continue;
        // D-058 e CA-08.2: com o salvamento automático ligado, fechar grava antes, em silêncio; a pergunta só aparece se a
        // gravação falhar ou se a aba não pode ser gravada sozinha (conflito, apagada no disco, alteração externa desfeita).
        if (aba.suja && automatico.ligado() && podeGravarSozinha(aba)) {
          await armazem.salvar(id);
          aba = armazem.aba(id);
          if (!aba) continue;
        }
        if (aba.suja) {
          armazem.ativar(aba.projetoId, id);
          setFechamento({ abaId: id, nome: aba.nome, motivo: textoDoMotivo(motivoDaAba(aba)), restantes: fila, origem, volta });
          return;
        }
        armazem.fechar(id);
      }
      setFechamento(null);
      devolverFoco(volta);
    },
    [armazem, automatico, devolverFoco],
  );

  const pedirFechar = useCallback(
    (ids: readonly string[]) => {
      const foco = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const regiao = regiaoDoElemento(foco);
      // O clique no "×" deixa o foco no próprio botão, que some com a aba: conta como foco no editor.
      const volta: VoltaDoFoco = regiao === 'abas-do-editor' && foco?.getAttribute('role') === 'tab' ? 'abas' : ladoDaRegiao(regiao) === 'editor' ? 'editor' : 'nenhuma';
      void fecharEmFila(ids, foco, volta);
    },
    [fecharEmFila],
  );

  const responderFechamento = async (resposta: 'salvar' | 'nao-salvar' | 'cancelar') => {
    if (!fechamento) return;
    const { abaId, restantes, origem, volta } = fechamento;
    if (resposta === 'cancelar') {
      setFechamento(null);
      return;
    }
    // "Salvar" grava e só então fecha (CA-03.4); se a gravação falhar, a aba fica, com a faixa da falha.
    if (resposta === 'salvar' && !(await armazem.salvar(abaId))) {
      setFechamento(null);
      return;
    }
    armazem.fechar(abaId);
    void fecharEmFila(restantes, origem, volta);
  };

  /** R-06.6: "salvo" é anunciado a leitor de tela (o sinal visível é o ponto de não salvo que some). */
  const [anuncio, setAnuncio] = useState('');
  useEffect(() => {
    if (anuncio === '') return;
    const prazo = setTimeout(() => setAnuncio(''), 3_000);
    return () => clearTimeout(prazo);
  }, [anuncio]);

  /** Grava e anuncia. `modo`: o que a pessoa confirmou (sobrescrever o disco, recriar o arquivo apagado). */
  const gravar = useCallback(
    (aba: AbaDoEditor, modo?: 'sobrescrever' | 'recriar') =>
      void armazem.salvar(aba.id, modo).then((limpa) => {
        if (limpa) setAnuncio(arquivoSalvo(aba.nome));
      }),
    [armazem],
  );

  /**
   * Ctrl+S e "Tentar de novo". Aba cujo arquivo foi apagado pergunta antes de recriar (R-03.9); aba em conflito pergunta antes
   * de sobrescrever o disco (R-03.8, CA-03.6). Nas demais grava direto, o que também encerra o "desfez alteração externa".
   */
  const salvar = useCallback(
    (aba: AbaDoEditor | undefined) => {
      if (!aba || aba.tipo !== 'texto' || aba.somenteLeitura !== null) return;
      const origem = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (aba.apagada) setConfirmacao({ abaId: aba.id, tipo: 'recriar', origem });
      else if (aba.conflito) setConfirmacao({ abaId: aba.id, tipo: 'sobrescrever', origem });
      else gravar(aba);
    },
    [gravar],
  );

  const confirmar = () => {
    if (!confirmacao) return;
    const aba = armazem.aba(confirmacao.abaId);
    setConfirmacao(null);
    if (aba) gravar(aba, confirmacao.tipo);
  };

  // R-08.1: a janela perdeu o foco: todas as abas sujas são gravadas na hora. Fechar a janela não passa por aqui: o
  // principal segura o fechamento, e o coordenador (fechamento/coordenador.ts) grava e espera antes de confirmar (F-14).
  useEffect(() => {
    const gravarTudo = () => void automatico.gravarTodas();
    window.addEventListener('blur', gravarTudo);
    return () => window.removeEventListener('blur', gravarTudo);
  }, [automatico]);

  // R-08.1: o editor perdeu o foco para outra região (a árvore, o terminal, a barra de projetos): grava a aba na hora. O foco
  // que vai para a barra de localizar ou para outro ponto do próprio corpo do editor não conta.
  const aoPerderFoco = (evento: FocusEvent<HTMLDivElement>) => {
    const destino = evento.relatedTarget;
    if (destino === null || (destino instanceof Node && evento.currentTarget.contains(destino))) return;
    if (ativaId !== null) void automatico.gravarAgora(ativaId);
  };

  const fecharBarraDeLocalizar = useCallback(() => {
    const view = vista.current;
    if (!view) return;
    fecharLocalizar(view);
    view.focus();
  }, []);

  // Atalhos do editor (R-06.8, D-121). Leem o armazém na hora: o efeito não é refeito a cada tecla digitada.
  const visivelAgora = useRef(visivel);
  visivelAgora.current = visivel;
  useEffect(() => {
    const ativaAgora = (): AbaDoEditor | undefined => {
      const atual = armazem.doProjeto(projeto.id);
      return atual.abas.find((a) => a.id === atual.ativaId);
    };
    /** O editor de texto que está na tela, para os atalhos que mexem nele (R-04.6: sem aba e em aba não exibível, nada). */
    const editorNaTela = (): EditorView | null => (visivelAgora.current && !focoNoTerminal() && ativaAgora()?.tipo === 'texto' ? vista.current : null);
    const trocarDeAba = (sentido: 1 | -1) => {
      if (!visivelAgora.current || focoNoTerminal()) return;
      const nasAbas = regiaoDoElemento(document.activeElement) === 'abas-do-editor';
      const destino = armazem.ativarVizinha(projeto.id, sentido);
      if (destino === null) return;
      // O foco continua onde estava: na barra de abas (a aba nova) ou no editor (o da aba nova).
      if (nasAbas) pedirFoco({ regiao: 'abas-do-editor', elemento: focoDaAba(destino) });
      else if (regiaoDoElemento(document.activeElement) === 'editor') focarEditor();
    };
    const fonte = tamanhoDaFonte();
    const desfazer = [
      registrarAtalho({ codigo: 'KeyS', ctrl: true, contexto: 'global', acao: () => (focoNoTerminal() ? undefined : salvar(ativaAgora())) }),
      registrarAtalho({
        codigo: 'KeyW',
        ctrl: true,
        contexto: 'global',
        acao: () => {
          const aba = ativaAgora();
          if (aba && visivelAgora.current && !focoNoTerminal()) pedirFechar([aba.id]);
        },
      }),
      registrarAtalho({ codigo: 'Tab', ctrl: true, contexto: 'global', acao: () => trocarDeAba(1) }),
      registrarAtalho({ codigo: 'Tab', ctrl: true, shift: true, contexto: 'global', acao: () => trocarDeAba(-1) }),
      registrarAtalho({
        codigo: 'KeyF',
        ctrl: true,
        contexto: 'global',
        acao: () => {
          const view = editorNaTela();
          if (!view) return;
          setIndoParaLinha(false);
          // Com a barra aberta, Ctrl+F só seleciona o campo (R-04.1).
          if (estadoDeLocalizar(view.state).aberta && campoDeLocalizar.current) {
            campoDeLocalizar.current.focus();
            campoDeLocalizar.current.select();
            return;
          }
          abrirLocalizar(view);
          focarCampo.current = true;
        },
      }),
      registrarAtalho({
        codigo: 'KeyG',
        ctrl: true,
        contexto: 'global',
        acao: () => {
          if (editorNaTela()) setIndoParaLinha(true);
        },
      }),
      // R-11.1: Ctrl+Shift+M alterna o preview da aba de Markdown. Em outra aba, ou com o editor fora da tela, não faz nada.
      registrarAtalho({
        codigo: 'KeyM',
        ctrl: true,
        shift: true,
        contexto: 'global',
        acao: () => {
          const aba = ativaAgora();
          if (visivelAgora.current && !focoNoTerminal() && podeVisualizar(aba)) alternarPrevia(aba.id);
        },
      }),
      ...([1, -1] as const).map((sentido) =>
        registrarAtalho({
          codigo: 'F3',
          shift: sentido === -1,
          contexto: 'editor',
          acao: () => {
            const view = editorNaTela();
            if (view) irParaOcorrencia(view, sentido);
          },
        }),
      ),
      // R-03.4: Ctrl+= (também com Shift, o "+", e no teclado numérico), Ctrl+- e Ctrl+0.
      registrarAtalho({ codigo: 'Equal', ctrl: true, contexto: 'global', acao: () => fonte.mudar(1) }),
      registrarAtalho({ codigo: 'Equal', ctrl: true, shift: true, contexto: 'global', acao: () => fonte.mudar(1) }),
      registrarAtalho({ codigo: 'NumpadAdd', ctrl: true, contexto: 'global', acao: () => fonte.mudar(1) }),
      registrarAtalho({ codigo: 'Minus', ctrl: true, contexto: 'global', acao: () => fonte.mudar(-1) }),
      registrarAtalho({ codigo: 'NumpadSubtract', ctrl: true, contexto: 'global', acao: () => fonte.mudar(-1) }),
      registrarAtalho({ codigo: 'Digit0', ctrl: true, contexto: 'global', acao: () => fonte.restaurar() }),
      registrarAtalho({ codigo: 'Numpad0', ctrl: true, contexto: 'global', acao: () => fonte.restaurar() }),
    ];
    return () => desfazer.forEach((d) => d());
  }, [armazem, projeto.id, salvar, pedirFechar, focarEditor, alternarPrevia]);

  /** Copiar pelo principal: a recusa e o canal que rejeita viram aviso de erro, com o motivo. */
  const copiar = (texto: string): Promise<boolean> =>
    window.mimic.areaDeTransferencia.escrever({ texto }).then(
      (resposta: Resultado<null>) => {
        if (!resposta.ok) loja.avisarErro(falhaAoCopiarDoEditor(motivoDoCodigo(resposta.erro.codigo)));
        return resposta.ok;
      },
      () => {
        loja.avisarErro(falhaAoCopiarDoEditor(motivoDe('INESPERADO')));
        return false;
      },
    );

  const escolherNoMenuDaAba = (id: string) => {
    if (!menuDaAba) return;
    const { aba } = menuDaAba;
    setMenuDaAba(null);
    const arquivo = { projetoId: aba.projetoId, pastaId: aba.pastaId, relativo: aba.relativo };
    if (id === 'fechar') pedirFechar([aba.id]);
    else if (id === 'fechar-outras') pedirFechar(abas.filter((a) => a.id !== aba.id).map((a) => a.id));
    else if (id === 'fechar-todas') pedirFechar(abas.map((a) => a.id));
    // O caminho absoluto é montado e copiado pelo principal (D-050, D-152): daqui só sai o relativo. A recusa dele já vira
    // aviso publicado por ele; aqui só o canal que rejeita.
    else if (id === 'copiar' || id === 'copiar-relativo')
      void window.mimic.arvore.copiarCaminho({ ...arquivo, forma: id === 'copiar' ? 'absoluto' : 'relativo' }).catch(() => loja.avisarErro(falhaAoCopiarCaminho(motivoDe('INESPERADO'))));
  };

  /** Menu de contexto do editor (R-03.3). A área de transferência é a do principal, como no terminal (D-163). */
  const escolherNoMenuDoEditor = async (id: string) => {
    setMenuDoEditor(null);
    const view = vista.current;
    if (!view) return;
    // Os itens da inteligência (R-15.21): o mesmo caminho das teclas.
    const acoes = gerenteDeLinguagem().acoes;
    const daInteligencia: Record<string, () => boolean> = {
      'ir-definicao': () => acoes.navegar(view, 'textDocument/definition'),
      'ir-tipo': () => acoes.navegar(view, 'textDocument/typeDefinition'),
      'ir-implementacao': () => acoes.navegar(view, 'textDocument/implementation'),
      referencias: () => acoes.referencias(view),
      renomear: () => acoes.renomear(view),
      corrigir: () => acoes.corrigir(view, 'quickfix'),
      organizar: () => acoes.corrigir(view, 'source.organizeImports'),
      formatar: () => acoes.formatar(view),
    };
    const daInteligenciaAcao = daInteligencia[id];
    if (daInteligenciaAcao) {
      daInteligenciaAcao();
      return;
    }
    const selecionado = view.state.selection.ranges
      .filter((faixa) => !faixa.empty)
      .map((faixa) => view.state.sliceDoc(faixa.from, faixa.to))
      .join('\n');
    if (id === 'selecionar-tudo') selectAll(view);
    else if (id === 'copiar' || id === 'recortar') {
      if (selecionado === '') return;
      const copiou = await copiar(selecionado);
      if (copiou && id === 'recortar' && !view.state.readOnly) view.dispatch(view.state.replaceSelection(''), { userEvent: 'delete.cut', scrollIntoView: true });
    } else if (id === 'colar' && !view.state.readOnly) {
      const lido = await window.mimic.areaDeTransferencia.ler({}).catch(() => null);
      if (!lido?.ok) loja.avisarErro(falhaAoColarNoEditor(motivoDoCodigo(lido?.erro.codigo ?? 'INESPERADO')));
      else if (lido.valor.texto !== '') view.dispatch(view.state.replaceSelection(lido.valor.texto), { userEvent: 'input.paste', scrollIntoView: true });
    }
  };

  const aoPedirMenuDoEditor = (evento: MouseEvent<HTMLDivElement>) => {
    if (!(evento.target instanceof Element) || !evento.target.closest('.cm-editor')) return;
    evento.preventDefault();
    setMenuDoEditor({ x: evento.clientX, y: evento.clientY });
  };

  // Com a barra de localizar aberta e o foco no texto: Esc fecha a barra e Alt+C alterna as maiúsculas (R-04.1, R-04.4).
  const aoTeclarNoCorpo = (evento: KeyboardEvent<HTMLDivElement>) => {
    const view = vista.current;
    if (!view || !localizar?.aberta || evento.defaultPrevented) return;
    if (evento.key === 'Escape' && !evento.ctrlKey && !evento.altKey && !evento.shiftKey) fecharBarraDeLocalizar();
    else if (evento.code === 'KeyC' && evento.altKey && !evento.ctrlKey && !evento.shiftKey && !evento.getModifierState('AltGraph')) diferenciarMaiusculas(view, !localizar.sensivel);
    else return;
    evento.preventDefault();
  };

  // A recusa do principal já vira aviso publicado por ele (como no menu da árvore); aqui só o canal que rejeita.
  const mostrarNoExplorer = (aba: AbaDoEditor) =>
    void window.mimic.arvore
      .mostrarNoExplorer({ projetoId: aba.projetoId, pastaId: aba.pastaId, relativo: aba.relativo })
      .catch(() => loja.avisarErro(falhaAoMostrarNoExplorer(motivoDe('INESPERADO'))));

  // A faixa da aba, uma por vez, da mais grave para a menos: arquivo apagado (R-03.9), conflito e quem manteve a versão
  // (R-03.8), alteração externa desfeita (R-03.8), falha ao salvar (R-03.10) e somente leitura (R-03.5).
  let faixa: Faixa | null = null;
  // R-15.14: a aba de uma biblioteca do Mimic tem só a faixa dela (não tem arquivo do projeto para recarregar nem gravar).
  if (ativa && abaDeBiblioteca(ativa)) faixa = { tipo: 'somente-leitura', texto: faixaDeSomenteLeitura('biblioteca'), acoes: [] };
  else if (ativa && !abaSemArquivo(ativa)) {
    const recarregar = { id: 'recarregar', rotulo: RECARREGAR_DO_DISCO, fazer: () => void armazem.recarregar(ativa.id) };
    if (ativa.apagada)
      faixa = {
        tipo: 'apagado',
        texto: ARQUIVO_APAGADO_NO_DISCO,
        acoes: [
          // O botão já diz o que faz: recria sem a pergunta de Ctrl+S. Aba sem editor (binária) não tem texto para recriar.
          ...(ativa.tipo === 'texto' && ativa.somenteLeitura === null ? [{ id: 'recriar', rotulo: SALVAR_PARA_RECRIAR, fazer: () => gravar(ativa, 'recriar') }] : []),
          // Pelo mesmo caminho do "×": aba com texto não salvo ainda pergunta antes de fechar.
          { id: 'fechar-aba', rotulo: FECHAR_ABA, fazer: () => pedirFechar([ativa.id]) },
        ],
      };
    else if (ativa.conflito && ativa.manteve) faixa = { tipo: 'manteve', texto: MANTEVE_A_SUA_VERSAO, acoes: [recarregar] };
    else if (ativa.conflito)
      faixa = { tipo: 'conflito', texto: ARQUIVO_MUDOU_NO_DISCO, acoes: [recarregar, { id: 'manter', rotulo: MANTER_MINHA_VERSAO, fazer: () => armazem.manterMinhaVersao(ativa.id) }] };
    else if (ativa.desfezExterna) faixa = { tipo: 'desfez', texto: DESFEZ_ALTERACAO_EXTERNA, acoes: [] };
    // R-13.2: o texto veio de uma cópia de recuperação e ainda não foi ao arquivo (o salvamento automático não o grava).
    else if (ativa.recuperada && ativa.falha === null) faixa = { tipo: 'recuperada', texto: TEXTO_RECUPERADO, acoes: [] };
    else if (ativa.falha !== null)
      faixa = { tipo: 'falha', texto: falhaAoSalvarArquivo(ativa.nome, motivoDe(ativa.falha)), acoes: [{ id: 'tentar-de-novo', rotulo: TENTAR_DE_NOVO, fazer: () => salvar(ativa) }] };
    else if (ativa.somenteLeitura !== null) faixa = { tipo: 'somente-leitura', texto: faixaDeSomenteLeitura(ativa.somenteLeitura), acoes: [] };
  }

  return (
    <div className="editor">
      {abas.length > 0 && (
        <AbasDoEditor
          abas={abas}
          ativaId={ativaId}
          aoAtivar={ativar}
          aoFechar={(aba) => pedirFechar([aba.id])}
          aoPedirMenu={(aba, ancora, ponto) => setMenuDaAba({ aba, ancora, ponto })}
          acoes={
            // R-11.1: o botão à direita da barra de abas, só na aba de Markdown; o rótulo diz para onde ele leva (mockup).
            comPrevia && (
              <button type="button" className="botao abas-do-editor__acao" data-acao="alternar-previa" data-foco="alternar-previa" data-previa={emPrevia || undefined} aria-keyshortcuts="Control+Shift+M" onClick={() => alternarPrevia(ativa.id)}>
                {emPrevia ? VER_CODIGO : VER_VISUALIZACAO}
                <kbd className="atalho">{ATALHO_DA_VISUALIZACAO}</kbd>
              </button>
            )
          }
        />
      )}
      {/* A região `status` fica sempre no DOM, vazia sem faixa, para o leitor de tela anunciar quando ela aparece. */}
      <div role="status" className="editor__faixas">
        {faixa && (
          // A chave refaz a faixa a cada tentativa de editar a aba somente leitura: o destaque dela toca de novo (R-03.5).
          <div key={tentativas} className={tentativas > 0 && faixa.tipo === 'somente-leitura' ? 'faixa-do-editor faixa-do-editor--destacada' : 'faixa-do-editor'} data-faixa={faixa.tipo}>
            <span className="faixa-do-editor__marca" aria-hidden="true">
              !
            </span>
            <span className="faixa-do-editor__texto">{faixa.texto}</span>
            {faixa.acoes.length > 0 && (
              <span className="faixa-do-editor__acoes">
                {faixa.acoes.map((acao) => (
                  <button key={acao.id} type="button" className="botao" data-acao={acao.id} onClick={acao.fazer}>
                    {acao.rotulo}
                  </button>
                ))}
              </span>
            )}
          </div>
        )}
      </div>
      {ativa === null ? (
        // Sem aba (R-03.12): a orientação com os atalhos principais, só texto. Focável para o editor ser uma região de F6.
        <div className="editor-vazio" role="group" tabIndex={0} aria-label={VISAO_EDITOR} data-foco="editor" data-foco-inicial>
          <ul className="editor-vazio__dicas">
            {DICAS_DO_EDITOR.map(({ acao, atalho }) => (
              <li key={atalho} className="editor-vazio__dica">
                <span>{acao}</span>
                <kbd className="atalho">{atalho}</kbd>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="editor__corpo" role="tabpanel" aria-labelledby={idDaAbaDoEditor(ativa.id)} onContextMenu={aoPedirMenuDoEditor} onKeyDown={aoTeclarNoCorpo} onBlur={aoPerderFoco}>
          {ativa.tipo === 'configuracoes' ? (
            // A aba especial das configurações do Mimic (R-08.5): sem arquivo e sem editor.
            <PainelDeConfiguracoes />
          ) : ativa.tipo === 'problemas' ? (
            // A lista "Problemas" do projeto (R-15.2, R-15.16): sem arquivo e sem editor.
            <ListaDeProblemas projetoId={projeto.id} />
          ) : ativa.tipo === 'referencias' ? (
            // A lista "Referências de <símbolo>" do projeto (R-15.19): sem arquivo e sem editor.
            <ListaDeReferencias projetoId={projeto.id} />
          ) : texto === null ? (
            // Arquivo binário, ou que passou do limite numa recarga (R-03.5): a aba existe, sem editor, com a ação de mostrar o arquivo.
            <div className="editor-vazio">
              <p className="editor-vazio__mensagem">{ativa.naoExibivel === 'grande-demais' ? ARQUIVO_GRANDE_DEMAIS : ARQUIVO_BINARIO}</p>
              <button type="button" className="botao" data-foco="mostrar-no-explorer" data-foco-inicial onClick={() => mostrarNoExplorer(ativa)}>
                {MOSTRAR_NO_EXPLORER}
              </button>
            </div>
          ) : emPrevia ? (
            // R-11.2: a visualização no lugar do código, somente leitura; localizar e ir para linha não existem nela (R-04.6).
            <Previa key={texto.id} aba={texto} projeto={projeto} />
          ) : (
            <>
              <EditorDeCodigo abaId={texto.id} vista={vista} aoTentarEditar={() => setTentativas((n) => n + 1)} />
              {indoParaLinha ? (
                <BarraIrParaLinha
                  linhas={armazem.estadoDe(texto.id)?.doc.lines ?? 1}
                  aoFechar={() => setIndoParaLinha(false)}
                  aoIr={(linha) => {
                    setIndoParaLinha(false);
                    const view = vista.current;
                    if (!view) return;
                    view.dispatch({ selection: { anchor: view.state.doc.line(linha).from }, scrollIntoView: true });
                    view.focus();
                  }}
                />
              ) : (
                localizar?.aberta && (
                  <BarraDeLocalizar
                    ref={campoDeLocalizar}
                    estado={localizar}
                    aoMudarConsulta={(consulta) => vista.current && mudarConsulta(vista.current, consulta)}
                    aoDiferenciar={(ligado) => vista.current && diferenciarMaiusculas(vista.current, ligado)}
                    aoIr={(sentido) => vista.current && irParaOcorrencia(vista.current, sentido)}
                    aoFechar={fecharBarraDeLocalizar}
                  />
                )
              )}
            </>
          )}
        </div>
      )}
      <span className="editor__anuncio" aria-live="polite" data-parte="anuncio-do-editor">
        {anuncio}
      </span>
      <PonteDaInteligencia />
      {menuDaAba && (
        <Menu rotulo={MENU_DA_ABA} itens={abaSemArquivo(menuDaAba.aba) ? ITENS_DO_MENU_SEM_ARQUIVO : ITENS_DO_MENU_DA_ABA} ancora={menuDaAba.ancora} ponto={menuDaAba.ponto} aoEscolher={escolherNoMenuDaAba} aoFechar={() => setMenuDaAba(null)} />
      )}
      {menuDoEditor && vista.current && (
        <Menu
          rotulo={MENU_DO_EDITOR}
          itens={[...(texto !== null && texto.somenteLeitura !== null ? SO_COPIAR : RECORTAR_E_COLAR), ...(texto !== null ? itensDaInteligencia(texto.id) : [])]}
          ancora={vista.current.contentDOM}
          ponto={menuDoEditor}
          aoEscolher={(id) => void escolherNoMenuDoEditor(id)}
          aoFechar={() => setMenuDoEditor(null)}
        />
      )}
      {confirmacao && (
        <Dialogo
          titulo={confirmacao.tipo === 'recriar' ? RECRIAR_ARQUIVO_APAGADO : SOBRESCREVER_COM_A_SUA_VERSAO}
          focoInicial={botaoConfirmar}
          devolverFocoA={() => confirmacao.origem}
          aoFechar={() => setConfirmacao(null)}
        >
          <div className="dialogo__acoes">
            {/* O foco começa em "Cancelar": Enter por engano não sobrescreve nem recria nada. */}
            <button ref={botaoConfirmar} type="button" className="botao" data-acao="cancelar" onClick={() => setConfirmacao(null)}>
              {CANCELAR}
            </button>
            <button type="button" className="botao botao--primario" data-acao={confirmacao.tipo} onClick={confirmar}>
              {confirmacao.tipo === 'recriar' ? RECRIAR : SOBRESCREVER}
            </button>
          </div>
        </Dialogo>
      )}
      {fechamento && (
        <Dialogo titulo={salvarAntesDeFechar(fechamento.nome)} focoInicial={botaoSalvar} devolverFocoA={() => fechamento.origem} aoFechar={() => void responderFechamento('cancelar')}>
          {/* R-14.6: a forma curta mostra o nome do arquivo (no título) e o motivo de a aba não ter sido gravada. */}
          <p className="dialogo__motivo" data-parte="motivo-do-fechamento">
            {arquivoPendente(fechamento.nome, fechamento.motivo)}
          </p>
          <div className="dialogo__acoes">
            <button type="button" className="botao" data-acao="cancelar" onClick={() => void responderFechamento('cancelar')}>
              {CANCELAR}
            </button>
            <button type="button" className="botao" data-acao="nao-salvar" onClick={() => void responderFechamento('nao-salvar')}>
              {NAO_SALVAR}
            </button>
            <button ref={botaoSalvar} type="button" className="botao botao--primario" data-acao="salvar" onClick={() => void responderFechamento('salvar')}>
              {SALVAR}
            </button>
          </div>
        </Dialogo>
      )}
    </div>
  );
}
