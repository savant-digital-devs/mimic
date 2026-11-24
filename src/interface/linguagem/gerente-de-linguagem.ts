// O gerente da inteligência de linguagem na interface (F-15; D-219): um só por página. Liga o armazém do editor aos clientes
// de linguagem (um por projeto, `cliente-do-projeto.ts`), recebe do principal as mensagens e o estado dos servidores, põe os
// problemas em cada aba e alimenta a loja que a barra de status lê (`estado-da-linguagem.ts`).
//
// Quem tem inteligência: a aba de texto editável cujo arquivo tem servidor (`linguagemDoProtocolo`). Aba somente leitura
// (tamanho, codificação, linha longa) não tem (R-15.11). O documento abre no intermediário quando a aba aparece no armazém e
// fecha quando ela some; trocar de aba não fecha nada (D-175). A interface nunca manda caminho absoluto: o endereço é
// `mimic-doc://<projeto>/<pasta>/<relativo>` (R-15.15).
//
// Para uma fatia nova acrescentar recurso do cliente (definição, renomear, formatar, correções): a extensão entra em
// `extensoesDoCliente` e o pedido na lista do intermediário (`PEDIDOS_DE_DOCUMENTO`). Ver planos/12-inteligencia-contrato.md.
import { acceptCompletion, autocompletion } from '@codemirror/autocomplete';
import { hoverTooltips, type LSPClient, type LSPClientExtension } from '@codemirror/lsp-client';
import { lintGutter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { Prec, type Extension, type Text } from '@codemirror/state';
import { EditorView, keymap, ViewPlugin } from '@codemirror/view';
import type { ApiMimic } from '../../compartilhado/canais';
import { enderecoDoDocumento, estadoParaPedidos, linguagemDoProtocolo } from '../../compartilhado/linguagem/contrato';
import type { EstadoDoEditor } from '../editor/estado-do-editor';
import { criarAcoesDaInteligencia, type AcoesDaInteligencia, type PonteDaInterface } from './acoes-da-inteligencia';
import { aparenciaDaInteligencia } from './aparencia';
import { criarClienteDoProjeto, mudancasDesde, type ClienteDoProjeto, type FonteDasAbas } from './cliente-do-projeto';
import { criarLojaDaLinguagem, servidoresDaLinguagem, type LojaDaLinguagem, type ProblemaListado } from './estado-da-linguagem';
import { htmlSeguro } from './html-seguro';
import { sugestoesComImportacao } from './importacao-automatica';
import { teclasDaInteligencia } from './teclas-da-inteligencia';
import { traduzirMensagem } from './traducao-de-erros';
import { mandarAoKaiser } from '../kaiser/conversas';
import { sugestoesNoEditor } from '../kaiser/analise-do-arquivo';

/** R-15.18: a informação ao passar o mouse abre depois de 400 ms. */
const ESPERA_DA_INFORMACAO_MS = 400;
/** Depois da última tecla, o texto vai ao intermediário neste tempo (os pedidos sincronizam antes, sem esperar). */
const ESPERA_DA_SINCRONIZACAO_MS = 300;
const MAXIMO_DE_PROBLEMAS_POR_ABA = 1_000;

type Arquivo = { projetoId: string; pastaId: string; relativo: string };

interface Posicao {
  line: number;
  character: number;
}
interface ProblemaDoProtocolo {
  range: { start: Posicao; end: Posicao };
  severity?: number;
  message: string;
  source?: string;
}

/** Posição do protocolo (linha e unidade UTF-16) para posição no texto, presa ao fim da linha e do texto. */
function deslocamento(texto: Text, posicao: Posicao): number {
  if (posicao.line >= texto.lines) return texto.length;
  const linha = texto.line(posicao.line + 1);
  return Math.min(linha.from + posicao.character, linha.to);
}

const GRAVIDADES = { 1: 'error', 2: 'warning', 3: 'info', 4: 'hint' } as const;

/** D-269: o corpo do balão do problema: a tradução, o original (menor) e o botão do Kaiser. Só texto, nunca HTML. */
function mensagemDoProblema(traduzida: string | null, original: string, explicar: (() => void) | null): Node {
  const caixa = document.createElement('div');
  caixa.className = 'cm-problema';
  const principal = document.createElement('div');
  principal.className = 'cm-problema__texto';
  principal.textContent = traduzida ?? original;
  caixa.append(principal);
  if (traduzida) {
    const ingles = document.createElement('div');
    ingles.className = 'cm-problema__original';
    ingles.textContent = original;
    caixa.append(ingles);
  }
  if (explicar) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'cm-problema__kaiser';
    botao.textContent = 'Explicar e corrigir com o Kaiser';
    botao.addEventListener('mousedown', (e) => e.preventDefault());
    botao.addEventListener('click', explicar);
    caixa.append(botao);
  }
  return caixa;
}

