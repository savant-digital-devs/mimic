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
  ENDERECO_FORA_DO_PROJETO,
  enderecoDaBiblioteca,
  ERRO_USA_PRETTIER,
  LIMITE_DO_DOCUMENTO,
  lerEnderecoDaBiblioteca,
  lerEnderecoDoDocumento,
  enderecoDoDocumento,
  PRAZO_DO_PEDIDO_LONGO_MS,
  PRAZO_DO_PEDIDO_MS,
  TIPOS_DE_CORRECAO,
  type CorrecaoDoProtocolo,
  type EstadoDaLinguagem,
  type ItemDeConfianca,
  type LocalDoProtocolo,
} from '../../compartilhado/linguagem/contrato';
import { validarRelativo } from '../arquivos/confinar';
import { registrar } from '../log/log';
import { conferirEdicaoDoServidor, conferirEdicoesDeTexto } from './aplicador';
import { caminhoParaEndereco, enderecoParaCaminho, relativoDentroDe } from './enderecos';
import { ERRO_INTERNO, ERRO_METODO_INEXISTENTE, FalhaDoPedido } from './processo';
import type { InstanciaDeServidor, SupervisorDeServidores } from './supervisor';
import { respostaParaAInterface } from './resposta';
import { cortar, LIMITE_DO_ROTULO, mensagemDeProblema } from './texto-externo';

/**
 * Como as respostas de vários servidores viram uma: a primeira que não é nula, as listas de sugestões somadas, ou as listas
 * de qualquer outra coisa (locais, correções) uma depois da outra.
 */
type Fusao = 'primeiro' | 'sugestoes' | 'listas';

/**
 * O que o pedido leva ao servidor além do documento (D-231 a D-233): `posicao` (com o `context` que vier), `referencias`
 * (posição e `includeDeclaration`), `renomear` (posição e o nome novo), `formatar` (as opções de indentação) e `correcoes`
 * (a faixa, os tipos pedidos e os problemas do próprio servidor nessa faixa, que o intermediário guarda).
 */
type Forma = 'posicao' | 'referencias' | 'renomear' | 'formatar' | 'correcoes';

/**
 * Como a resposta chega à interface: `generica` (endereços traduzidos e textos limpos, como na parte A), `locais` (destinos de
 * navegação, com a pasta das bibliotecas e o caminho de fora para a mensagem, D-230), `referencias` (locais com o trecho da
 * linha, D-231), `preparo` (a faixa do nome a renomear), `plano` (a edição conferida pelo aplicador, D-232), `edicoes` (as
 * edições de um documento, conferidas) e `correcoes` (título e plano de cada correção, D-233).
 */
type FormaDaResposta = 'generica' | 'locais' | 'referencias' | 'preparo' | 'plano' | 'edicoes' | 'correcoes';

interface PedidoDeDocumento {
  /** A capacidade que o servidor precisa ter declarado para receber o pedido. */
  capacidade: string;
  prazoMs: number;
  fusao: Fusao;
  /** Sem resposta de nenhum servidor (prazo, queda, erro): `nulo` responde vazio; `erro` responde erro, para a ação avisar a pessoa. */
  aoFalhar: 'nulo' | 'erro';
  forma: Forma;
  resposta: FormaDaResposta;
}

const curto = { prazoMs: PRAZO_DO_PEDIDO_MS, aoFalhar: 'nulo' } as const;
const longo = { prazoMs: PRAZO_DO_PEDIDO_LONGO_MS } as const;

/**
 * Lista fechada dos pedidos que a interface pode fazer sobre um documento (R-15.15). Todos levam `textDocument.uri`; o resto
 * depende da forma. Prazos de R-15.7: 5 s, e 30 s para renomear e referências.
 */
