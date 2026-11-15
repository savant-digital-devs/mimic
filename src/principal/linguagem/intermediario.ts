// O intermediário da inteligência de linguagem (D-085 item 2, R-15.15, D-215): a camada do Mimic entre o cliente do editor,
// na interface, e os servidores de linguagem. Para o cliente ele é "o servidor" do projeto: responde ao `initialize`, guarda
// o texto de cada documento aberto, reparte cada pedido entre os servidores da linguagem do documento, junta as respostas e
// separa os problemas por origem. Para os servidores ele é "o editor": responde aos pedidos deles por lista fechada e
// recusa o que mexeria em arquivo ou abriria documento (R-15.12, R-15.14).
//
// Tudo o que vem da interface é não confiável: só métodos da lista, só endereços `mimic-doc://` do próprio projeto (conferidos
// pelo texto antes de virar `file://`), tamanho e taxa limitados. Tudo o que vem de servidor também: endereço que cai fora do
// projeto do documento que originou o pedido vira `mimic-fora:`, texto passa pelo perfil "externo" (R-15.10), e nada do que
// um servidor manda vai para o log. O conteúdo dos documentos nunca vai para o log.
import { TextDocument, type TextDocumentContentChangeEvent } from 'vscode-languageserver-textdocument';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import {
  LIMITE_DO_DOCUMENTO,
  lerEnderecoDoDocumento,
  enderecoDoDocumento,
  PRAZO_DO_PEDIDO_MS,
  type EstadoDaLinguagem,
} from '../../compartilhado/linguagem/contrato';
import { validarRelativo } from '../arquivos/confinar';
import { registrar } from '../log/log';
import { caminhoParaEndereco, enderecoParaCaminho, relativoDentroDe } from './enderecos';
import { ERRO_INTERNO, ERRO_METODO_INEXISTENTE, FalhaDoPedido } from './processo';
import type { InstanciaDeServidor, SupervisorDeServidores } from './supervisor';
import { respostaParaAInterface } from './resposta';
import { mensagemDeProblema } from './texto-externo';

/** Como as respostas de vários servidores viram uma: a primeira que não é nula, ou as listas de sugestões somadas. */
type Fusao = 'primeiro' | 'sugestoes';

interface PedidoDeDocumento {
  /** A capacidade que o servidor precisa ter declarado para receber o pedido. */
  capacidade: string;
  prazoMs: number;
  fusao: Fusao;
  /** Sem resposta de nenhum servidor (prazo, queda, erro): `nulo` responde vazio; `erro` responde erro, para a ação avisar a pessoa. */
  aoFalhar: 'nulo' | 'erro';
}

/**
 * Lista fechada dos pedidos que a interface pode fazer sobre um documento (R-15.15). Todos levam `textDocument.uri` e
 * `position`. Pedido novo (definição, referências, renomear, formatar, correções) entra aqui, com o prazo de R-15.7.
 */
export const PEDIDOS_DE_DOCUMENTO: Readonly<Record<string, PedidoDeDocumento>> = {
  'textDocument/completion': { capacidade: 'completionProvider', prazoMs: PRAZO_DO_PEDIDO_MS, fusao: 'sugestoes', aoFalhar: 'nulo' },
  'textDocument/hover': { capacidade: 'hoverProvider', prazoMs: PRAZO_DO_PEDIDO_MS, fusao: 'primeiro', aoFalhar: 'nulo' },
  'textDocument/signatureHelp': { capacidade: 'signatureHelpProvider', prazoMs: PRAZO_DO_PEDIDO_MS, fusao: 'primeiro', aoFalhar: 'nulo' },
};

/**
 * Os demais métodos aceitos da interface: o ciclo da conexão, a sincronização dos documentos e `completionItem/resolve`, que
 * pede a edição de importação de uma sugestão aceita (D-227). Ele não leva documento nem posição: só a ficha que o
 * intermediário pôs na sugestão.
 */
export const METODOS_DA_INTERFACE: readonly string[] = [
  'initialize',
  'initialized',
  'shutdown',
  'exit',
  'textDocument/didOpen',
  'textDocument/didChange',
  'textDocument/didClose',
  '$/cancelRequest',
  'completionItem/resolve',
  ...Object.keys(PEDIDOS_DE_DOCUMENTO),
];

/** Pedidos de servidor que o intermediário responde com vazio: registro de capacidade, progresso e atualizações que o Mimic não usa. */
const PEDIDOS_DO_SERVIDOR_SEM_EFEITO: ReadonlySet<string> = new Set([
  'client/registerCapability',
  'client/unregisterCapability',
  'window/workDoneProgress/create',
  'window/showMessageRequest',
  'workspace/workspaceFolders',
  'workspace/diagnostic/refresh',
  'workspace/semanticTokens/refresh',
  'workspace/inlayHint/refresh',
  'workspace/codeLens/refresh',
]);