export interface GerenteDeLinguagem {
  readonly loja: LojaDaLinguagem;
  /** A extensão do `EditorState` de uma aba (chamada pela fábrica do armazém); vazia sem inteligência. */
  extensao(opcoes: { arquivo: Arquivo; nome: string; somenteLeitura: boolean }): Extension;
  /** Liga o armazém do editor: a partir daí as abas abrem e fecham no intermediário. */
  ligar(armazem: EstadoDoEditor): void;
  /** "Reiniciar" da lista de servidores (R-15.5). */
  reiniciar(projetoId: string, servidorId: string): void;
  /**
   * Pede o estado da inteligência do projeto se ele ainda não chegou: a barra mostra "Modo restrito" (R-15.6) mesmo antes da
   * primeira aba com inteligência, e o pedido não inicia nenhum servidor.
   */
  conhecer(projetoId: string): void;
  /** Clique num item da lista "Problemas" (R-15.2): ativa a aba e põe o cursor na linha e coluna (a partir de 1). */
  irPara(projetoId: string, abaId: string, linha: number, coluna: number): void;
  /** As ações da fatia 14 (navegação, referências, renomear, correções, formatar), para o menu de contexto e as listas. */
  readonly acoes: AcoesDaInteligencia;
  /** A casca liga (e desliga, com `null`) o que só ela faz: avisos, abrir arquivo, diálogo e menu (`acoes-da-inteligencia.ts`). */
  ligarInterface(ponte: PonteDaInterface | null): void;
}

const GRAVIDADE_LISTADA = { error: 'erro', warning: 'aviso', info: 'informacao' } as const;

