// As ações da inteligência de linguagem da fatia 14 (R-15.2, R-15.12, R-15.14, R-15.19 a R-15.21): ir para definição, para o
// tipo e para a implementação (F12, Ctrl+clique, Ctrl+F12), localizar referências (Shift+F12), renomear (F2), correções
// rápidas (Ctrl+ponto, e a lâmpada na margem), organizar importações (Shift+Alt+O), formatar (Shift+Alt+F), voltar e avançar
// (Alt+seta). São do Mimic, não das extensões do `@codemirror/lsp-client`: estas aplicariam a edição direto no editor da tela e
// pulariam em silêncio os arquivos sem editor (D-085), e a navegação do pacote não conhece a pasta das bibliotecas.
//
// O que vem do servidor já chega conferido pelo principal: destinos traduzidos (`mimic-doc://`, `mimic-lib://`, `mimic-fora:`)
// e edições pelo aplicador do principal. Texto de servidor (títulos de correção, trechos) entra na tela só como texto.
import { forEachDiagnostic } from '@codemirror/lint';
import { realceDoCtrl } from './realce-do-ctrl';
import { Prec, RangeSet, StateEffect, StateField, type EditorState, type Extension } from '@codemirror/state';
import { EditorView, gutter, GutterMarker, keymap, showTooltip, type Tooltip } from '@codemirror/view';
import {
  caminhoForaDoProjeto,
  ENDERECO_FORA_DO_PROJETO,
  ERRO_USA_PRETTIER,
  lerEnderecoDaBiblioteca,
  lerEnderecoDoDocumento,
  type CorrecaoDoProtocolo,
  type EdicaoDoPlano,
  type EstadoDoServidor,
  type LocalDoProtocolo,
  type PlanoDeEdicao,
} from '../../compartilhado/linguagem/contrato';
import {
  ABA_SOMENTE_LEITURA,
  APLICAR,
  aplicarEmArquivos,
  BUSCANDO_REFERENCIAS,
  DEFINICAO_FORA_DO_PROJETO,
  definicaoForaDoProjeto,
  ELEMENTO_NAO_RENOMEAVEL,
  FALHA_AO_ABRIR_BIBLIOTECA,
  inteligenciaNaoPronta,
  INDEXANDO_O_PROJETO,
  INTELIGENCIA_NAO_RESPONDEU,
  LAMPADA_DE_CORRECOES,
  nadaAlterado,
  NENHUMA_CORRECAO,
  NENHUMA_DEFINICAO,
  NENHUMA_IMPORTACAO_A_ORGANIZAR,
  NENHUMA_REFERENCIA,
  NOVO_NOME,
  referenciasDe,
  RENOMEANDO,
  RENOMEAR,
  renomearEmArquivos,
  renomearGrandeDemais,
  resultadoDaGravacao,
  SEM_INTELIGENCIA_NO_ARQUIVO,
  semFormatador,
  USA_PRETTIER,
} from '../../compartilhado/textos';
import type { EstadoDoEditor } from '../editor/estado-do-editor';
import { nomeDaLinguagem } from '../editor/linguagens';
import { configuracoesDoMimic } from '../estado/configuracoes';
import { aplicarPlano, destinosDoPlano, gravarAlteradas, MAXIMO_DE_ARQUIVOS_DO_APLICADOR, mudancasDe, recusasDoPlano, type DestinoDoPlano } from './aplicador-de-edicoes';
import type { ClienteDoProjeto } from './cliente-do-projeto';
import type { LojaDaLinguagem, ReferenciaListada } from './estado-da-linguagem';
import { A_CAMINHO, esperarIndexacao, type Espera } from './esperar-indexacao';
import { avisar } from './teclas-da-inteligencia';

/** Um ponto para levar o cursor: linha e coluna a partir de 0, como o protocolo. */
export interface Ponto {
  linha: number;
  coluna: number;
}