/** Taxa por projeto (R-15.15): rajada de 600 mensagens e 300 por segundo. Digitar gera poucas dezenas por segundo. */
const RAJADA = 600;
const POR_SEGUNDO = 300;
/** Pedidos em andamento por projeto; acima disso o pedido responde vazio na hora. */
const MAXIMO_DE_PEDIDOS = 32;
const MAXIMO_DE_DOCUMENTOS = 500;
const MAXIMO_DE_PROBLEMAS = 1_000;
const MAXIMO_DE_SUGESTOES = 5_000;
const MAXIMO_DE_ALTERACOES = 2_000;
/** Edições de importação numa sugestão resolvida, e o tamanho de cada texto: uma importação é uma linha. */
const MAXIMO_DE_EDICOES_DA_SUGESTAO = 100;
const LIMITE_DO_TEXTO_DA_EDICAO = 10_000;

/**
 * Uma sugestão que o servidor pode completar depois (D-227): o `data` que ele mandou fica aqui, e a interface só vê a ficha
 * (`{ mimic: n }`). O `data` é do servidor e pode ter qualquer coisa, inclusive caminho absoluto: nunca vai para a interface.
 */
interface SugestaoGuardada {
  instancia: InstanciaDeServidor;
  documento: Documento;
  dados: unknown;
}

interface Documento {
  /** O endereço da interface (`mimic-doc://…`). */
  endereco: string;
  /** O endereço dos servidores (`file://…`). */
  arquivo: string;
  projetoId: string;
  pastaId: string;
  raiz: string;
  texto: TextDocument;
  instancias: InstanciaDeServidor[];
  /** As instâncias em que o documento está aberto de fato (o servidor estava pronto quando abriu ou reabriu). */
  abertoEm: Set<string>;
  /** Os problemas publicados por cada servidor (pelo id): um não apaga os do outro. */
  problemas: Map<string, unknown[]>;
  /** Pedidos em andamento sobre este documento: cancelados quando o texto muda (R-15.7). */
  pedidos: Set<AbortController>;
}

interface Sessao {
  projetoId: string;
  documentos: Map<string, Documento>;
  pendentes: Map<string | number, AbortController>;
  /** Endereços aceitos sem inteligência por causa do tamanho (R-15.11): as alterações deles são ignoradas sem erro. */
  grandes: Set<string>;
  fichas: number;
  recarregadoEm: number;
  /** As sugestões da última lista, pela ficha: a lista seguinte as substitui (o servidor também esquece as anteriores). */
  sugestoes: Map<number, SugestaoGuardada>;
  proximaFicha: number;
}

export interface OpcoesDoIntermediario {
  supervisor: SupervisorDeServidores;
  /** O projeto está na barra (aberto). */
  projetoAberto(projetoId: string): boolean;
  /** Pasta real do projeto aberto e disponível, se `pastaId` é a pasta dele; senão `null`. */
  raizDe(projetoId: string, pastaId: string): string | null;
  /** Entrega uma mensagem do protocolo ao cliente do projeto (evento `linguagem.mensagem`). */
  enviar(projetoId: string, mensagem: string): void;
  /** O estado dos servidores do projeto mudou (evento `linguagem.estadoMudou`). */
  estadoMudou(estado: EstadoDaLinguagem): void;
  agora?: () => number;
}

export interface Intermediario {
  /** Uma mensagem do cliente do projeto. A resposta só diz se foi aceita; o resultado de um pedido sai por `enviar`. */
  receber(projetoId: string, mensagem: string): Resultado<null>;
  estado(projetoId: string): EstadoDaLinguagem;
  reiniciar(projetoId: string, servidorId: string): boolean;
  /** O projeto saiu da barra: a sessão e os servidores dele acabam. */
  projetoFechou(projetoId: string): void;
  /** O projeto ativo mudou: os servidores de projeto inativo contam o tempo para encerrar (R-15.4). */
  projetoAtivo(projetoId: string | null): void;
  /** A interface recarregou ou caiu: nenhuma sessão vale mais. */
  interfaceSaiu(): void;
}

type Objeto = Record<string, unknown>;
const ehObjeto = (valor: unknown): valor is Objeto => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const ehInteiro = (valor: unknown, maximo = 0x7fffffff): valor is number => typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= maximo;
const ehPosicao = (valor: unknown): valor is { line: number; character: number } => ehObjeto(valor) && ehInteiro(valor.line) && ehInteiro(valor.character);
const chaveDoArquivo = (arquivo: string): string => arquivo.toLowerCase();