export function criarGerenteDeLinguagem(api: ApiMimic): GerenteDeLinguagem {
  const loja = criarLojaDaLinguagem();
  const clientes = new Map<string, ClienteDoProjeto>();
  /** As abas abertas no intermediário: o endereço, o projeto e o id de linguagem de cada uma. */
  const abertas = new Map<string, { uri: string; projetoId: string; linguagem: string; relativo: string }>();
  let armazem: EstadoDoEditor | null = null;
  let relogio: ReturnType<typeof setTimeout> | undefined;
  /** O editor único da área (D-175), enquanto ele mostra uma aba com inteligência; quem anota é `marcarVista`. */
  let vistaAtual: EditorView | null = null;
  /** Projetos com `linguagem.estado` pedido por `conhecer` e ainda sem resposta. */
  const pedidos = new Set<string>();

  const fonte: FonteDasAbas = {
    estadoDe: (abaId) => armazem?.estadoDe(abaId),
    // Só vale para a aba que o editor mostra agora.
    vistaDe: (abaId) => (armazem?.abaNaTela() === abaId ? vistaAtual : null),
  };

  /** Anota o editor quando ele passa a mostrar uma aba com inteligência e esquece quando o estado sai dele. */
  const marcarVista = ViewPlugin.define((view) => {
    vistaAtual = view;
    return {
      destroy() {
        if (vistaAtual === view) vistaAtual = null;
      },
    };
  });

  const clienteDe = (cliente: LSPClient): ClienteDoProjeto | undefined => [...clientes.values()].find((c) => c.cliente === cliente);

  /** Os problemas de um documento (R-15.16): sublinhados e marcas na aba, e a contagem da barra de status. */
  const aoReceberProblemas = (cliente: LSPClient, params: { uri?: unknown; version?: unknown; diagnostics?: unknown }): boolean => {
    const doProjeto = clienteDe(cliente);
    const documento = typeof params.uri === 'string' ? doProjeto?.documento(params.uri) : null;
    if (!doProjeto || !documento || !Array.isArray(params.diagnostics) || !armazem) return true;
    // De uma versão que já não é a do intermediário: os novos vêm logo atrás.
    if (typeof params.version === 'number' && params.version !== documento.version) return true;
    // A aba mudou desde a última sincronização: com as mudanças exatas, as posições acompanham; sem elas (recarga fora da
    // tela), estes são descartados e a sincronização traz os certos.
    const diferenca = mudancasDesde(documento, fonte);
    if (diferenca && !diferenca.exatas) {
      doProjeto.sincronizar();
      return true;
    }
    const problemas: Diagnostic[] = [];
    const dono = abertas.get(documento.abaId);
    let erros = 0;
    let avisos = 0;
    for (const item of (params.diagnostics as ProblemaDoProtocolo[]).slice(0, MAXIMO_DE_PROBLEMAS_POR_ABA)) {
      const gravidade = GRAVIDADES[(item.severity ?? 1) as 1 | 2 | 3 | 4] ?? 'error';
      if (gravidade === 'error') erros++;
      else if (gravidade === 'warning') avisos++;
      let de = deslocamento(documento.doc, item.range.start);
      let ate = deslocamento(documento.doc, item.range.end);
      if (diferenca) {
        de = diferenca.mudancas.mapPos(de, 1);
        ate = diferenca.mudancas.mapPos(ate, -1);
      }
      // O texto da mensagem é texto: o pacote de problemas o põe na tela como texto, nunca como HTML (R-15.10).
      // D-269: a mensagem traduzida (quando a tabela conhece), com o original embaixo e "Explicar com o Kaiser".
      const traduzida = traduzirMensagem(item.message);
      const linhaDoProblema = documento.doc.lineAt(Math.min(Math.min(de, ate), documento.doc.length)).number;
      problemas.push({
        from: Math.min(de, ate),
        to: Math.max(de, ate),
        severity: gravidade,
        message: traduzida ?? item.message,
        ...(item.source ? { source: item.source } : {}),
        renderMessage: () => mensagemDoProblema(traduzida, item.message, dono ? () => mandarAoKaiser(dono.projetoId, `Explique este erro da linha ${linhaDoProblema} e diga como corrigir: "${item.message.split('\n')[0]!.slice(0, 300)}"`, { relativo: dono.relativo, selecao: { inicio: linhaDoProblema, fim: linhaDoProblema } }) : null),
      });
    }
    const aba = abertas.get(documento.abaId);
    armazem.transacionar(documento.abaId, (estado) => setDiagnostics(estado, problemas));
    // Os itens da lista "Problemas" (R-15.16), com linha e coluna no texto atual da aba; dicas (gravidade 4) não entram.
    const texto = armazem.estadoDe(documento.abaId)?.doc ?? documento.doc;
    const itens: ProblemaListado[] = [];
    for (const problema of problemas) {
      if (problema.severity === 'hint') continue;
      const linha = texto.lineAt(Math.min(problema.from, texto.length));
      itens.push({ linha: linha.number, coluna: Math.min(problema.from, texto.length) - linha.from + 1, gravidade: GRAVIDADE_LISTADA[problema.severity], mensagem: problema.message, origem: problema.source ?? null });
    }
    if (aba) loja.definirAba(documento.abaId, aba.projetoId, aba.linguagem, { erros, avisos }, itens);
    return true;
  };

  /**
   * O estado dos servidores da aba que o editor mostra agora para os pedidos (D-257): é o que decide "Carregando sugestões…"
   * (R-15.17) e a retomada das sugestões (D-256).
   */
  const estadoDaAbaNaTela = () => {
    const abaId = armazem?.abaNaTela();
    const aba = abaId === null || abaId === undefined ? undefined : abertas.get(abaId);
    if (!aba) return null;
    return estadoParaPedidos(servidoresDaLinguagem(loja.obter(), aba.projetoId, aba.linguagem).map((s) => s.estado));
  };

  let ponte: PonteDaInterface | null = null;
  const acoes = criarAcoesDaInteligencia({
    armazem: () => armazem,
    abaNaTela: () => {
      const abaId = armazem?.abaNaTela();
      const aba = abaId === null || abaId === undefined ? undefined : abertas.get(abaId);
      return aba && abaId ? { abaId, uri: aba.uri, projetoId: aba.projetoId, linguagem: aba.linguagem } : null;
    },
    cliente: (projetoId) => clientes.get(projetoId),
    estado: (projetoId, linguagem) => estadoParaPedidos(servidoresDaLinguagem(loja.obter(), projetoId, linguagem).map((s) => s.estado)),
    loja,
    ponte: () => ponte,
  });

  /** A configuração do cliente, igual para todos os projetos. */
  const extensoesDoCliente: readonly (Extension | LSPClientExtension)[] = [
    // Extensões de editor vão numa lista: é como o cliente as separa das capacidades e dos tratadores de aviso.
    [
      // Primeiro: Ctrl+Espaço desta camada vence o do pacote de sugestões, na mesma precedência (R-15.17). Traz também o Esc
      // em ordem, Ctrl+K Ctrl+I, F8 e a ajuda de parâmetros com as teclas de R-06.8 e R-15.18.
      // D-256: com `assinarEstado`, as sugestões pedidas com o servidor carregando voltam sozinhas quando ele fica pronto.
      teclasDaInteligencia({ estadoDoServidor: estadoDaAbaNaTela, assinarEstado: (ouvinte) => loja.assinar(ouvinte) }),
      // A fonte de sugestões do pacote, com a importação automática ao aceitar (D-227).
      sugestoesComImportacao(),
      // R-15.17: no máximo 10 itens visíveis (o resto rola, `aparencia.ts`); Enter aceita, Esc fecha só a lista.
      autocompletion({ icons: true, maxRenderedOptions: 200 }),
      // R-15.17: Tab também aceita, só com a lista aberta; sem lista, Tab indenta (`extensoes.ts`).
      Prec.highest(keymap.of([{ key: 'Tab', run: acceptCompletion }])),
      hoverTooltips({ hoverTime: ESPERA_DA_INFORMACAO_MS }),
      lintGutter(),
      // Fatia 14: F12, Ctrl+clique, Shift+F12, F2, Ctrl+ponto, Shift+Alt+F, a lâmpada e Alt+seta (R-15.19 a R-15.21).
      acoes.extensao,
      aparenciaDaInteligencia,
      marcarVista,
    ],
    {
      clientCapabilities: { textDocument: { publishDiagnostics: { versionSupport: true } } },
      notificationHandlers: { 'textDocument/publishDiagnostics': aoReceberProblemas },
    },
  ];

  const clienteDoProjeto = (projetoId: string): ClienteDoProjeto => {
    let cliente = clientes.get(projetoId);
    if (!cliente) {
      cliente = criarClienteDoProjeto({ projetoId, porta: { enviar: (entrada) => api.linguagem.enviar(entrada) }, fonte, extensoes: extensoesDoCliente, sanitizar: htmlSeguro });
      clientes.set(projetoId, cliente);
      void api.linguagem.estado({ projetoId }).then((resposta) => {
        if (resposta.ok) loja.definirEstado(resposta.valor);
      });
    }
    return cliente;
  };

  const linguagemDaAba = (nome: string, somenteLeitura: boolean): string | null => (somenteLeitura ? null : linguagemDoProtocolo(nome));

  /** Confere as abas do armazém contra as abertas no intermediário: abre as novas, fecha as que saíram. */
  const conferirAbas = (): void => {
    if (!armazem) return;
    const vistas = new Set<string>();
    for (const { abas } of armazem.obter().porProjeto.values()) {
      for (const aba of abas) {
        const linguagem = aba.tipo === 'texto' ? linguagemDaAba(aba.nome, aba.somenteLeitura !== null) : null;
        const estado = linguagem === null ? undefined : armazem.estadoDe(aba.id);
        if (linguagem === null || !estado) continue;
        vistas.add(aba.id);
        if (abertas.has(aba.id)) continue;
        const uri = enderecoDoDocumento(aba.projetoId, aba.pastaId, aba.relativo);
        abertas.set(aba.id, { uri, projetoId: aba.projetoId, linguagem, relativo: aba.relativo });
        clienteDoProjeto(aba.projetoId).abrir({ uri, languageId: linguagem, abaId: aba.id, doc: estado.doc });
        loja.definirAba(aba.id, aba.projetoId, linguagem, { erros: 0, avisos: 0 });
      }
    }
    for (const [abaId, aberta] of [...abertas]) {
      if (vistas.has(abaId)) continue;
      abertas.delete(abaId);
      loja.esquecerAba(abaId);
      const cliente = clientes.get(aberta.projetoId);
      cliente?.fechar(aberta.uri);
      // Projeto sem aba com inteligência: o cliente acaba; a próxima aba começa uma conexão nova.
      if (cliente && cliente.documentos().length === 0) {
        cliente.encerrar();
        clientes.delete(aberta.projetoId);
      }
    }
  };

  const agendarSincronizacao = (): void => {
    if (relogio !== undefined) clearTimeout(relogio);
    relogio = setTimeout(() => {
      relogio = undefined;
      for (const cliente of clientes.values()) cliente.sincronizar();
    }, ESPERA_DA_SINCRONIZACAO_MS);
  };

  api.aoEvento.linguagem.mensagem(({ projetoId, mensagem }) => clientes.get(projetoId)?.receber(mensagem));
  api.aoEvento.linguagem.estadoMudou((estado) => loja.definirEstado(estado));

  return {
    loja,
    acoes,

    ligarInterface(nova) {
      ponte = nova;
    },

    extensao({ arquivo, nome, somenteLeitura }) {
      const linguagem = linguagemDaAba(nome, somenteLeitura);
      if (linguagem === null) return [];
      // D-270: as sugestões do Kaiser (Ctrl+Shift+A) desenhadas nas linhas da aba.
      return [clienteDoProjeto(arquivo.projetoId).extensao(enderecoDoDocumento(arquivo.projetoId, arquivo.pastaId, arquivo.relativo), linguagem), sugestoesNoEditor];
    },

    ligar(novo) {
      armazem = novo;
      novo.assinar(conferirAbas);
      // Toda transação passa por aqui (digitação, recarga do disco fora da tela): o texto vai ao intermediário depois de uma pausa.
      novo.assinarTexto(agendarSincronizacao);
      conferirAbas();
    },

    reiniciar(projetoId, servidorId) {
      void api.linguagem.reiniciar({ projetoId, servidor: servidorId });
    },

    conhecer(projetoId) {
      if (loja.obter().porProjeto.has(projetoId) || pedidos.has(projetoId)) return;
      pedidos.add(projetoId);
      void api.linguagem
        .estado({ projetoId })
        .then((resposta) => {
          if (resposta.ok && !loja.obter().porProjeto.has(projetoId)) loja.definirEstado(resposta.valor);
        })
        .catch(() => undefined)
        .finally(() => pedidos.delete(projetoId));
    },

    irPara(projetoId, abaId, linha, coluna) {
      if (!armazem) return;
      const alvo = armazem;
      alvo.ativar(projetoId, abaId);
      // Depois de a aba entrar no editor (o efeito de troca roda antes do próximo quadro): cursor no ponto, linha no meio.
      requestAnimationFrame(() => {
        const estado = alvo.estadoDe(abaId);
        if (!estado) return;
        const linhaDoTexto = estado.doc.line(Math.min(Math.max(1, linha), estado.doc.lines));
        const posicao = Math.min(linhaDoTexto.from + Math.max(0, coluna - 1), linhaDoTexto.to);
        alvo.transacionar(abaId, () => ({ selection: { anchor: posicao }, effects: EditorView.scrollIntoView(posicao, { y: 'center' }) }));
      });
    },
  };
}
