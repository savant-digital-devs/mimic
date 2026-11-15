// O cliente de linguagem de um projeto (F-15, D-219): um `LSPClient` do `@codemirror/lsp-client` falando com o intermediário
// do principal pelo canal `linguagem.enviar` e pelo evento `linguagem.mensagem`. Para o cliente, o intermediário é "o
// servidor" do projeto: um `initialize`, um documento por aba e as respostas já juntadas de todos os servidores.
//
// O espaço de trabalho é próprio porque o editor do Mimic tem um `EditorView` só e um `EditorState` por aba (D-175): o do
// pacote liga cada documento a um editor e o fecha quando o editor troca de estado, o que fecharia no servidor toda aba que
// sai da tela. Aqui o documento vive enquanto a aba existe; o editor é só onde ela está desenhada agora, quando está. O texto
// de cada documento vem do armazém do editor, que tem o estado de todas as abas, inclusive das que estão fora da tela.
import { LSPClient, LSPPlugin, Workspace, type LSPClientExtension, type Transport, type WorkspaceFile } from '@codemirror/lsp-client';
import { ChangeSet, type EditorState, type Extension, type Text } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { Resultado } from '../../compartilhado/erros';
import { PRAZO_DO_PEDIDO_LONGO_MS } from '../../compartilhado/linguagem/contrato';

/** O que o cliente usa do armazém do editor: o estado de cada aba e o editor da aba que está na tela. */
export interface FonteDasAbas {
  estadoDe(abaId: string): EditorState | undefined;
  /** O editor, se a aba está na tela agora; `null` se não está. */
  vistaDe(abaId: string): EditorView | null;
}

/** Um documento aberto no intermediário: o de uma aba de texto com inteligência. */
export class DocumentoDaAba implements WorkspaceFile {
  constructor(
    readonly uri: string,
    readonly languageId: string,
    readonly abaId: string,
    public version: number,
    public doc: Text,
    private readonly fonte: FonteDasAbas,
  ) {}

  getView(): EditorView | null {
    return this.fonte.vistaDe(this.abaId);
  }
}

/**
 * As mudanças entre o texto que o intermediário tem (`documento.doc`) e o da aba agora. Com a aba na tela e o editor
 * acompanhando desde a última sincronização, são as do próprio editor (incrementais); senão (a aba mudou fora da tela, numa
 * recarga do disco), o texto inteiro é trocado. `null`: nada mudou.
 */
export function mudancasDesde(documento: DocumentoDaAba, fonte: FonteDasAbas): { atual: Text; mudancas: ChangeSet; plugin: LSPPlugin | null; exatas: boolean } | null {
  const estado = fonte.estadoDe(documento.abaId);
  if (!estado || estado.doc === documento.doc) return null;
  const vista = fonte.vistaDe(documento.abaId);
  const plugin = vista ? LSPPlugin.get(vista) : null;
  if (plugin && plugin.uri === documento.uri && plugin.syncedDoc === documento.doc && vista?.state.doc === estado.doc) {
    return { atual: estado.doc, mudancas: plugin.unsyncedChanges, plugin, exatas: true };
  }
  return { atual: estado.doc, mudancas: ChangeSet.of({ from: 0, to: documento.doc.length, insert: estado.doc }, documento.doc.length), plugin: plugin?.uri === documento.uri ? plugin : null, exatas: false };
}

class EspacoDoProjeto extends Workspace {
  files: DocumentoDaAba[] = [];

  constructor(
    client: LSPClient,
    private readonly fonte: FonteDasAbas,
  ) {
    super(client);
  }

  syncFiles() {
    const atualizados = [];
    for (const documento of this.files) {
      const diferenca = mudancasDesde(documento, this.fonte);
      if (!diferenca) continue;
      atualizados.push({ file: documento, prevDoc: documento.doc, changes: diferenca.mudancas });
      documento.doc = diferenca.atual;
      documento.version++;
      diferenca.plugin?.clear();
    }
    return atualizados;
  }

  // O plugin é criado e destruído a cada troca de aba no editor; o documento não depende disso (abre e fecha com a aba).
  openFile(): void {}
  closeFile(): void {}

  /** Conexão nova (a primeira ou depois de reconectar): cada documento vai com o texto de agora e versão nova. */
  override connected(): void {
    for (const documento of this.files) {
      const estado = this.fonte.estadoDe(documento.abaId);
      if (estado && estado.doc !== documento.doc) {
        documento.doc = estado.doc;
        documento.version++;
      }
      this.client.didOpen(documento);
    }
  }

  // Edição pedida pelo servidor e abrir outro arquivo nunca passam pelo pacote: renomear, correções, formatar e ir para
  // definição são do Mimic (`acoes-da-inteligencia.ts`), com o aplicador único (R-15.12) e a navegação própria (R-15.14).
  override updateFile(): void {}
  override displayFile(): Promise<EditorView | null> {
    return Promise.resolve(null);
  }
}

/** A última lista de sugestões que o intermediário respondeu, como veio (os itens com a ficha de importação, D-227). */
export interface ListaDeSugestoes {
  uri: string;
  itens: readonly unknown[];
}

/**
 * O cliente do pacote guardando a última lista de sugestões. A fonte de sugestões do pacote transforma os itens em opções do
 * CodeMirror e perde o resto; a importação automática (`importacao-automatica.ts`) precisa da ficha de cada item para pedir
 * a edição da importação ao aceitar.
 */