/** As alterações de um `didChange` no formato do protocolo, conferidas campo a campo; `null` se algo está fora do formato. */
function lerAlteracoes(valor: unknown): TextDocumentContentChangeEvent[] | null {
  if (!Array.isArray(valor) || valor.length > MAXIMO_DE_ALTERACOES) return null;
  const alteracoes: TextDocumentContentChangeEvent[] = [];
  for (const item of valor) {
    if (!ehObjeto(item) || typeof item.text !== 'string') return null;
    if (item.range === undefined) alteracoes.push({ text: item.text });
    else if (ehObjeto(item.range) && ehPosicao(item.range.start) && ehPosicao(item.range.end)) {
      const { start, end } = item.range;
      alteracoes.push({ range: { start: { line: start.line, character: start.character }, end: { line: end.line, character: end.character } }, text: item.text });
    } else return null;
  }
  return alteracoes;
}

/** Junta as listas de sugestões de vários servidores numa só, levando os padrões de cada lista para os itens dela. */
function fundirSugestoes(respostas: unknown[]): unknown {
  const listas = respostas.filter((r) => r !== null && r !== undefined);
  if (listas.length === 0) return null;
  if (listas.length === 1) {
    const unica = listas[0];
    if (Array.isArray(unica)) return unica.slice(0, MAXIMO_DE_SUGESTOES);
    if (ehObjeto(unica) && Array.isArray(unica.items)) return { ...unica, items: unica.items.slice(0, MAXIMO_DE_SUGESTOES) };
    return null;
  }
  const itens: unknown[] = [];
  let incompleta = false;
  for (const lista of listas) {
    if (Array.isArray(lista)) {
      itens.push(...lista);
      continue;
    }
    if (!ehObjeto(lista) || !Array.isArray(lista.items)) continue;
    incompleta ||= lista.isIncomplete === true;
    const padroes = ehObjeto(lista.itemDefaults) ? lista.itemDefaults : {};
    for (const item of lista.items) {
      if (!ehObjeto(item)) continue;
      const completo: Objeto = { ...item };
      if (completo.commitCharacters === undefined && padroes.commitCharacters !== undefined) completo.commitCharacters = padroes.commitCharacters;
      if (completo.insertTextFormat === undefined && padroes.insertTextFormat !== undefined) completo.insertTextFormat = padroes.insertTextFormat;
      if (completo.textEdit === undefined && ehObjeto(padroes.editRange)) {
        const faixa = ehObjeto(padroes.editRange.insert) ? padroes.editRange.insert : padroes.editRange;
        completo.textEdit = { range: faixa, newText: typeof completo.textEditText === 'string' ? completo.textEditText : (completo.insertText ?? completo.label) };
      }
      itens.push(completo);
    }
  }
  return { isIncomplete: incompleta, items: itens.slice(0, MAXIMO_DE_SUGESTOES) };
}

