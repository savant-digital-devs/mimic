// Servidor de linguagem "web" do Mimic (D-085, item 5; D-099): CSS, SCSS, LESS, HTML e JSON num processo só, sobre as
// bibliotecas de linguagem do VS Code. Roda no `node.exe` embutido, fala só por entrada e saída padrão e é compartilhado entre
// os projetos (R-15.4): não depende de projeto, não lê a pasta de ninguém e não executa nada dela.
//
// Sem rede (R-15.9): nenhum módulo de rede é importado, e o pedido de esquema remoto do JSON é sempre recusado (o `$schema`
// remoto vira um aviso em texto no próprio arquivo). Sem disco: nenhum serviço recebe provedor de arquivos, e o processo é
// iniciado com o modelo de permissões do Node (sem escrita, sem processo filho, leitura só da pasta do próprio servidor).
//
// Este arquivo vira `linguagem/web.cjs`, com as dependências dentro (scripts/build.mjs): não há `node_modules` ao lado dele.
import { getCSSLanguageService, getLESSLanguageService, getSCSSLanguageService, type LanguageService as ServicoCss } from 'vscode-css-languageservice';
import { getLanguageService as criarServicoHtml } from 'vscode-html-languageservice';
import { getLanguageService as criarServicoJson } from 'vscode-json-languageservice';
import {
  createConnection,
  ProposedFeatures,
  TextDocuments,
  TextDocumentSyncKind,
  type CompletionItem,
  type CompletionList,
  type Diagnostic,
  type Hover,
  type InitializeResult,
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { ACEITA_COMENTARIO, ESQUEMAS_EMBUTIDOS } from './esquemas';

/** Espera depois da última alteração antes de conferir o documento de novo: digitar não gera uma conferência por tecla. */
const ATRASO_DA_CONFERENCIA_MS = 150;
/** Teto de problemas publicados por documento: um arquivo quebrado não vira uma mensagem gigante. */
const MAXIMO_DE_PROBLEMAS = 500;

const conexao = createConnection(ProposedFeatures.all);
const documentos = new TextDocuments(TextDocument);

const servicosCss: Record<string, ServicoCss> = {
  css: getCSSLanguageService(),
  scss: getSCSSLanguageService(),
  less: getLESSLanguageService(),
};
const servicoHtml = criarServicoHtml();
const servicoJson = criarServicoJson({
  // R-15.9: esquema remoto é ignorado; o serviço mostra o motivo como aviso na linha do `$schema`.
  schemaRequestService: () => Promise.reject(new Error('o Mimic não acessa a rede; esquema remoto ignorado')),
});
servicoJson.configure({ validate: true, allowComments: false, schemas: ESQUEMAS_EMBUTIDOS });

/**
 * A árvore de análise de cada documento, guardada enquanto a versão é a mesma: sugestão, informação e conferência do mesmo
 * texto não analisam o arquivo de novo (num CSS de 1 MiB isso era a maior parte da memória e do tempo, D-218).
 */
const analises = new Map<string, { versao: number; arvore: unknown }>();
function analise<T>(documento: TextDocument, analisar: () => T): T {
  const guardada = analises.get(documento.uri);
  if (guardada && guardada.versao === documento.version) return guardada.arvore as T;
  const arvore = analisar();
  analises.set(documento.uri, { versao: documento.version, arvore });
  return arvore;
}
const folhaDe = (css: ServicoCss, documento: TextDocument) => analise(documento, () => css.parseStylesheet(documento));
const htmlDe = (documento: TextDocument) => analise(documento, () => servicoHtml.parseHTMLDocument(documento));
const jsonDe = (documento: TextDocument) => analise(documento, () => servicoJson.parseJSONDocument(documento));

/** O arquivo aceita comentário e vírgula sobrando: `.jsonc` (pelo id da linguagem) e as configurações do TypeScript. */
const comComentario = (documento: TextDocument): boolean => documento.languageId === 'jsonc' || ACEITA_COMENTARIO.test(decodeURIComponent(documento.uri));

async function conferir(documento: TextDocument): Promise<Diagnostic[]> {
  const css = servicosCss[documento.languageId];
  if (css) return css.doValidation(documento, folhaDe(css, documento));
  if (documento.languageId === 'json' || documento.languageId === 'jsonc') {
    const tolerante = comComentario(documento);
    return servicoJson.doValidation(documento, jsonDe(documento), {
      comments: tolerante ? 'ignore' : 'error',
      trailingCommas: tolerante ? 'ignore' : 'error',
      schemaValidation: 'warning',
      schemaRequest: 'warning',
    });
  }
  // HTML: a biblioteca não tem conferência; o documento só recebe sugestões e informação.
  return [];
}

const pendentes = new Map<string, NodeJS.Timeout>();

function agendarConferencia(documento: TextDocument): void {
  const anterior = pendentes.get(documento.uri);
  if (anterior) clearTimeout(anterior);
  pendentes.set(
    documento.uri,
    setTimeout(() => {
      pendentes.delete(documento.uri);
      const versao = documento.version;
      void conferir(documento)
        .catch(() => [] as Diagnostic[])
        .then((problemas) => {
          // O documento mudou ou fechou enquanto era conferido: a conferência seguinte publica o resultado certo.
          const atual = documentos.get(documento.uri);
          if (!atual || atual.version !== versao) return;
          void conexao.sendDiagnostics({ uri: documento.uri, version: versao, diagnostics: problemas.slice(0, MAXIMO_DE_PROBLEMAS) });
        });
    }, ATRASO_DA_CONFERENCIA_MS),
  );
}

documentos.onDidChangeContent(({ document }) => agendarConferencia(document));
documentos.onDidClose(({ document }) => {
  const pendente = pendentes.get(document.uri);
  if (pendente) clearTimeout(pendente);
  pendentes.delete(document.uri);
  analises.delete(document.uri);
  void conexao.sendDiagnostics({ uri: document.uri, diagnostics: [] });
});

conexao.onInitialize(
  (): InitializeResult => ({
    capabilities: {
      textDocumentSync: TextDocumentSyncKind.Incremental,
      completionProvider: { resolveProvider: false, triggerCharacters: ['.', ':', '<', '"', "'", '=', '/', '-', '@', '#', ' '] },
      hoverProvider: true,
      // Fatia 14 (D-234): formatar nas cinco linguagens; definição, referências, renomear e correções no CSS, SCSS e LESS,
      // dentro do próprio documento (o serviço não conhece outros arquivos).
      documentFormattingProvider: true,
      definitionProvider: true,
      referencesProvider: true,
      renameProvider: true,
      codeActionProvider: { codeActionKinds: ['quickfix'] },
    },
    serverInfo: { name: 'mimic-web' },
  }),
);

/**
 * A documentação do CSS traz, em cada propriedade, um ícone "Baseline" como imagem embutida (`data:`) de cerca de 1 KiB. O
 * Mimic não mostra imagem vinda de servidor (R-15.10), e com 888 sugestões o ícone era a maior parte da resposta e da
 * memória (D-218): ele sai aqui, na origem, e o texto ao lado dele fica.
 */
const IMAGEM_EMBUTIDA = /!\[[^\]\n]{0,200}\]\(data:[^)\s]*\)[ \t]?/g;
function semImagens<T>(valor: T): T {
  if (typeof valor === 'string') return valor.replace(IMAGEM_EMBUTIDA, '') as T;
  if (valor !== null && typeof valor === 'object' && typeof (valor as { value?: unknown }).value === 'string') {
    const marcado = valor as unknown as { value: string };
    marcado.value = marcado.value.replace(IMAGEM_EMBUTIDA, '');
  }
  return valor;
}
function sugestoesSemImagens(lista: CompletionList): CompletionList {
  for (const item of lista.items) if (item.documentation !== undefined) item.documentation = semImagens(item.documentation);
  return lista;
}