export const PEDIDOS_DE_DOCUMENTO: Readonly<Record<string, PedidoDeDocumento>> = {
  'textDocument/completion': { capacidade: 'completionProvider', ...curto, fusao: 'sugestoes', forma: 'posicao', resposta: 'generica' },
  'textDocument/hover': { capacidade: 'hoverProvider', ...curto, fusao: 'primeiro', forma: 'posicao', resposta: 'generica' },
  'textDocument/signatureHelp': { capacidade: 'signatureHelpProvider', ...curto, fusao: 'primeiro', forma: 'posicao', resposta: 'generica' },
  'textDocument/definition': { capacidade: 'definitionProvider', ...curto, fusao: 'listas', forma: 'posicao', resposta: 'locais' },
  'textDocument/typeDefinition': { capacidade: 'typeDefinitionProvider', ...curto, fusao: 'listas', forma: 'posicao', resposta: 'locais' },
  'textDocument/implementation': { capacidade: 'implementationProvider', ...curto, fusao: 'listas', forma: 'posicao', resposta: 'locais' },
  'textDocument/references': { capacidade: 'referencesProvider', ...longo, aoFalhar: 'erro', fusao: 'listas', forma: 'referencias', resposta: 'referencias' },
  'textDocument/prepareRename': { capacidade: 'renameProvider', ...curto, fusao: 'primeiro', forma: 'posicao', resposta: 'preparo' },
  'textDocument/rename': { capacidade: 'renameProvider', ...longo, aoFalhar: 'erro', fusao: 'primeiro', forma: 'renomear', resposta: 'plano' },
  'textDocument/formatting': { capacidade: 'documentFormattingProvider', prazoMs: PRAZO_DO_PEDIDO_MS, aoFalhar: 'erro', fusao: 'primeiro', forma: 'formatar', resposta: 'edicoes' },
  'textDocument/codeAction': { capacidade: 'codeActionProvider', ...curto, fusao: 'listas', forma: 'correcoes', resposta: 'correcoes' },
};

/**
 * Os demais métodos aceitos da interface: o ciclo da conexão, a sincronização dos documentos, `completionItem/resolve`, que
 * pede a edição de importação de uma sugestão aceita (D-227; não leva documento nem posição, só a ficha que o intermediário
 * pôs na sugestão), e `mimic/biblioteca`, o texto de uma biblioteca do Mimic pelo endereço `mimic-lib://` (D-230).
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
  'mimic/biblioteca',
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
/** Locais de uma navegação ou de referências; arquivos sem aba de onde a lista de referências lê a linha (D-231). */
const MAXIMO_DE_LOCAIS = 5_000;
const MAXIMO_DE_ARQUIVOS_COM_TRECHO = 200;
const LIMITE_DO_TRECHO = 300;
const MAXIMO_DE_CORRECOES = 100;
/** Nome novo de renomear e o texto do preparo. */
const LIMITE_DO_NOME = 256;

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
  /** D-275: aberto por baixo para o TypeScript indexar ao abrir o projeto; os problemas dele não vão à interface. */
  aquecimento?: true;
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
  /** A pasta `linguagem/` do Mimic, raiz da pasta virtual das bibliotecas (D-230); `null` ou ausente: sem bibliotecas. */
  pastaDasBibliotecas?: () => string | null;
  /** O texto de uma biblioteca pelo relativo dentro da pasta (confinado, só declarações; `arquivos/apoio-da-linguagem.ts`). */
  lerBiblioteca?: (relativo: string) => Promise<Resultado<string>>;
  /** As linhas pedidas de um arquivo do projeto sem documento aberto, para as referências (D-231). */
  lerTrechos?: (raiz: string, relativo: string, linhas: readonly number[]) => Promise<Map<number, string>>;
  /** O projeto usa Prettier: formatar não formata (R-15.20, D-233). */
  usaPrettier?: (raiz: string) => Promise<boolean>;
  /** O que a pasta tem e só roda com confiança (D-243), já detectado: vai no estado, para a faixa. */
  pedemConfianca?: (projetoId: string) => readonly ItemDeConfianca[];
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
  /** A confiança no projeto mudou (R-15.8): o supervisor encerra ou libera, e os documentos e o estado são refeitos. */
  confiancaMudou(projetoId: string): void;
  /** O que a pasta tem mudou (D-243): os servidores de cada documento e o estado são refeitos. */
  reavaliar(projetoId: string): void;
  /**
   * D-275: abre por baixo um arquivo do projeto nos servidores que indexam (o TypeScript), para a indexação começar ao abrir
   * o projeto e não no primeiro arquivo. Sai sozinho quando a primeira aba de verdade da mesma linguagem abre.
   */
  aquecer(projetoId: string, pastaId: string, arquivo: { relativo: string; texto: string; linguagem: string }): void;
}