export function criarIntermediario(opcoes: OpcoesDoIntermediario): Intermediario {
  const { supervisor } = opcoes;
  const agora = opcoes.agora ?? Date.now;
  const sessoes = new Map<string, Sessao>();
  /** Documento aberto em cada instância, pelo arquivo: é como o que um servidor publica acha o documento (e o projeto) de origem. */
  const abertos = new Map<string, Documento>();
  const chaveDeAberto = (instancia: InstanciaDeServidor, arquivo: string): string => `${instancia.chave}\n${chaveDoArquivo(arquivo)}`;

  const mandar = (projetoId: string, mensagem: Objeto): void => opcoes.enviar(projetoId, JSON.stringify({ jsonrpc: '2.0', ...mensagem }));
  const responder = (projetoId: string, id: string | number, resultado: unknown): void => mandar(projetoId, { id, result: resultado ?? null });
  const responderErro = (projetoId: string, id: string | number, codigo: number): void => mandar(projetoId, { id, error: { code: codigo, message: 'Pedido recusado.' } });

  const estadoDe = (projetoId: string): EstadoDaLinguagem => ({ projetoId, servidores: supervisor.estadoPara(projetoId), restrito: supervisor.restrito(projetoId) });

  /** Os problemas de todos os servidores do documento, com a origem de cada um, prontos para a interface. */
  const publicarProblemas = (documento: Documento): void => {
    const todos: unknown[] = [];
    for (const lista of documento.problemas.values()) todos.push(...lista);
    mandar(documento.projetoId, { method: 'textDocument/publishDiagnostics', params: { uri: documento.endereco, version: documento.texto.version, diagnostics: todos.slice(0, MAXIMO_DE_PROBLEMAS) } });
  };

  /** O documento cabe no limite que o servidor tem para a linguagem dele (D-218); sem limite próprio, vale o de R-15.11. */
  const cabeNa = (documento: Documento, instancia: InstanciaDeServidor): boolean => {
    const limite = instancia.definicao.limitePorLinguagem?.[documento.texto.languageId];
    return limite === undefined || documento.texto.getText().length <= limite;
  };

  /** Tira o documento de uma instância (fechou, cresceu além do limite dela): os problemas que ela publicou somem junto. */
  const sairDaInstancia = (documento: Documento, instancia: InstanciaDeServidor): void => {
    if (!documento.abertoEm.delete(instancia.chave)) return;
    instancia.avisar('textDocument/didClose', { textDocument: { uri: documento.arquivo } });
    abertos.delete(chaveDeAberto(instancia, documento.arquivo));
    if (documento.problemas.delete(instancia.definicao.id)) publicarProblemas(documento);
  };

  const abrirNaInstancia = (documento: Documento, instancia: InstanciaDeServidor): void => {
    if (!cabeNa(documento, instancia)) return;
    if (instancia.estado() !== 'pronto') return instancia.garantir();
    const chave = chaveDeAberto(instancia, documento.arquivo);
    const dono = abertos.get(chave);
    // O mesmo arquivo já está aberto nesta instância por outro projeto (pastas aninhadas): este documento fica sem ela.
    if (dono !== undefined && dono !== documento) return;
    abertos.set(chave, documento);
    documento.abertoEm.add(instancia.chave);
    instancia.avisar('textDocument/didOpen', { textDocument: { uri: documento.arquivo, languageId: documento.texto.languageId, version: documento.texto.version, text: documento.texto.getText() } });
  };

  const fecharDocumento = (sessao: Sessao, documento: Documento): void => {
    sessao.documentos.delete(documento.endereco);
    for (const controle of documento.pedidos) controle.abort();
    for (const instancia of documento.instancias) {
      if (documento.abertoEm.has(instancia.chave)) {
        instancia.avisar('textDocument/didClose', { textDocument: { uri: documento.arquivo } });
        abertos.delete(chaveDeAberto(instancia, documento.arquivo));
      }
      supervisor.documentosMudaram(instancia);
    }
    documento.abertoEm.clear();
  };

  const encerrarSessao = (projetoId: string): void => {
    const sessao = sessoes.get(projetoId);
    if (!sessao) return;
    for (const controle of sessao.pendentes.values()) controle.abort();
    for (const documento of [...sessao.documentos.values()]) fecharDocumento(sessao, documento);
    sessoes.delete(projetoId);
  };

  const documentosDe = (instancia: InstanciaDeServidor): Documento[] => {
    const lista: Documento[] = [];
    for (const sessao of sessoes.values()) for (const documento of sessao.documentos.values()) if (documento.instancias.includes(instancia)) lista.push(documento);
    return lista;
  };

  supervisor.ligar({
    // R-15.5: depois de iniciar ou reiniciar, todo documento da linguagem é reaberto no servidor com o texto atual.
    aoPronto: (instancia) => {
      for (const documento of documentosDe(instancia)) abrirNaInstancia(documento, instancia);
    },
    aoMudarEstado: (instancia) => {
      if (instancia.estado() !== 'pronto') {
        // O servidor saiu de cena: os documentos deixam de estar abertos nele e os problemas que ele publicou somem.
        for (const documento of documentosDe(instancia)) {
          if (documento.abertoEm.delete(instancia.chave)) abertos.delete(chaveDeAberto(instancia, documento.arquivo));
          if (documento.problemas.delete(instancia.definicao.id)) publicarProblemas(documento);
        }
      }
      for (const projetoId of sessoes.keys()) {
        if (instancia.projetoId === null || instancia.projetoId === projetoId) opcoes.estadoMudou(estadoDe(projetoId));
      }
    },
    aoAviso: (instancia, metodo, params) => {
      // Dos avisos de servidor, só os problemas chegam à interface. Log, progresso, telemetria e mensagem são descartados.
      if (metodo !== 'textDocument/publishDiagnostics' || !ehObjeto(params) || typeof params.uri !== 'string' || !Array.isArray(params.diagnostics)) return;
      const documento = abertos.get(chaveDeAberto(instancia, params.uri));
      if (!documento || !documento.abertoEm.has(instancia.chave)) return;
      // Problemas de uma versão que não é a atual estão em posições velhas: o servidor publica de novo depois da alteração.
      if (typeof params.version === 'number' && params.version !== documento.texto.version) return;
      const limpos: unknown[] = [];
      for (const item of params.diagnostics.slice(0, MAXIMO_DE_PROBLEMAS)) {
        if (!ehObjeto(item) || !ehObjeto(item.range) || !ehPosicao(item.range.start) || !ehPosicao(item.range.end)) continue;
        const codigo = typeof item.code === 'string' || typeof item.code === 'number' ? String(item.code).slice(0, 100) : undefined;
        limpos.push({
          range: { start: { line: item.range.start.line, character: item.range.start.character }, end: { line: item.range.end.line, character: item.range.end.character } },
          severity: ehInteiro(item.severity, 4) && item.severity >= 1 ? item.severity : 1,
          message: mensagemDeProblema(item.message),
          source: typeof item.source === 'string' && item.source !== '' ? item.source.slice(0, 60) : instancia.definicao.origem,
          ...(codigo === undefined ? {} : { code: codigo }),
        });
      }
      documento.problemas.set(instancia.definicao.id, limpos);
      publicarProblemas(documento);
    },
    aoPedido: (instancia, metodo, params) => {
      if (metodo === 'workspace/configuration') {
        // R-15.8: a configuração dos servidores é a lista fechada do inventário; nada é lido da pasta do projeto.
        const itens = ehObjeto(params) && Array.isArray(params.items) ? params.items.slice(0, 100) : [];
        return itens.map((item) => instancia.definicao.configuracao(ehObjeto(item) && typeof item.section === 'string' ? item.section : undefined) ?? null);
      }
      if (PEDIDOS_DO_SERVIDOR_SEM_EFEITO.has(metodo)) return null;
      // R-15.12 e R-15.14: edição e abertura de documento pedidas pelo servidor, sem ação da pessoa, são recusadas.
      if (metodo === 'workspace/applyEdit' || metodo === 'window/showDocument') {
        registrar({ nivel: 'aviso', origem: 'linguagem', codigo: 'linguagem.pedido_recusado', dados: { operacao: instancia.definicao.id, estado: metodo } });
        return metodo === 'workspace/applyEdit' ? { applied: false, failureReason: 'O Mimic não aplica edição pedida pelo servidor.' } : { success: false };
      }
      throw new FalhaDoPedido('servidor', ERRO_METODO_INEXISTENTE);
    },
    documentosDe: (instancia) => documentosDe(instancia).length,
  });

  /** Lê `textDocument.uri` e devolve o documento aberto da sessão, se o endereço é deste projeto. */
  const documentoDosParametros = (sessao: Sessao, params: unknown): Documento | undefined => {
    const endereco = ehObjeto(params) && ehObjeto(params.textDocument) ? params.textDocument.uri : undefined;
    return typeof endereco === 'string' ? sessao.documentos.get(endereco) : undefined;
  };

  const aoAbrir = (sessao: Sessao, params: unknown): Resultado<null> => {
    const doc = ehObjeto(params) && ehObjeto(params.textDocument) ? params.textDocument : undefined;
    if (!doc || typeof doc.languageId !== 'string' || doc.languageId.length > 64 || typeof doc.text !== 'string' || !ehInteiro(doc.version)) return falha('ENTRADA_INVALIDA');
    const partes = lerEnderecoDoDocumento(doc.uri);
    if (partes === null) return falha('ENTRADA_INVALIDA');
    // O endereço é de outro projeto, ou o relativo sai da pasta: recusado antes de qualquer conta com a raiz.
    if (partes.projetoId !== sessao.projetoId) return falha('FORA_DO_PROJETO');
    const relativo = validarRelativo(partes.relativo);
    if (!relativo.ok || relativo.valor === '') return falha('FORA_DO_PROJETO');
    const raiz = opcoes.raizDe(partes.projetoId, partes.pastaId);
    if (raiz === null) return falha('NAO_ENCONTRADO');
    const endereco = enderecoDoDocumento(partes.projetoId, partes.pastaId, relativo.valor);
    const anterior = sessao.documentos.get(endereco);
    if (anterior) fecharDocumento(sessao, anterior);
    if (sessao.documentos.size >= MAXIMO_DE_DOCUMENTOS) return falha('ENTRADA_INVALIDA');
    // R-15.11: texto acima do limite não tem inteligência. Aceito sem abrir: os pedidos sobre ele respondem vazio.
    if (doc.text.length > LIMITE_DO_DOCUMENTO) {
      sessao.grandes.add(endereco);
      return ok(null);
    }
    sessao.grandes.delete(endereco);
    const arquivo = caminhoParaEndereco(`${raiz}\\${relativo.valor}`);
    const documento: Documento = {
      endereco,
      arquivo,
      projetoId: partes.projetoId,
      pastaId: partes.pastaId,
      raiz,
      texto: TextDocument.create(arquivo, doc.languageId, doc.version, doc.text),
      instancias: supervisor.instanciasPara(sessao.projetoId, doc.languageId),
      abertoEm: new Set(),
      problemas: new Map(),
      pedidos: new Set(),
    };
    sessao.documentos.set(endereco, documento);
    for (const instancia of documento.instancias) {
      abrirNaInstancia(documento, instancia);
      supervisor.documentosMudaram(instancia);
    }
    return ok(null);
  };

  const aoAlterar = (sessao: Sessao, params: unknown): Resultado<null> => {
    const documento = documentoDosParametros(sessao, params);
    if (!documento) {
      const endereco = ehObjeto(params) && ehObjeto(params.textDocument) ? params.textDocument.uri : undefined;
      // Documento grande demais: sem inteligência, e sem erro. Qualquer outro que o intermediário não tem é divergência
      // entre a interface e o principal, e a interface reconecta.
      return typeof endereco === 'string' && sessao.grandes.has(endereco) ? ok(null) : falha('NAO_ENCONTRADO');
    }
    const p = params as { textDocument: Objeto; contentChanges?: unknown };
    const alteracoes = lerAlteracoes(p.contentChanges);
    if (alteracoes === null || !ehInteiro(p.textDocument.version)) return falha('ENTRADA_INVALIDA');
    // R-15.7: o que estava sendo pedido sobre o texto antigo é cancelado; a resposta dele não serve mais.
    for (const controle of documento.pedidos) controle.abort();
    documento.texto = TextDocument.update(documento.texto, alteracoes, p.textDocument.version);
    if (documento.texto.getText().length > LIMITE_DO_DOCUMENTO) {
      // Cresceu além do limite (R-15.11): sai dos servidores e os problemas dele somem.
      fecharDocumento(sessao, documento);
      sessao.grandes.add(documento.endereco);
      documento.problemas.clear();
      publicarProblemas(documento);
      return ok(null);
    }
    for (const instancia of documento.instancias) {
      const aberto = documento.abertoEm.has(instancia.chave);
      const cabe = cabeNa(documento, instancia);
      // Passou do limite do servidor: sai dele; voltou para dentro: entra de novo, com o texto inteiro (D-218).
      if (aberto && !cabe) sairDaInstancia(documento, instancia);
      else if (!aberto && cabe) abrirNaInstancia(documento, instancia);
      else if (aberto) instancia.avisar('textDocument/didChange', { textDocument: { uri: documento.arquivo, version: documento.texto.version }, contentChanges: alteracoes });
    }
    return ok(null);
  };

  /** O endereço de um servidor visto pela interface: só o que fica dentro da pasta do projeto do documento de origem. */
  const tradutorDe = (documento: Documento) => (endereco: string): string | null => {
    const caminho = enderecoParaCaminho(endereco);
    const relativo = caminho === null ? null : relativoDentroDe(documento.raiz, caminho);
    if (relativo === null || !validarRelativo(relativo).ok) return null;
    return enderecoDoDocumento(documento.projetoId, documento.pastaId, relativo);
  };

  const aoPedir = (sessao: Sessao, id: string | number, metodo: string, pedido: PedidoDeDocumento, params: unknown): Resultado<null> => {
    if (!ehObjeto(params) || !ehObjeto(params.textDocument) || !ehPosicao(params.position)) return falha('ENTRADA_INVALIDA');
    const documento = documentoDosParametros(sessao, params);
    const alvos = documento?.instancias.filter((i) => documento.abertoEm.has(i.chave) && Boolean(i.capacidades()?.[pedido.capacidade])) ?? [];
    // Sem documento, sem servidor pronto ou com pedidos demais em andamento: a resposta é vazia e imediata (R-15.7).
    if (!documento || alvos.length === 0 || sessao.pendentes.size >= MAXIMO_DE_PEDIDOS) {
      responder(sessao.projetoId, id, null);
      return ok(null);
    }
    const controle = new AbortController();
    sessao.pendentes.set(id, controle);
    documento.pedidos.add(controle);
    // Só o que o pedido precisa segue para o servidor: o endereço traduzido, a posição conferida e o contexto.
    const paraOServidor = {
      textDocument: { uri: documento.arquivo },
      position: { line: params.position.line, character: params.position.character },
      ...(ehObjeto(params.context) ? { context: params.context } : {}),
    };
    void Promise.all(alvos.map((instancia) => instancia.pedir(metodo, paraOServidor, { prazoMs: pedido.prazoMs, sinal: controle.signal }).then((valor) => ({ valor }), () => null))).then((respostas) => {
      documento.pedidos.delete(controle);
      if (sessao.pendentes.get(id) !== controle) return;
      sessao.pendentes.delete(id);
      // A sessão acabou enquanto o servidor respondia: não há mais quem ouça.
      if (sessoes.get(sessao.projetoId) !== sessao) return;
      if (controle.signal.aborted) return responder(sessao.projetoId, id, null);
      if (pedido.fusao === 'sugestoes') {
        sessao.sugestoes.clear();
        respostas.forEach((resposta, i) => {
          const instancia = alvos[i];
          if (resposta !== null && instancia) guardarSugestoes(sessao, documento, instancia, resposta.valor);
        });
      }
      const validas = respostas.filter((r) => r !== null).map((r) => r.valor);
      if (validas.length === 0) return pedido.aoFalhar === 'erro' ? responderErro(sessao.projetoId, id, ERRO_INTERNO) : responder(sessao.projetoId, id, null);
      const fundida = pedido.fusao === 'sugestoes' ? fundirSugestoes(validas) : (validas.find((v) => v !== null && v !== undefined) ?? null);
      responder(sessao.projetoId, id, respostaParaAInterface(fundida, tradutorDe(documento)));
    });
    return ok(null);
  };

  /**
   * Troca o `data` de cada sugestão pela ficha do Mimic (D-227). Só quem declarou `resolveProvider` guarda o `data`; nos
   * outros ele some, porque não tem quem o use e a interface não deve ver o que o servidor guarda nele.
   */
  const guardarSugestoes = (sessao: Sessao, documento: Documento, instancia: InstanciaDeServidor, lista: unknown): void => {
    const itens = Array.isArray(lista) ? lista : ehObjeto(lista) && Array.isArray(lista.items) ? lista.items : [];
    const capacidade = instancia.capacidades()?.completionProvider;
    const resolve = ehObjeto(capacidade) && capacidade.resolveProvider === true;
    for (const item of itens.slice(0, MAXIMO_DE_SUGESTOES)) {
      if (!ehObjeto(item) || item.data === undefined) continue;
      if (!resolve) {
        delete item.data;
        continue;
      }
      const ficha = ++sessao.proximaFicha;
      sessao.sugestoes.set(ficha, { instancia, documento, dados: item.data });
      item.data = { mimic: ficha };
    }
  };

  /**
   * `completionItem/resolve` (D-227): o cliente aceitou uma sugestão e pede as edições que vêm com ela (a importação
   * automática). Vai ao servidor que deu a sugestão, com o `data` guardado; da resposta, só as edições no mesmo documento,
   * conferidas campo a campo, voltam. Não é cancelado quando o documento muda: a sugestão aceita acabou de mudá-lo.
   */
  const aoResolver = (sessao: Sessao, id: string | number | undefined, params: unknown): Resultado<null> => {
    if (id === undefined || !ehObjeto(params)) return falha('ENTRADA_INVALIDA');
    const ficha = ehObjeto(params.data) ? params.data.mimic : undefined;
    const guardada = ehInteiro(ficha) ? sessao.sugestoes.get(ficha) : undefined;
    const rotulo = typeof params.label === 'string' ? params.label.slice(0, LIMITE_DO_TEXTO_DA_EDICAO) : '';
    // Ficha de uma lista antiga, documento fechado ou servidor que saiu de cena: a sugestão fica sem as edições.
    if (!guardada || sessao.documentos.get(guardada.documento.endereco) !== guardada.documento || !guardada.documento.abertoEm.has(guardada.instancia.chave) || sessao.pendentes.size >= MAXIMO_DE_PEDIDOS) {
      responder(sessao.projetoId, id, null);
      return ok(null);
    }
    const controle = new AbortController();
    sessao.pendentes.set(id, controle);
    const item = { label: rotulo, ...(ehInteiro(params.kind, 25) ? { kind: params.kind } : {}), data: guardada.dados };
    void guardada.instancia.pedir('completionItem/resolve', item, { prazoMs: PRAZO_DO_PEDIDO_MS, sinal: controle.signal }).then(
      (valor) => {
        if (sessao.pendentes.get(id) !== controle) return;
        sessao.pendentes.delete(id);
        if (sessoes.get(sessao.projetoId) !== sessao) return;
        const edicoes: Objeto[] = [];
        const lista = ehObjeto(valor) && Array.isArray(valor.additionalTextEdits) ? valor.additionalTextEdits.slice(0, MAXIMO_DE_EDICOES_DA_SUGESTAO) : [];
        for (const edicao of lista) {
          if (!ehObjeto(edicao) || !ehObjeto(edicao.range) || !ehPosicao(edicao.range.start) || !ehPosicao(edicao.range.end) || typeof edicao.newText !== 'string' || edicao.newText.length > LIMITE_DO_TEXTO_DA_EDICAO) continue;
          const { start, end } = edicao.range;
          edicoes.push({ range: { start: { line: start.line, character: start.character }, end: { line: end.line, character: end.character } }, newText: edicao.newText });
        }
        responder(sessao.projetoId, id, { label: rotulo, ...(edicoes.length > 0 ? { additionalTextEdits: edicoes } : {}) });
      },
      () => {
        if (sessao.pendentes.get(id) !== controle) return;
        sessao.pendentes.delete(id);
        if (sessoes.get(sessao.projetoId) === sessao) responder(sessao.projetoId, id, null);
      },
    );
    return ok(null);
  };

  /** A resposta ao `initialize` do cliente: o que o Mimic atende, somando os servidores do inventário. */
  const capacidadesDaFachada = (): Objeto => ({
    capabilities: {
      positionEncoding: 'utf-16',
      // Incremental: o texto inteiro só viaja ao abrir.
      textDocumentSync: { openClose: true, change: 2 },
      // `resolveProvider`: o cliente pede a importação da sugestão aceita (D-227).
      completionProvider: { triggerCharacters: [...new Set(supervisor.definicoes.flatMap((d) => d.gatilhosDeSugestao))], resolveProvider: true },
      hoverProvider: true,
      signatureHelpProvider: { triggerCharacters: ['(', ','] },
    },
    serverInfo: { name: 'Mimic' },
  });

  return {
    receber(projetoId, texto) {
      if (!opcoes.projetoAberto(projetoId)) return falha('NAO_ENCONTRADO');
      let mensagem: unknown;
      try {
        mensagem = JSON.parse(texto);
      } catch {
        return falha('ENTRADA_INVALIDA');
      }
      if (!ehObjeto(mensagem) || mensagem.jsonrpc !== '2.0' || typeof mensagem.method !== 'string') return falha('ENTRADA_INVALIDA');
      const { method: metodo, params } = mensagem;
      const id = typeof mensagem.id === 'string' || typeof mensagem.id === 'number' ? mensagem.id : undefined;
      if (typeof id === 'string' && id.length > 64) return falha('ENTRADA_INVALIDA');
      if (!METODOS_DA_INTERFACE.includes(metodo)) {
        if (id !== undefined) responderErro(projetoId, id, ERRO_METODO_INEXISTENTE);
        return falha('ENTRADA_INVALIDA');
      }

      if (metodo === 'initialize') {
        if (id === undefined) return falha('ENTRADA_INVALIDA');
        // Conexão nova do cliente (a primeira, ou a interface reconectou): o que havia da anterior é descartado.
        encerrarSessao(projetoId);
        sessoes.set(projetoId, { projetoId, documentos: new Map(), pendentes: new Map(), grandes: new Set(), fichas: RAJADA, recarregadoEm: agora(), sugestoes: new Map(), proximaFicha: 0 });
        responder(projetoId, id, capacidadesDaFachada());
        opcoes.estadoMudou(estadoDe(projetoId));
        return ok(null);
      }

      const sessao = sessoes.get(projetoId);
      if (!sessao) {
        if (id !== undefined) responderErro(projetoId, id, ERRO_INTERNO);
        return falha('NAO_ENCONTRADO');
      }
      // Taxa (R-15.15): estourou, a sessão é encerrada (os documentos saem dos servidores) e o cliente precisa reconectar.
      const instante = agora();
      sessao.fichas = Math.min(RAJADA, sessao.fichas + ((instante - sessao.recarregadoEm) / 1_000) * POR_SEGUNDO) - 1;
      sessao.recarregadoEm = instante;
      if (sessao.fichas < 0) {
        registrar({ nivel: 'erro', origem: 'linguagem', codigo: 'linguagem.taxa_estourada' });
        encerrarSessao(projetoId);
        if (id !== undefined) responderErro(projetoId, id, ERRO_INTERNO);
        return falha('ENTRADA_INVALIDA');
      }

      const pedido = PEDIDOS_DE_DOCUMENTO[metodo];
      if (pedido) {
        if (id === undefined) return falha('ENTRADA_INVALIDA');
        const aceito = aoPedir(sessao, id, metodo, pedido, params);
        // Pedido recusado também é respondido: o cliente não fica esperando o prazo.
        if (!aceito.ok) responderErro(projetoId, id, ERRO_INTERNO);
        return aceito;
      }
      switch (metodo) {
        case 'textDocument/didOpen':
          return aoAbrir(sessao, params);
        case 'textDocument/didChange':
          return aoAlterar(sessao, params);
        case 'completionItem/resolve':
          return aoResolver(sessao, id, params);
        case 'textDocument/didClose': {
          const documento = documentoDosParametros(sessao, params);
          if (documento) fecharDocumento(sessao, documento);
          const endereco = ehObjeto(params) && ehObjeto(params.textDocument) ? params.textDocument.uri : undefined;
          if (typeof endereco === 'string') sessao.grandes.delete(endereco);
          return ok(null);
        }
        case '$/cancelRequest': {
          const alvo = ehObjeto(params) && (typeof params.id === 'string' || typeof params.id === 'number') ? params.id : undefined;
          if (alvo !== undefined) sessao.pendentes.get(alvo)?.abort();
          return ok(null);
        }
        case 'shutdown':
          if (id !== undefined) responder(projetoId, id, null);
          return ok(null);
        case 'exit':
          encerrarSessao(projetoId);
          return ok(null);
        default:
          // `initialized`: nada a fazer.
          return ok(null);
      }
    },

    estado: estadoDe,

    reiniciar: (projetoId, servidorId) => supervisor.reiniciar(projetoId, servidorId),

    projetoFechou(projetoId) {
      encerrarSessao(projetoId);
      supervisor.projetoFechou(projetoId);
    },

    projetoAtivo: (projetoId) => supervisor.projetoAtivo(projetoId),

    interfaceSaiu() {
      for (const projetoId of [...sessoes.keys()]) encerrarSessao(projetoId);
    },
  };
}