conexao.onCompletion(async ({ textDocument, position }): Promise<CompletionList | CompletionItem[] | null> => {
  const documento = documentos.get(textDocument.uri);
  if (!documento) return null;
  const css = servicosCss[documento.languageId];
  if (css) return sugestoesSemImagens(css.doComplete(documento, position, folhaDe(css, documento)));
  if (documento.languageId === 'html') return servicoHtml.doComplete(documento, position, htmlDe(documento));
  if (documento.languageId === 'json' || documento.languageId === 'jsonc') return servicoJson.doComplete(documento, position, jsonDe(documento));
  return null;
});

conexao.onHover(async ({ textDocument, position }): Promise<Hover | null> => {
  const documento = documentos.get(textDocument.uri);
  if (!documento) return null;
  const css = servicosCss[documento.languageId];
  if (css) {
    const informacao = css.doHover(documento, position, folhaDe(css, documento));
    if (informacao && !Array.isArray(informacao.contents)) informacao.contents = semImagens(informacao.contents);
    return informacao;
  }
  if (documento.languageId === 'html') return servicoHtml.doHover(documento, position, htmlDe(documento));
  if (documento.languageId === 'json' || documento.languageId === 'jsonc') return servicoJson.doHover(documento, position, jsonDe(documento));
  return null;
});

conexao.onDocumentFormatting(({ textDocument, options }) => {
  const documento = documentos.get(textDocument.uri);
  if (!documento) return null;
  const tudo = { start: documento.positionAt(0), end: documento.positionAt(documento.getText().length) };
  const css = servicosCss[documento.languageId];
  if (css) return css.format(documento, tudo, options);
  if (documento.languageId === 'html') return servicoHtml.format(documento, tudo, options);
  if (documento.languageId === 'json' || documento.languageId === 'jsonc') return servicoJson.format(documento, tudo, options);
  return null;
});

conexao.onDefinition(({ textDocument, position }) => {
  const documento = documentos.get(textDocument.uri);
  const css = documento && servicosCss[documento.languageId];
  return documento && css ? css.findDefinition(documento, position, folhaDe(css, documento)) : null;
});

conexao.onReferences(({ textDocument, position }) => {
  const documento = documentos.get(textDocument.uri);
  const css = documento && servicosCss[documento.languageId];
  return documento && css ? css.findReferences(documento, position, folhaDe(css, documento)) : [];
});

conexao.onRenameRequest(({ textDocument, position, newName }) => {
  const documento = documentos.get(textDocument.uri);
  const css = documento && servicosCss[documento.languageId];
  return documento && css ? css.doRename(documento, position, newName, folhaDe(css, documento)) : null;
});

conexao.onCodeAction(({ textDocument, range, context }) => {
  const documento = documentos.get(textDocument.uri);
  const css = documento && servicosCss[documento.languageId];
  // Os problemas que o intermediário devolve são os que este servidor publicou: a mensagem é sempre texto.
  const problemas = context.diagnostics.filter((p): p is typeof p & { message: string } => typeof p.message === 'string');
  return documento && css ? css.doCodeActions2(documento, range, { ...context, diagnostics: problemas }, folhaDe(css, documento)) : [];
});

// A entrada padrão fechou: o Mimic saiu ou caiu. O processo sai na hora, sem esperar a conferência do PID do pai (CA-15.17).
process.stdin.on('close', () => process.exit(0));

documentos.listen(conexao);
conexao.listen();
