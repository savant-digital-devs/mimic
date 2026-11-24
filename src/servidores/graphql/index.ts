// Servidor de GraphQL do Mimic (R-15.3, R-15.8, D-265): escrito pelo Mimic sobre o `graphql-language-service` 6.0.1 e o
// `graphql` 16, num arquivo só (`linguagem/graphql.cjs`, scripts/build-servidores.mjs), um processo por projeto. Não é o
// `graphql-language-service-server` (o do `graphql-language-service-cli`): aquele carrega a configuração do projeto
// (`graphql.config.*`, que é código) e embute compiladores de Vue, Svelte, Astro e TypeScript. Aqui o esquema vem das
// definições de tipo dos arquivos `.graphql`, `.gql` e `.graphqls` da pasta do projeto, lidos uma vez ao iniciar (um novo
// arquivo só entra com "Reiniciar"), e dos documentos abertos nas abas. Sem esquema (nenhuma definição de tipo), só a sintaxe
// é conferida. Sem rede e sem escrita: o processo roda sob o modelo de permissões do Node, lendo só a pasta do projeto.
import { fileURLToPath } from 'node:url';
import { GraphQLSchema } from 'graphql';
import { getAutocompleteSuggestions, getHoverInformation, getOutline, Position, type OutlineTree } from 'graphql-language-service';
import {
  createConnection,
  DiagnosticSeverity,
  MarkupKind,
  ProposedFeatures,
  SymbolKind,
  TextDocuments,
  TextDocumentSyncKind,
  type CompletionItem,
  type Diagnostic,
  type DocumentSymbol,
  type Hover,
  type InitializeResult,
  type Range,
} from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { diagnosticosDoDocumento } from './diagnosticos';
import { DocumentosGraphQL } from './documentos';
import { lerDocumentosDoProjeto } from './leitura-do-projeto';

/** Espera depois da última alteração: digitar não gera uma conferência por tecla. */
const ATRASO_DA_CONFERENCIA_MS = 300;
const MAXIMO_DE_SUGESTOES = 200;

const conexao = createConnection(ProposedFeatures.all);
const abertos = new TextDocuments(TextDocument);
const projeto = new DocumentosGraphQL();
const esquemaVazio = new GraphQLSchema({});
const conferenciasPendentes = new Map<string, ReturnType<typeof setTimeout>>();

conexao.onInitialize(({ rootUri }): InitializeResult => {
  if (rootUri !== null && rootUri !== undefined) {
    try {
      projeto.trocarDoDisco(lerDocumentosDoProjeto(fileURLToPath(rootUri)));
    } catch {
      projeto.trocarDoDisco([]);
    }
  }
  return {
    capabilities: {
      textDocumentSync: TextDocumentSyncKind.Incremental,
      completionProvider: { triggerCharacters: ['{', '(', ':', '@', '$', ' ', '\n', '&', '|', '!', '['] },
      hoverProvider: true,
      documentSymbolProvider: true,
    },
  };
});

const paraProblema = (diagnostico: ReturnType<typeof diagnosticosDoDocumento>[number]): Diagnostic => ({
  range: diagnostico.range as Range,
  message: diagnostico.message,
  severity: diagnostico.severity ?? DiagnosticSeverity.Error,
  source: 'graphql',
  code: diagnostico.code,
});

function conferir(documento: TextDocument): void {
  const problemas = diagnosticosDoDocumento(documento.getText(), projeto.esquema(), projeto.fragmentosDeOutros(documento.uri));
  void conexao.sendDiagnostics({ uri: documento.uri, diagnostics: problemas.map(paraProblema) });
}

function agendarConferencia(documento: TextDocument): void {
  clearTimeout(conferenciasPendentes.get(documento.uri));
  conferenciasPendentes.set(
    documento.uri,
    setTimeout(() => {
      conferenciasPendentes.delete(documento.uri);
      const atual = abertos.get(documento.uri);
      if (atual !== undefined) conferir(atual);
    }, ATRASO_DA_CONFERENCIA_MS),
  );
}

abertos.onDidChangeContent(({ document }) => {
  projeto.abrirOuAlterar(document.uri, document.getText());
  agendarConferencia(document);
});

abertos.onDidClose(({ document }) => {
  clearTimeout(conferenciasPendentes.get(document.uri));
  conferenciasPendentes.delete(document.uri);
  projeto.fechar(document.uri);
  void conexao.sendDiagnostics({ uri: document.uri, diagnostics: [] });
});

conexao.onCompletion(({ textDocument, position }): CompletionItem[] => {
  const documento = abertos.get(textDocument.uri);
  if (documento === undefined) return [];
  const esquema = projeto.esquema() ?? esquemaVazio;
  const sugestoes = getAutocompleteSuggestions(esquema, documento.getText(), new Position(position.line, position.character), undefined, projeto.fragmentosDeOutros(documento.uri));
  return sugestoes.slice(0, MAXIMO_DE_SUGESTOES).map(({ label, kind, detail, documentation, insertText, insertTextFormat, isDeprecated }) => ({
    label,
    kind,
    detail,
    documentation: documentation ?? undefined,
    insertText,
    insertTextFormat,
    tags: isDeprecated === true ? [1] : undefined,
  }));
});

conexao.onHover(({ textDocument, position }): Hover | null => {
  const documento = abertos.get(textDocument.uri);
  const esquema = projeto.esquema();
  if (documento === undefined || esquema === null) return null;
  const conteudo = getHoverInformation(esquema, documento.getText(), new Position(position.line, position.character), undefined, { useMarkdown: true });
  if (typeof conteudo !== 'string' || conteudo === '') return null;
  return { contents: { kind: MarkupKind.Markdown, value: conteudo } };
});

const TIPO_DO_SIMBOLO: Readonly<Record<string, SymbolKind>> = {
  OperationDefinition: SymbolKind.Function,
  FragmentDefinition: SymbolKind.Class,
  ObjectTypeDefinition: SymbolKind.Struct,
  InputObjectTypeDefinition: SymbolKind.Struct,
  InterfaceTypeDefinition: SymbolKind.Interface,
  EnumTypeDefinition: SymbolKind.Enum,
  EnumValueDefinition: SymbolKind.EnumMember,
  FieldDefinition: SymbolKind.Field,
  Field: SymbolKind.Field,
  InputValueDefinition: SymbolKind.Property,
};

function paraSimbolo(arvore: OutlineTree): DocumentSymbol {
  const inicio = { line: arvore.startPosition.line, character: arvore.startPosition.character };
  const fim = arvore.endPosition === undefined ? inicio : { line: arvore.endPosition.line, character: arvore.endPosition.character };
  const range = { start: inicio, end: fim };
  return {
    name: arvore.representativeName ?? arvore.plainText ?? arvore.kind,
    kind: TIPO_DO_SIMBOLO[arvore.kind] ?? SymbolKind.Variable,
    range,
    selectionRange: range,
    children: arvore.children.map(paraSimbolo),
  };
}

conexao.onDocumentSymbol(({ textDocument }): DocumentSymbol[] => {
  const documento = abertos.get(textDocument.uri);
  if (documento === undefined) return [];
  return (getOutline(documento.getText())?.outlineTrees ?? []).map(paraSimbolo);
});

abertos.listen(conexao);
conexao.listen();