/** O que só a casca React sabe fazer (avisos, abrir arquivo pelo caminho normal, diálogo, menu); quem liga é `AreaDoEditor`. */
export interface PonteDaInterface {
  avisar(texto: string): void;
  avisarErro(texto: string): void;
  /** Abre (ou ativa) o arquivo do projeto pelo caminho normal de abrir e põe o cursor no ponto. */
  abrirNoPonto(projetoId: string, pastaId: string, relativo: string, ponto: Ponto): Promise<void>;
  /** Mostra uma aba que já está no armazém (biblioteca, a lista de referências), com o cursor no ponto se houver. */
  mostrarAba(projetoId: string, abaId: string, ponto?: Ponto): void;
  /** O diálogo de R-15.12: `titulo` pergunta, `destinos` são os arquivos; resolve `true` para aplicar. */
  confirmar(pedido: { titulo: string; rotulo: string; destinos: readonly DestinoDoPlano[] }): Promise<boolean>;
  /** O menu de correções no ponto da tela; resolve o id escolhido ou `null`. */
  escolher(itens: readonly { id: string; rotulo: string }[], ponto: { x: number; y: number }): Promise<string | null>;
}

/** A aba de texto com inteligência que o editor mostra: o que as ações precisam dela. */
export interface AbaComInteligencia {
  abaId: string;
  uri: string;
  projetoId: string;
  /** O id de linguagem do protocolo. */
  linguagem: string;
}

export interface ContextoDasAcoes {
  armazem(): EstadoDoEditor | null;
  /** A aba da tela, se tem inteligência. */
  abaNaTela(): AbaComInteligencia | null;
  cliente(projetoId: string): ClienteDoProjeto | undefined;
  /** O estado dos servidores da linguagem no projeto para os pedidos (`estadoParaPedidos`, D-257); `null` se não chegou. */
  estado(projetoId: string, linguagem: string): EstadoDoServidor | null;
  loja: LojaDaLinguagem;
  ponte(): PonteDaInterface | null;
}

export type TipoDeNavegacao = 'textDocument/definition' | 'textDocument/typeDefinition' | 'textDocument/implementation';

export interface AcoesDaInteligencia {
  /** A extensão do editor: teclas, Ctrl+clique, a lâmpada, o campo de renomear. */
  readonly extensao: Extension;
  navegar(view: EditorView, tipo: TipoDeNavegacao, pos?: number): boolean;
  referencias(view: EditorView): boolean;
  renomear(view: EditorView): boolean;
  corrigir(view: EditorView, tipo: 'quickfix' | 'source.organizeImports', tela?: { x: number; y: number }): boolean;
  formatar(view: EditorView): boolean;
  voltar(): boolean;
  avancar(): boolean;
  /**
   * Por que as ações não valem na aba agora (o menu de contexto mostra o item desabilitado com o motivo, R-15.21); `null` se
   * valem. `edicao`: a ação muda o texto (renomear, correções, formatar), e aba somente leitura não tem.
   */
  motivoDeIndisponivel(abaId: string, edicao: boolean): string | null;
  /** Leva a um local de uma lista de referências (clique na aba "Referências"). */
  irParaLocal(projetoId: string, uri: string, ponto: Ponto): void;
}

const ehObjeto = (valor: unknown): valor is Record<string, unknown> => valor !== null && typeof valor === 'object' && !Array.isArray(valor);

/** Posição do texto para a do protocolo. */
function posicaoDe(texto: EditorState['doc'], pos: number): { line: number; character: number } {
  const linha = texto.lineAt(pos);
  return { line: linha.number - 1, character: pos - linha.from };
}

function deslocamento(texto: EditorState['doc'], posicao: { line: number; character: number }): number {
  if (posicao.line >= texto.lines) return texto.length;
  const linha = texto.line(posicao.line + 1);
  return Math.min(linha.from + posicao.character, linha.to);
}

/** O campo de renomear junto ao símbolo (R-15.19): Enter confirma, Esc cancela, perder o foco cancela. */
interface CampoDeRenomear {
  pos: number;
  valor: string;
  confirmar(novo: string): void;
}
const abrirCampo = StateEffect.define<CampoDeRenomear | null>();
const campoDeRenomear = StateField.define<Tooltip | null>({
  create: () => null,
  update(atual, transacao) {
    for (const efeito of transacao.effects) {
      if (!efeito.is(abrirCampo)) continue;
      const campo = efeito.value;
      if (campo === null) return null;
      return {
        pos: campo.pos,
        above: true,
        create(view) {
          const dom = document.createElement('div');
          dom.className = 'cm-campo-de-renomear';
          const entrada = document.createElement('input');
          entrada.type = 'text';
          entrada.className = 'cm-campo-de-renomear__entrada';
          entrada.value = campo.valor;
          entrada.setAttribute('aria-label', NOVO_NOME);
          entrada.spellcheck = false;
          let fechado = false;
          const fechar = (devolverFoco: boolean): void => {
            if (fechado) return;
            fechado = true;
            view.dispatch({ effects: abrirCampo.of(null) });
            if (devolverFoco) view.focus();
          };
          entrada.addEventListener('keydown', (evento) => {
            if (evento.key === 'Enter') {
              evento.preventDefault();
              const novo = entrada.value.trim();
              fechar(true);
              campo.confirmar(novo);
            } else if (evento.key === 'Escape') {
              evento.preventDefault();
              evento.stopPropagation();
              fechar(true);
            }
          });
          entrada.addEventListener('blur', () => fechar(false));
          dom.append(entrada);
          return {
            dom,
            mount() {
              entrada.focus();
              entrada.select();
            },
          };
        },
      };
    }
    // Qualquer edição do texto fecha o campo: a faixa do nome não vale mais.
    return atual !== null && transacao.docChanged ? null : atual;
  },
  provide: (campo) => showTooltip.from(campo),
});