type Objeto = Record<string, unknown>;
const ehObjeto = (valor: unknown): valor is Objeto => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const ehInteiro = (valor: unknown, maximo = 0x7fffffff): valor is number => typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 && valor <= maximo;
const ehPosicao = (valor: unknown): valor is { line: number; character: number } => ehObjeto(valor) && ehInteiro(valor.line) && ehInteiro(valor.character);
const lerFaixa = (valor: unknown): LocalDoProtocolo['range'] | null =>
  ehObjeto(valor) && ehPosicao(valor.start) && ehPosicao(valor.end)
    ? { start: { line: valor.start.line, character: valor.start.character }, end: { line: valor.end.line, character: valor.end.character } }
    : null;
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
  const responderErro = (projetoId: string, id: string | number, codigo: number, mensagem = 'Pedido recusado.'): void => mandar(projetoId, { id, error: { code: codigo, message: mensagem } });

  const estadoDe = (projetoId: string): EstadoDaLinguagem => {
    const pedem = opcoes.pedemConfianca?.(projetoId) ?? [];
    return { projetoId, servidores: supervisor.estadoPara(projetoId), restrito: supervisor.restrito(projetoId), ...(pedem.length > 0 ? { pedemConfianca: [...pedem] } : {}) };
  };

  /** Os problemas de todos os servidores do documento, com a origem de cada um, prontos para a interface. */
  const publicarProblemas = (documento: Documento): void => {
    if (documento.aquecimento) return;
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

  /** D-275: o documento aberto por baixo em cada projeto, até a primeira aba de verdade que usa o mesmo servidor. */
  const aquecidos = new Map<string, Documento>();

  const esfriar = (projetoId: string): void => {
    const documento = aquecidos.get(projetoId);
    if (!documento) return;
    aquecidos.delete(projetoId);
    for (const instancia of documento.instancias) {
      sairDaInstancia(documento, instancia);
      supervisor.documentosMudaram(instancia);
    }
  };

  const encerrarSessao = (projetoId: string): void => {
    const sessao = sessoes.get(projetoId);
    if (!sessao) return;
    for (const controle of sessao.pendentes.values()) controle.abort();
    for (const documento of [...sessao.documentos.values()]) fecharDocumento(sessao, documento);
    sessoes.delete(projetoId);
  };

  /**
   * O que a pasta tem mudou (detectado depois de o documento abrir) ou a confiança mudou (D-243): cada documento do projeto
   * passa a ter os servidores que valem agora (o Tailwind e o ESLint entram ou saem) e a interface recebe o estado novo.
   */
  const reavaliar = (projetoId: string): void => {
    // Sem sessão o estado sai mesmo assim: a barra pede o estado ao ativar o projeto, sem esperar aba com inteligência.
    for (const documento of sessoes.get(projetoId)?.documentos.values() ?? []) {
      const agora = supervisor.instanciasPara(projetoId, documento.texto.languageId);
      for (const antiga of documento.instancias) {
        if (agora.includes(antiga)) continue;
        sairDaInstancia(documento, antiga);
        supervisor.documentosMudaram(antiga);
      }
      const novas = agora.filter((instancia) => !documento.instancias.includes(instancia));
      documento.instancias = agora;
      for (const instancia of novas) {
        abrirNaInstancia(documento, instancia);
        supervisor.documentosMudaram(instancia);
      }
    }
    opcoes.estadoMudou(estadoDe(projetoId));
  };

  const documentosDe = (instancia: InstanciaDeServidor): Documento[] => {
    const lista: Documento[] = [];
    for (const sessao of sessoes.values()) for (const documento of sessao.documentos.values()) if (documento.instancias.includes(instancia)) lista.push(documento);
    for (const documento of aquecidos.values()) if (documento.instancias.includes(instancia)) lista.push(documento);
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
      // Dos avisos de servidor, só os problemas chegam à interface. Log, telemetria e mensagem são descartados; o progresso
      // fica no supervisor, que só tira dele o estado "carregando" (D-256), sem nenhum texto do servidor.
      if (metodo !== 'textDocument/publishDiagnostics' || !ehObjeto(params) || typeof params.uri !== 'string' || !Array.isArray(params.diagnostics)) return;
      const documento = abertos.get(chaveDeAberto(instancia, params.uri));
      if (!documento || !documento.abertoEm.has(instancia.chave)) return;
      // Problemas de uma versão que não é a atual estão em posições velhas: o servidor publica de novo depois da alteração.
      if (typeof params.version === 'number' && params.version !== documento.texto.version) return;
      const limpos: unknown[] = [];
      for (const item of params.diagnostics.slice(0, MAXIMO_DE_PROBLEMAS)) {
        if (!ehObjeto(item) || !ehObjeto(item.range) || !ehPosicao(item.range.start) || !ehPosicao(item.range.end)) continue;
        // O código numérico fica número: é por ele que o TypeScript acha as correções do problema (D-233).
        const codigo = typeof item.code === 'number' && Number.isFinite(item.code) ? item.code : typeof item.code === 'string' ? item.code.slice(0, 100) : undefined;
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
        const contexto = instancia.contextoDoComando?.() ?? null;
        return itens.map((item) => instancia.definicao.configuracao(ehObjeto(item) && typeof item.section === 'string' ? item.section : undefined, contexto) ?? null);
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
    // D-275: a primeira aba que usa o servidor aquecido toma o lugar do documento de aquecimento (o mesmo arquivo sai antes,
    // para não abrir duas vezes; outro arquivo sai depois, e o servidor nunca fica sem documento no meio).
    const aquecido = aquecidos.get(sessao.projetoId);
    const substitui = aquecido !== undefined && aquecido.instancias.some((instancia) => documento.instancias.includes(instancia));
    if (substitui && chaveDoArquivo(aquecido.arquivo) === chaveDoArquivo(arquivo)) esfriar(sessao.projetoId);
    for (const instancia of documento.instancias) {
      abrirNaInstancia(documento, instancia);
      supervisor.documentosMudaram(instancia);
    }
    if (substitui) esfriar(sessao.projetoId);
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

  /**
   * Destino de navegação visto pela interface (R-15.14, D-230): dentro do projeto do documento, `mimic-doc://`; nas
   * bibliotecas do Mimic (as declarações da pasta `linguagem/`), `mimic-lib://`; em qualquer outro arquivo local,
   * `mimic-fora:` com o caminho, só para a mensagem; o resto, `mimic-fora:` sem nada.
   */
  const navegacaoDe = (documento: Documento) => {
    const doProjeto = tradutorDe(documento);
    return (endereco: string): string => {
      const noProjeto = doProjeto(endereco);
      if (noProjeto !== null) return noProjeto;
      const caminho = enderecoParaCaminho(endereco);
      if (caminho === null) return ENDERECO_FORA_DO_PROJETO;
      const pasta = opcoes.pastaDasBibliotecas?.() ?? null;
      const relativo = pasta === null ? null : relativoDentroDe(pasta, caminho);
      if (relativo !== null && validarRelativo(relativo).ok && /\.d\.[cm]?ts$/i.test(relativo)) return enderecoDaBiblioteca(relativo);
      return `${ENDERECO_FORA_DO_PROJETO}${encodeURIComponent(caminho)}`;
    };
  };

  /** Os locais de uma resposta (`Location`, `LocationLink`, ou listas deles), traduzidos e sem repetição. */
  const locaisDe = (valor: unknown, traduzir: (endereco: string) => string): LocalDoProtocolo[] => {
    const itens = Array.isArray(valor) ? valor : [valor];
    const vistos = new Set<string>();
    const locais: LocalDoProtocolo[] = [];
    for (const item of itens.slice(0, MAXIMO_DE_LOCAIS)) {
      if (!ehObjeto(item)) continue;
      const endereco = typeof item.uri === 'string' ? item.uri : typeof item.targetUri === 'string' ? item.targetUri : null;
      const faixa = lerFaixa(item.uri !== undefined ? item.range : (item.targetSelectionRange ?? item.targetRange));
      if (endereco === null || faixa === null) continue;
      const uri = traduzir(endereco);
      const chave = `${uri}|${faixa.start.line}|${faixa.start.character}`;
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      locais.push({ uri, range: faixa });
    }
    return locais;
  };

  /** Põe em cada referência do projeto a linha dela: do documento aberto, se há, senão do disco (D-231). */
  const comTrechos = async (sessao: Sessao, locais: LocalDoProtocolo[]): Promise<LocalDoProtocolo[]> => {
    const porArquivo = new Map<string, LocalDoProtocolo[]>();
    for (const local of locais) {
      if (!local.uri.startsWith('mimic-doc://')) continue;
      const lista = porArquivo.get(local.uri) ?? [];
      lista.push(local);
      porArquivo.set(local.uri, lista);
    }
    let lidos = 0;
    for (const [uri, lista] of porArquivo) {
      const aberto = sessao.documentos.get(uri);
      if (aberto) {
        for (const local of lista) {
          const linha = aberto.texto.getText({ start: { line: local.range.start.line, character: 0 }, end: { line: local.range.start.line + 1, character: 0 } });
          local.trecho = linha.trim().slice(0, LIMITE_DO_TRECHO);
        }
        continue;
      }
      const partes = lerEnderecoDoDocumento(uri);
      const raiz = partes === null ? null : opcoes.raizDe(partes.projetoId, partes.pastaId);
      if (partes === null || raiz === null || !opcoes.lerTrechos || ++lidos > MAXIMO_DE_ARQUIVOS_COM_TRECHO) continue;
      const trechos = await opcoes.lerTrechos(raiz, partes.relativo, [...new Set(lista.map((l) => l.range.start.line))]).catch(() => new Map<number, string>());
      for (const local of lista) {
        const trecho = trechos.get(local.range.start.line);
        if (trecho !== undefined) local.trecho = trecho;
      }
    }
    return locais;
  };

  /** As correções de uma resposta (D-233): só as que trazem a edição; as que só têm comando precisariam de `applyEdit`. */
  const correcoesDe = (valor: unknown, traduzir: (endereco: string) => string | null): CorrecaoDoProtocolo[] => {
    const correcoes: CorrecaoDoProtocolo[] = [];
    for (const item of (Array.isArray(valor) ? valor : []).slice(0, MAXIMO_DE_CORRECOES)) {
      if (!ehObjeto(item) || typeof item.title !== 'string' || !ehObjeto(item.edit) || item.disabled !== undefined) continue;
      correcoes.push({
        title: cortar(item.title, LIMITE_DO_ROTULO),
        kind: typeof item.kind === 'string' ? item.kind.slice(0, 100) : null,
        isPreferred: item.isPreferred === true,
        plano: conferirEdicaoDoServidor(item.edit, traduzir),
      });
    }
    return correcoes;
  };

  /** A faixa do nome a renomear (D-232): `Range`, `{ range, placeholder }` ou `{ defaultBehavior }`; o resto vira nulo. */
  const preparoDe = (valor: unknown): unknown => {
    if (!ehObjeto(valor)) return null;
    if (valor.defaultBehavior === true) return { defaultBehavior: true };
    const faixa = lerFaixa(ehObjeto(valor.range) ? valor.range : valor);
    if (faixa === null) return null;
    return typeof valor.placeholder === 'string' ? { range: faixa, placeholder: valor.placeholder.slice(0, LIMITE_DO_NOME) } : { range: faixa };
  };

  /** Os parâmetros que seguem ao servidor (só o que a forma pede, conferido); `null` se algo está fora do formato. */
  const parametrosPara = (pedido: PedidoDeDocumento, params: Objeto, documento: Documento, instancia: InstanciaDeServidor): Objeto | null => {
    const textDocument = { uri: documento.arquivo };
    const posicao = ehPosicao(params.position) ? { line: params.position.line, character: params.position.character } : null;
    switch (pedido.forma) {
      case 'posicao':
        return posicao && { textDocument, position: posicao, ...(ehObjeto(params.context) ? { context: params.context } : {}) };
      case 'referencias':
        return posicao && { textDocument, position: posicao, context: { includeDeclaration: ehObjeto(params.context) && params.context.includeDeclaration === true } };
      case 'renomear': {
        const nome = params.newName;
        if (!posicao || typeof nome !== 'string' || nome === '' || nome.length > LIMITE_DO_NOME || /[\r\n]/.test(nome)) return null;
        return { textDocument, position: posicao, newName: nome };
      }
      case 'formatar': {
        const opcoesDoPedido = ehObjeto(params.options) ? params.options : {};
        const largura = ehInteiro(opcoesDoPedido.tabSize, 16) && opcoesDoPedido.tabSize >= 1 ? opcoesDoPedido.tabSize : 4;
        return { textDocument, options: { tabSize: largura, insertSpaces: opcoesDoPedido.insertSpaces !== false } };
      }
      case 'correcoes': {
        const faixa = lerFaixa(params.range);
        const contexto = ehObjeto(params.context) ? params.context : {};
        const tipos = Array.isArray(contexto.only) ? contexto.only.filter((t): t is string => typeof t === 'string' && (TIPOS_DE_CORRECAO as readonly string[]).includes(t)) : [];
        if (faixa === null || tipos.length === 0) return null;
        // Os problemas são os do próprio servidor, como ele os publicou, na faixa pedida: a interface não os manda.
        const problemas = (documento.problemas.get(instancia.definicao.id) ?? []).filter((p) => {
          const r = (p as { range: { start: { line: number }; end: { line: number } } }).range;
          return r.start.line <= faixa.end.line && r.end.line >= faixa.start.line;
        });
        return { textDocument, range: faixa, context: { diagnostics: problemas.slice(0, 100), only: tipos, triggerKind: 1 } };
      }
    }
  };

  const aoPedir = (sessao: Sessao, id: string | number, metodo: string, pedido: PedidoDeDocumento, params: unknown): Resultado<null> => {
    if (!ehObjeto(params) || !ehObjeto(params.textDocument)) return falha('ENTRADA_INVALIDA');
    const documento = documentoDosParametros(sessao, params);
    let alvos = documento?.instancias.filter((i) => documento.abertoEm.has(i.chave) && Boolean(i.capacidades()?.[pedido.capacidade])) ?? [];
    // Sem documento, sem servidor pronto ou com pedidos demais em andamento: a resposta é vazia e imediata (R-15.7).
    if (!documento || alvos.length === 0 || sessao.pendentes.size >= MAXIMO_DE_PEDIDOS) {
      responder(sessao.projetoId, id, null);
      return ok(null);
    }
    const paraCada = new Map<InstanciaDeServidor, Objeto>();
    for (const instancia of alvos) {
      const parametros = parametrosPara(pedido, params, documento, instancia);
      if (parametros === null) return falha('ENTRADA_INVALIDA');
      paraCada.set(instancia, parametros);
    }
    if (metodo === 'textDocument/prepareRename') {
      // Servidor que renomeia sem preparo: a interface usa a palavra do cursor (`defaultBehavior`).
      const comPreparo = alvos.filter((i) => {
        const capacidade = i.capacidades()?.renameProvider;
        return ehObjeto(capacidade) && capacidade.prepareProvider === true;
      });
      if (comPreparo.length === 0) {
        responder(sessao.projetoId, id, { defaultBehavior: true });
        return ok(null);
      }
      alvos = comPreparo;
    }
    const controle = new AbortController();
    sessao.pendentes.set(id, controle);
    documento.pedidos.add(controle);
    const terminar = (): boolean => {
      documento.pedidos.delete(controle);
      if (sessao.pendentes.get(id) !== controle) return false;
      sessao.pendentes.delete(id);
      // A sessão acabou enquanto o servidor respondia: não há mais quem ouça.
      return sessoes.get(sessao.projetoId) === sessao;
    };
    void (async () => {
      // R-15.20: projeto com Prettier não é formatado pelo servidor; a interface mostra a mensagem.
      if (pedido.forma === 'formatar' && (await opcoes.usaPrettier?.(documento.raiz).catch(() => false))) {
        if (terminar()) responderErro(sessao.projetoId, id, ERRO_USA_PRETTIER, 'O projeto usa Prettier.');
        return;
      }
      const respostas = await Promise.all(
        alvos.map((instancia) => instancia.pedir(metodo, paraCada.get(instancia), { prazoMs: pedido.prazoMs, sinal: controle.signal }).then((valor) => ({ valor }), () => null)),
      );
      if (!terminar()) return;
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
      const fundida =
        pedido.fusao === 'sugestoes'
          ? fundirSugestoes(validas)
          : pedido.fusao === 'listas'
            ? validas.flatMap((v) => (Array.isArray(v) ? v : v === null || v === undefined ? [] : [v]))
            : (validas.find((v) => v !== null && v !== undefined) ?? null);
      switch (pedido.resposta) {
        case 'generica':
          return responder(sessao.projetoId, id, respostaParaAInterface(fundida, tradutorDe(documento)));
        case 'locais':
          return responder(sessao.projetoId, id, locaisDe(fundida, navegacaoDe(documento)));
        case 'referencias': {
          const locais = await comTrechos(sessao, locaisDe(fundida, navegacaoDe(documento)));
          if (sessoes.get(sessao.projetoId) === sessao) responder(sessao.projetoId, id, locais);
          return;
        }
        case 'preparo':
          return responder(sessao.projetoId, id, preparoDe(fundida));
        case 'plano':
          return responder(sessao.projetoId, id, fundida === null ? null : conferirEdicaoDoServidor(fundida, tradutorDe(documento)));
        case 'edicoes': {
          if (fundida === null) return responder(sessao.projetoId, id, []);
          const edicoes = conferirEdicoesDeTexto(fundida);
          return edicoes === null ? responderErro(sessao.projetoId, id, ERRO_INTERNO) : responder(sessao.projetoId, id, edicoes);
        }
        case 'correcoes':
          return responder(sessao.projetoId, id, correcoesDe(fundida, tradutorDe(documento)));
      }
    })();
    return ok(null);
  };

  /** `mimic/biblioteca` (D-230): o texto de uma biblioteca do Mimic, pelo `mimic-lib://`; `null` se não abre. */
  const aoPedirBiblioteca = (sessao: Sessao, id: string | number | undefined, params: unknown): Resultado<null> => {
    if (id === undefined || !ehObjeto(params)) return falha('ENTRADA_INVALIDA');
    const relativo = lerEnderecoDaBiblioteca(params.uri);
    if (relativo === null || !validarRelativo(relativo).ok || !opcoes.lerBiblioteca) {
      responder(sessao.projetoId, id, null);
      return ok(null);
    }
    void opcoes.lerBiblioteca(relativo).then(
      (lido) => {
        if (sessoes.get(sessao.projetoId) === sessao) responder(sessao.projetoId, id, lido.ok ? { texto: lido.valor } : null);
      },
      () => {
        if (sessoes.get(sessao.projetoId) === sessao) responder(sessao.projetoId, id, null);
      },
    );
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
      // Fatia 14: a interface só pede o que algum servidor do documento declara; sem ele, a resposta é vazia.
      definitionProvider: true,
      typeDefinitionProvider: true,
      implementationProvider: true,
      referencesProvider: true,
      renameProvider: { prepareProvider: true },
      documentFormattingProvider: true,
      codeActionProvider: { codeActionKinds: [...TIPOS_DE_CORRECAO] },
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
        case 'mimic/biblioteca':
          return aoPedirBiblioteca(sessao, id, params);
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
      esfriar(projetoId);
      encerrarSessao(projetoId);
      supervisor.projetoFechou(projetoId);
    },

    projetoAtivo: (projetoId) => supervisor.projetoAtivo(projetoId),

    confiancaMudou(projetoId) {
      supervisor.confiancaMudou(projetoId);
      reavaliar(projetoId);
    },

    reavaliar,

    aquecer(projetoId, pastaId, entrada) {
      if (aquecidos.has(projetoId) || (sessoes.get(projetoId)?.documentos.size ?? 0) > 0 || !opcoes.projetoAberto(projetoId)) return;
      const raiz = opcoes.raizDe(projetoId, pastaId);
      const relativo = validarRelativo(entrada.relativo);
      if (raiz === null || !relativo.ok || relativo.valor === '' || entrada.texto.length > LIMITE_DO_DOCUMENTO) return;
      const instancias = supervisor.instanciasPara(projetoId, entrada.linguagem).filter((instancia) => instancia.definicao.avisaCarregamento === true);
      if (instancias.length === 0) return;
      const arquivo = caminhoParaEndereco(`${raiz}\\${relativo.valor}`);
      const documento: Documento = {
        endereco: enderecoDoDocumento(projetoId, pastaId, relativo.valor),
        arquivo,
        projetoId,
        pastaId,
        raiz,
        texto: TextDocument.create(arquivo, entrada.linguagem, 0, entrada.texto),
        instancias,
        abertoEm: new Set(),
        problemas: new Map(),
        pedidos: new Set(),
        aquecimento: true,
      };
      aquecidos.set(projetoId, documento);
      for (const instancia of instancias) {
        abrirNaInstancia(documento, instancia);
        supervisor.documentosMudaram(instancia);
      }
    },

    interfaceSaiu() {
      for (const projetoId of [...sessoes.keys()]) encerrarSessao(projetoId);
    },
  };
}