class ClienteComSugestoes extends LSPClient {
  ultimaLista: ListaDeSugestoes | null = null;

  override request<Params, Result>(method: string, params: Params): Promise<Result> {
    const resposta = super.request<Params, Result>(method, params);
    if (method !== 'textDocument/completion') return resposta;
    const uri = (params as { textDocument?: { uri?: unknown } }).textDocument?.uri;
    return resposta.then((resultado) => {
      const itens = Array.isArray(resultado) ? resultado : ((resultado as { items?: unknown } | null)?.items ?? []);
      this.ultimaLista = typeof uri === 'string' && Array.isArray(itens) ? { uri, itens } : null;
      return resultado;
    });
  }
}

/** A última lista de sugestões do cliente, se ele é um cliente do Mimic. */
export const ultimaListaDeSugestoes = (cliente: LSPClient): ListaDeSugestoes | null => (cliente instanceof ClienteComSugestoes ? cliente.ultimaLista : null);

export interface PortaDaLinguagem {
  enviar(entrada: { projetoId: string; mensagem: string }): Promise<Resultado<null>>;
}

export interface ClienteDoProjeto {
  readonly projetoId: string;
  readonly cliente: LSPClient;
  /** A extensão da aba (o plugin do cliente com as extensões de editor da configuração). */
  extensao(uri: string, linguagem: string): Extension;
  abrir(documento: { uri: string; languageId: string; abaId: string; doc: Text }): void;
  fechar(uri: string): void;
  documento(uri: string): DocumentoDaAba | null;
  documentos(): readonly DocumentoDaAba[];
  /** Uma mensagem do intermediário para este projeto (evento `linguagem.mensagem`). */
  receber(mensagem: string): void;
  sincronizar(): void;
  encerrar(): void;
}

/**
 * Sem resposta do intermediário neste tempo, o pedido é dado como falho no cliente. O intermediário responde antes (5 s, e
 * 30 s para renomear e referências): o prazo do cliente é o do pedido longo com folga (D-231), porque o pacote tem um só.
 */
const PRAZO_DO_CLIENTE_MS = PRAZO_DO_PEDIDO_LONGO_MS + 2_000;
/** Reconexão no máximo uma vez neste intervalo: o intermediário perdeu a sessão (taxa, divergência), não um laço. */
const INTERVALO_DE_RECONEXAO_MS = 5_000;

export function criarClienteDoProjeto(opcoes: {
  projetoId: string;
  porta: PortaDaLinguagem;
  fonte: FonteDasAbas;
  /** A configuração do cliente que é igual para todos os projetos: extensões de editor e tratadores de aviso. */
  extensoes: readonly (Extension | LSPClientExtension)[];
  sanitizar(html: string): string;
}): ClienteDoProjeto {
  const { projetoId, porta, fonte } = opcoes;
  const ouvintes = new Set<(mensagem: string) => void>();
  let encerrado = false;
  let ultimaReconexao = 0;
  let espaco: EspacoDoProjeto | undefined;

  const cliente = new ClienteComSugestoes({
    timeout: PRAZO_DO_CLIENTE_MS,
    sanitizeHTML: opcoes.sanitizar,
    extensions: opcoes.extensoes,
    workspace: (c) => (espaco = new EspacoDoProjeto(c, fonte)),
    // Os avisos que o intermediário nunca manda (log e mensagem de servidor) não chegam aqui; o resto é ignorado em silêncio.
    unhandledNotification: () => undefined,
  });

  const reconectar = (): void => {
    const agora = Date.now();
    if (encerrado || agora - ultimaReconexao < INTERVALO_DE_RECONEXAO_MS || (espaco?.files.length ?? 0) === 0) return;
    ultimaReconexao = agora;
    cliente.disconnect();
    cliente.connect(transporte);
  };

  const transporte: Transport = {
    send(mensagem) {
      if (encerrado) return;
      void porta.enviar({ projetoId, mensagem }).then((resposta) => {
        // O intermediário não tem mais a sessão (ou o documento) que o cliente acha que tem: começa de novo, com tudo aberto.
        if (!resposta.ok && resposta.erro.codigo === 'NAO_ENCONTRADO') reconectar();
      });
    },
    subscribe: (ouvinte) => void ouvintes.add(ouvinte),
    unsubscribe: (ouvinte) => void ouvintes.delete(ouvinte),
  };

  cliente.connect(transporte);
  ultimaReconexao = Date.now();

  const arquivos = (): DocumentoDaAba[] => espaco?.files ?? [];

  return {
    projetoId,
    cliente,
    extensao: (uri, linguagem) => cliente.plugin(uri, linguagem),
    abrir({ uri, languageId, abaId, doc }) {
      if (!espaco || espaco.getFile(uri)) return;
      const documento = new DocumentoDaAba(uri, languageId, abaId, 0, doc, fonte);
      espaco.files.push(documento);
      cliente.didOpen(documento);
    },
    fechar(uri) {
      if (!espaco || !espaco.getFile(uri)) return;
      espaco.files = espaco.files.filter((documento) => documento.uri !== uri);
      cliente.didClose(uri);
    },
    documento: (uri) => (espaco?.getFile(uri) as DocumentoDaAba | null) ?? null,
    documentos: arquivos,
    receber(mensagem) {
      for (const ouvinte of [...ouvintes]) ouvinte(mensagem);
    },
    sincronizar: () => cliente.sync(),
    encerrar() {
      encerrado = true;
      cliente.disconnect();
      ouvintes.clear();
    },
  };
}