/** A lâmpada na margem da linha do cursor quando a linha tem problema (R-15.19); clicar abre as correções. */
class Lampada extends GutterMarker {
  override toDOM() {
    const dom = document.createElement('span');
    dom.className = 'cm-lampada';
    dom.setAttribute('role', 'button');
    dom.setAttribute('aria-label', LAMPADA_DE_CORRECOES);
    dom.title = LAMPADA_DE_CORRECOES;
    return dom;
  }
}
const LAMPADA = new Lampada();

function linhaComProblema(estado: EditorState): number | null {
  const linha = estado.doc.lineAt(estado.selection.main.head);
  let tem = false;
  forEachDiagnostic(estado, (_problema, de, ate) => {
    if (de <= linha.to && ate >= linha.from) tem = true;
  });
  return tem ? linha.from : null;
}

/** Histórico de navegação (Alt+Esquerda e Alt+Direita, CA-15.16): de onde se saiu a cada ida para definição. */
interface PontoDoHistorico {
  projetoId: string;
  abaId: string;
  pos: number;
}
const MAXIMO_DO_HISTORICO = 50;

export function criarAcoesDaInteligencia(ctx: ContextoDasAcoes): AcoesDaInteligencia {
  const atras: PontoDoHistorico[] = [];
  const adiante: PontoDoHistorico[] = [];
  /** O pedido longo em andamento (renomear, referências): Esc cancela (R-15.7). */
  let pendente: { cancelar(): void } | null = null;

  const nomeDaAba = (abaId: string): string => {
    const aba = ctx.armazem()?.aba(abaId);
    return aba ? nomeDaLinguagem(aba.linguagem) : '';
  };

  const motivoDeIndisponivel = (abaId: string, edicao: boolean): string | null => {
    const aba = ctx.armazem()?.aba(abaId);
    const daTela = ctx.abaNaTela();
    if (edicao && aba?.somenteLeitura != null) return ABA_SOMENTE_LEITURA;
    if (!aba || !daTela || daTela.abaId !== abaId) return SEM_INTELIGENCIA_NO_ARQUIVO;
    // D-273: indexando (ou a caminho) a ação vale: ela espera e roda sozinha.
    const estado = ctx.estado(daTela.projetoId, daTela.linguagem);
    return estado === 'pronto' || (estado !== null && A_CAMINHO.has(estado)) ? null : inteligenciaNaoPronta(nomeDaLinguagem(aba.linguagem));
  };

  /** A ação pedida com o servidor indexando (D-273): só uma por vez; Esc, outra ação ou mudar de lugar a cancela. */
  let espera: Espera | null = null;

  const esperarParaRepetir = (view: EditorView, aba: AbaComInteligencia, repetir: () => void): void => {
    const { doc, selection } = view.state;
    avisar(view, INDEXANDO_O_PROJETO);
    const esta = esperarIndexacao({
      estado: () => ctx.estado(aba.projetoId, aba.linguagem),
      assinar: (ouvinte) => ctx.loja.assinar(ouvinte),
      continuaValida: () => ctx.abaNaTela()?.abaId === aba.abaId && view.state.doc === doc && view.state.selection.eq(selection),
      aoFicarPronto: () => {
        if (espera === esta) espera = null;
        avisar(view, null);
        repetir();
      },
      aoDesistir: (motivo) => {
        if (espera === esta) espera = null;
        avisar(view, motivo === 'prazo' ? INTELIGENCIA_NAO_RESPONDEU : inteligenciaNaoPronta(nomeDaAba(aba.abaId)));
      },
    });
    espera = esta;
  };

  /** A aba da tela pronta para um pedido; senão o aviso junto do cursor e `null`. */
  const prontaPara = (view: EditorView, edicao: boolean, repetir: () => void): { aba: AbaComInteligencia; cliente: ClienteDoProjeto } | null => {
    const aba = ctx.abaNaTela();
    const cliente = aba ? ctx.cliente(aba.projetoId) : undefined;
    const motivo = aba ? motivoDeIndisponivel(aba.abaId, edicao) : SEM_INTELIGENCIA_NO_ARQUIVO;
    if (edicao && view.state.readOnly) return null;
    if (!aba || !cliente || motivo !== null) {
      avisar(view, motivo ?? SEM_INTELIGENCIA_NO_ARQUIVO);
      return null;
    }
    espera?.cancelar();
    espera = null;
    if (ctx.estado(aba.projetoId, aba.linguagem) !== 'pronto') {
      esperarParaRepetir(view, aba, repetir);
      return null;
    }
    return { aba, cliente };
  };

  const pedir = <T>(cliente: ClienteDoProjeto, metodo: string, params: Record<string, unknown>): Promise<T> => {
    cliente.sincronizar();
    return cliente.cliente.request<Record<string, unknown>, T>(metodo, params);
  };

  const lembrar = (aba: AbaComInteligencia, pos: number): void => {
    atras.push({ projetoId: aba.projetoId, abaId: aba.abaId, pos });
    if (atras.length > MAXIMO_DO_HISTORICO) atras.shift();
    adiante.length = 0;
  };

  const irParaLocal = (projetoId: string, uri: string, ponto: Ponto): void => {
    const ponte = ctx.ponte();
    const armazem = ctx.armazem();
    if (!ponte || !armazem) return;
    const documento = lerEnderecoDoDocumento(uri);
    if (documento !== null) {
      if (documento.projetoId === projetoId) void ponte.abrirNoPonto(projetoId, documento.pastaId, documento.relativo, ponto);
      return;
    }
    const biblioteca = lerEnderecoDaBiblioteca(uri);
    if (biblioteca !== null) {
      const cliente = ctx.cliente(projetoId);
      if (!cliente) return ponte.avisarErro(FALHA_AO_ABRIR_BIBLIOTECA);
      void pedir<{ texto?: unknown } | null>(cliente, 'mimic/biblioteca', { uri }).then(
        (resposta) => {
          if (!resposta || typeof resposta.texto !== 'string') return ponte.avisarErro(FALHA_AO_ABRIR_BIBLIOTECA);
          ponte.mostrarAba(projetoId, armazem.abrirBiblioteca(projetoId, biblioteca, resposta.texto), ponto);
        },
        () => ponte.avisarErro(FALHA_AO_ABRIR_BIBLIOTECA),
      );
      return;
    }
    // R-15.14: fora do projeto e das bibliotecas, só a mensagem com o caminho (quando o principal o mandou).
    const caminho = caminhoForaDoProjeto(uri);
    ponte.avisar(caminho ? definicaoForaDoProjeto(caminho) : DEFINICAO_FORA_DO_PROJETO);
  };

  /** A lista de locais como a aba "Referências" mostra (sem os de fora do projeto, que não abrem). */
  const listados = (locais: readonly LocalDoProtocolo[]): ReferenciaListada[] =>
    locais.flatMap((local) => {
      const arquivo = lerEnderecoDoDocumento(local.uri)?.relativo ?? lerEnderecoDaBiblioteca(local.uri);
      if (arquivo === null || arquivo === undefined) return [];
      return [{ uri: local.uri, arquivo, linha: local.range.start.line + 1, coluna: local.range.start.character + 1, trecho: typeof local.trecho === 'string' ? local.trecho : '' }];
    });

  const abrirLista = (aba: AbaComInteligencia, simbolo: string, itens: readonly ReferenciaListada[] | null): void => {
    const armazem = ctx.armazem();
    const ponte = ctx.ponte();
    const pastaId = lerEnderecoDoDocumento(aba.uri)?.pastaId;
    if (!armazem || !ponte || pastaId === undefined) return;
    ctx.loja.definirReferencias(aba.projetoId, { simbolo, itens });
    const abaId = armazem.abrirReferencias({ id: aba.projetoId, pastaId }, referenciasDe(simbolo));
    ponte.mostrarAba(aba.projetoId, abaId);
  };

  const palavraEm = (estado: EditorState, pos: number): string => {
    const palavra = estado.wordAt(pos);
    return palavra ? estado.sliceDoc(palavra.from, palavra.to) : '';
  };

  const navegar = (view: EditorView, tipo: TipoDeNavegacao, pos = view.state.selection.main.head): boolean => {
    const pronta = prontaPara(view, false, () => navegar(view, tipo, pos));
    if (!pronta) return true;
    const { aba, cliente } = pronta;
    const simbolo = palavraEm(view.state, pos);
    void pedir<LocalDoProtocolo[] | null>(cliente, tipo, { textDocument: { uri: aba.uri }, position: posicaoDe(view.state.doc, pos) }).then(
      (locais) => {
        const validos = (locais ?? []).filter((l) => ehObjeto(l) && typeof l.uri === 'string');
        if (validos.length === 0) return avisar(view, NENHUMA_DEFINICAO);
        lembrar(aba, pos);
        const unico = validos.length === 1 ? validos[0] : undefined;
        if (unico) return irParaLocal(aba.projetoId, unico.uri, { linha: unico.range.start.line, coluna: unico.range.start.character });
        // R-15.19: definições múltiplas abrem a aba "Referências de <símbolo>"; as de fora do projeto ficam de fora.
        const itens = listados(validos);
        if (itens.length === 0) return irParaLocal(aba.projetoId, validos[0]?.uri ?? ENDERECO_FORA_DO_PROJETO, { linha: 0, coluna: 0 });
        abrirLista(aba, simbolo, itens);
      },
      () => avisar(view, INTELIGENCIA_NAO_RESPONDEU),
    );
    return true;
  };

  const referencias = (view: EditorView): boolean => {
    const pronta = prontaPara(view, false, () => referencias(view));
    if (!pronta) return true;
    const { aba, cliente } = pronta;
    const pos = view.state.selection.main.head;
    const simbolo = palavraEm(view.state, pos);
    const params = { textDocument: { uri: aba.uri }, position: posicaoDe(view.state.doc, pos), context: { includeDeclaration: true } };
    let cancelado = false;
    pendente = {
      cancelar: () => {
        cancelado = true;
        cliente.cliente.cancelRequest(params);
      },
    };
    avisar(view, BUSCANDO_REFERENCIAS);
    void pedir<LocalDoProtocolo[] | null>(cliente, 'textDocument/references', params).then(
      (locais) => {
        pendente = null;
        if (cancelado) return;
        avisar(view, null);
        const itens = listados(locais ?? []);
        if (itens.length === 0) return avisar(view, NENHUMA_REFERENCIA);
        abrirLista(aba, simbolo, itens);
      },
      () => {
        pendente = null;
        if (!cancelado) avisar(view, INTELIGENCIA_NAO_RESPONDEU);
      },
    );
    return true;
  };

  /** Aplica um plano do aplicador: confere, pergunta se atinge mais de um arquivo, aplica nas abas e grava se o salvamento automático está ligado. */
  const aplicar = async (aba: AbaComInteligencia, plano: PlanoDeEdicao, opcoes: { titulo: (n: number) => string; rotulo: string; esperado?: string; evento: string }): Promise<void> => {
    const ponte = ctx.ponte();
    const armazem = ctx.armazem();
    if (!ponte || !armazem) return;
    if (plano.recusas.length > 0) return ponte.avisarErro(nadaAlterado(recusasDoPlano(plano)));
    if (plano.arquivos.length === 0) return;
    if (plano.arquivos.length > MAXIMO_DE_ARQUIVOS_DO_APLICADOR) return ponte.avisarErro(renomearGrandeDemais(plano.arquivos.length));
    const destinos = destinosDoPlano(armazem, aba.projetoId, plano);
    if (destinos === null) return ponte.avisarErro(nadaAlterado(recusasDoPlano({ arquivos: [], recusas: [{ motivo: 'fora-do-projeto', exibicao: '' }] })));
    // R-15.12: o diálogo aparece sempre que a alteração atinge mais de um arquivo.
    if (destinos.length > 1 && !(await ponte.confirmar({ titulo: opcoes.titulo(destinos.length), rotulo: opcoes.rotulo, destinos }))) return;
    const resultado = await aplicarPlano({ armazem, projetoId: aba.projetoId, plano, evento: opcoes.evento, ...(opcoes.esperado === undefined ? {} : { esperado: opcoes.esperado }) });
    if (resultado.tipo === 'recusado') return ponte.avisarErro(nadaAlterado(resultado.itens));
    const configuracoes = configuracoesDoMimic().obter();
    if (!configuracoes.carregado || !configuracoes.salvamentoAutomatico) return;
    const { gravados, falhas } = await gravarAlteradas(armazem, resultado.abas);
    if (falhas.length > 0) ponte.avisarErro(resultadoDaGravacao(gravados, falhas));
  };

  const renomear = (view: EditorView): boolean => {
    if (view.state.readOnly) return true;
    const pronta = prontaPara(view, true, () => renomear(view));
    if (!pronta) return true;
    const { aba, cliente } = pronta;
    const pos = view.state.selection.main.head;
    const posicao = posicaoDe(view.state.doc, pos);
    void pedir<unknown>(cliente, 'textDocument/prepareRename', { textDocument: { uri: aba.uri }, position: posicao }).then(
      (preparo) => {
        const estado = view.state;
        let de: number;
        let ate: number;
        let atual: string | null = null;
        if (ehObjeto(preparo) && preparo.defaultBehavior === true) {
          const palavra = estado.wordAt(pos);
          if (!palavra) return avisar(view, ELEMENTO_NAO_RENOMEAVEL);
          ({ from: de, to: ate } = palavra);
        } else if (ehObjeto(preparo)) {
          const faixa = (ehObjeto(preparo.range) ? preparo.range : preparo) as { start: { line: number; character: number }; end: { line: number; character: number } };
          if (!ehObjeto(faixa.start) || !ehObjeto(faixa.end)) return avisar(view, ELEMENTO_NAO_RENOMEAVEL);
          de = deslocamento(estado.doc, faixa.start);
          ate = deslocamento(estado.doc, faixa.end);
          if (typeof preparo.placeholder === 'string') atual = preparo.placeholder;
        } else return avisar(view, ELEMENTO_NAO_RENOMEAVEL);
        // Uma palavra-chave pode devolver a faixa do nome ao lado (`const x`): o cursor tem de estar no próprio nome.
        if (pos < de || pos > ate || de === ate) return avisar(view, ELEMENTO_NAO_RENOMEAVEL);
        const nome = estado.sliceDoc(de, ate);
        view.dispatch({
          effects: abrirCampo.of({
            pos: de,
            valor: atual ?? nome,
            // R-15.19: nome vazio ou igual não envia.
            confirmar: (novo) => {
              if (novo === '' || novo === (atual ?? nome)) return;
              enviarRenomear(view, aba, cliente, posicao, nome, novo);
            },
          }),
        });
      },
      () => avisar(view, INTELIGENCIA_NAO_RESPONDEU),
    );
    return true;
  };

  const enviarRenomear = (view: EditorView, aba: AbaComInteligencia, cliente: ClienteDoProjeto, posicao: { line: number; character: number }, nome: string, novo: string): void => {
    const params = { textDocument: { uri: aba.uri }, position: posicao, newName: novo };
    let cancelado = false;
    pendente = {
      cancelar: () => {
        cancelado = true;
        cliente.cliente.cancelRequest(params);
      },
    };
    avisar(view, RENOMEANDO);
    void pedir<PlanoDeEdicao | null>(cliente, 'textDocument/rename', params).then(
      (plano) => {
        pendente = null;
        if (cancelado) return;
        avisar(view, null);
        if (!plano || !Array.isArray(plano.arquivos)) return avisar(view, ELEMENTO_NAO_RENOMEAVEL);
        void aplicar(aba, plano, { titulo: (n) => renomearEmArquivos(nome, novo, n), rotulo: RENOMEAR, esperado: nome, evento: 'input.renomear' });
      },
      () => {
        pendente = null;
        if (!cancelado) avisar(view, INTELIGENCIA_NAO_RESPONDEU);
      },
    );
  };

  const corrigir = (view: EditorView, tipo: 'quickfix' | 'source.organizeImports', tela?: { x: number; y: number }): boolean => {
    if (view.state.readOnly) return true;
    const pronta = prontaPara(view, true, () => corrigir(view, tipo, tela));
    if (!pronta) return true;
    const { aba, cliente } = pronta;
    const { from, to } = view.state.selection.main;
    const doc = view.state.doc;
    const range = { start: posicaoDe(doc, from), end: posicaoDe(doc, to) };
    void pedir<CorrecaoDoProtocolo[] | null>(cliente, 'textDocument/codeAction', { textDocument: { uri: aba.uri }, range, context: { only: [tipo] } }).then(
      async (lista) => {
        const correcoes = (lista ?? []).filter((c) => ehObjeto(c) && typeof c.title === 'string' && ehObjeto(c.plano));
        if (tipo === 'source.organizeImports') {
          const organizar = correcoes.find((c) => c.plano.arquivos.length > 0 || c.plano.recusas.length > 0);
          if (!organizar) return avisar(view, NENHUMA_IMPORTACAO_A_ORGANIZAR);
          if (view.state.doc !== doc) return;
          return aplicar(aba, organizar.plano, { titulo: (n) => aplicarEmArquivos(organizar.title, n), rotulo: APLICAR, evento: 'input.organizar' });
        }
        if (correcoes.length === 0) return avisar(view, NENHUMA_CORRECAO);
        const ponte = ctx.ponte();
        if (!ponte) return;
        const coordenadas = tela ?? view.coordsAtPos(view.state.selection.main.head) ?? { left: 0, bottom: 0 };
        const ponto = 'x' in coordenadas ? coordenadas : { x: coordenadas.left, y: coordenadas.bottom };
        // Os títulos são texto do servidor: o menu os põe como texto (R-15.10, CA-D.17). A preferida vem primeiro.
        const ordenadas = [...correcoes].sort((a, b) => Number(b.isPreferred) - Number(a.isPreferred));
        const escolhida = await ponte.escolher(
          ordenadas.map((c, i) => ({ id: String(i), rotulo: c.title })),
          ponto,
        );
        const correcao = escolhida === null ? undefined : ordenadas[Number(escolhida)];
        // O texto mudou enquanto o menu estava aberto: as faixas da correção não valem mais.
        if (!correcao || view.state.doc !== doc) return;
        await aplicar(aba, correcao.plano, { titulo: (n) => aplicarEmArquivos(correcao.title, n), rotulo: APLICAR, evento: 'input.corrigir' });
      },
      () => avisar(view, INTELIGENCIA_NAO_RESPONDEU),
    );
    return true;
  };

  const formatar = (view: EditorView): boolean => {
    // CA-D.14: em aba somente leitura, nada.
    if (view.state.readOnly) return true;
    const daTela = ctx.abaNaTela();
    const abaId = ctx.armazem()?.abaNaTela() ?? null;
    if (!daTela) {
      if (abaId !== null) avisar(view, semFormatador(nomeDaAba(abaId)));
      return true;
    }
    const pronta = prontaPara(view, true, () => formatar(view));
    if (!pronta) return true;
    const { aba, cliente } = pronta;
    const indentacao = ctx.armazem()?.aba(aba.abaId)?.indentacao;
    const opcoes = indentacao?.tipo === 'tabulacao' ? { tabSize: view.state.tabSize, insertSpaces: false } : { tabSize: indentacao?.tipo === 'espacos' ? indentacao.n : 2, insertSpaces: true };
    cliente.sincronizar();
    const doc = view.state.doc;
    void cliente.cliente.request<Record<string, unknown>, EdicaoDoPlano[] | null>('textDocument/formatting', { textDocument: { uri: aba.uri }, options: opcoes }).then(
      (edicoes) => {
        if (edicoes === null) return avisar(view, semFormatador(nomeDaAba(aba.abaId)));
        // O texto mudou durante o pedido: a formatação era do texto de antes.
        if (view.state.doc !== doc || edicoes.length === 0) return;
        const mudancas = mudancasDe(doc, edicoes);
        // R-15.20: a formatação é um passo único de desfazer.
        if (mudancas) view.dispatch({ changes: mudancas, userEvent: 'input.formatar' });
      },
      (erro: unknown) => avisar(view, ehObjeto(erro) && erro.code === ERRO_USA_PRETTIER ? USA_PRETTIER : INTELIGENCIA_NAO_RESPONDEU),
    );
    return true;
  };

  /** Volta (ou avança) a um ponto do histórico: a aba ainda existe, e o cursor vai para a posição (presa ao texto de agora). */
  const andar = (de: PontoDoHistorico[], para: PontoDoHistorico[]): boolean => {
    const armazem = ctx.armazem();
    const ponte = ctx.ponte();
    const aba = ctx.abaNaTela();
    const abaIdAtual = armazem?.abaNaTela() ?? null;
    if (!armazem || !ponte) return false;
    while (de.length > 0) {
      const alvo = de.pop()!;
      const estado = armazem.estadoDe(alvo.abaId);
      if (!estado) continue;
      const atualEstado = abaIdAtual === null ? undefined : armazem.estadoDe(abaIdAtual);
      if (abaIdAtual !== null && atualEstado) para.push({ projetoId: aba?.projetoId ?? alvo.projetoId, abaId: abaIdAtual, pos: atualEstado.selection.main.head });
      const pos = Math.min(alvo.pos, estado.doc.length);
      ponte.mostrarAba(alvo.projetoId, alvo.abaId, { linha: estado.doc.lineAt(pos).number - 1, coluna: pos - estado.doc.lineAt(pos).from });
      return true;
    }
    return false;
  };

  const extensao: Extension = [
    campoDeRenomear,
    Prec.high(
      keymap.of([
        { key: 'F12', run: (view) => navegar(view, 'textDocument/definition'), preventDefault: true },
        { key: 'Mod-F12', run: (view) => navegar(view, 'textDocument/implementation'), preventDefault: true },
        { key: 'Shift-F12', run: referencias, preventDefault: true },
        { key: 'F2', run: renomear, preventDefault: true },
        { key: 'Mod-.', run: (view) => corrigir(view, 'quickfix'), preventDefault: true },
        { key: 'Shift-Alt-o', run: (view) => corrigir(view, 'source.organizeImports'), preventDefault: true },
        { key: 'Shift-Alt-f', run: formatar, preventDefault: true },
        // CA-15.16: só com histórico; sem ele, Alt+seta segue com o padrão do editor.
        { key: 'Alt-ArrowLeft', run: () => andar(atras, adiante) },
        { key: 'Alt-ArrowRight', run: () => andar(adiante, atras) },
      ]),
    ),
    // Esc com renomear ou referências em andamento: cancela (R-15.7), antes da ordem do Esc de D-225 (que só fecharia o aviso
    // "Renomeando…"); sem pedido, segue para ela.
    Prec.highest(
      keymap.of([
        {
          key: 'Escape',
          run: (view) => {
            if (espera) {
              espera.cancelar();
              espera = null;
              avisar(view, null);
              return true;
            }
            if (!pendente) return false;
            pendente.cancelar();
            pendente = null;
            avisar(view, null);
            return true;
          },
        },
      ]),
    ),
    // Ctrl+clique vai para a definição (R-15.2, CA-D.12), no lugar do cursor a mais do CodeMirror; com Ctrl apertado a
    // palavra sob o mouse fica sublinhada (D-268).
    realceDoCtrl,
    EditorView.domEventHandlers({
      mousedown(evento, view) {
        if (!evento.ctrlKey || evento.altKey || evento.shiftKey || evento.metaKey || evento.button !== 0) return false;
        const pos = view.posAtCoords({ x: evento.clientX, y: evento.clientY });
        if (pos === null) return false;
        evento.preventDefault();
        view.dispatch({ selection: { anchor: pos } });
        navegar(view, 'textDocument/definition', pos);
        return true;
      },
    }),
    gutter({
      class: 'cm-margem-das-correcoes',
      markers: (view) => {
        const linha = view.state.readOnly ? null : linhaComProblema(view.state);
        return linha === null ? RangeSet.empty : RangeSet.of([LAMPADA.range(linha)]);
      },
      lineMarkerChange: (atualizacao) => atualizacao.selectionSet || atualizacao.transactions.some((t) => t.effects.length > 0),
      domEventHandlers: {
        mousedown(view, _linha, evento) {
          const alvo = evento.target;
          if (!(alvo instanceof Element) || !alvo.classList.contains('cm-lampada') || !(evento instanceof MouseEvent)) return false;
          // A lâmpada só aparece na linha do cursor: as correções são as do ponto onde ele está.
          evento.preventDefault();
          corrigir(view, 'quickfix', { x: evento.clientX, y: evento.clientY });
          return true;
        },
      },
    }),
  ];

  return {
    extensao,
    navegar,
    referencias,
    renomear,
    corrigir,
    formatar,
    voltar: () => andar(atras, adiante),
    avancar: () => andar(adiante, atras),
    motivoDeIndisponivel,
    irParaLocal,
  };
}
