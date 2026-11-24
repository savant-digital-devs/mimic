// Servidor de ESLint do Mimic (D-085 item 5, D-245): mínimo, só problemas. Roda no `node.exe` embutido, um processo por
// projeto, e o supervisor só o inicia em pasta confiável com configuração do ESLint na raiz (R-15.8, CA-15.6). Carrega o
// `eslint` instalado no próprio projeto, resolvido a partir da raiz (a pasta de `rootUri`), e confere cada documento aberto
// com o texto da aba, sem gravar nada: sem `fix`, sem cache em disco. A configuração e as extensões do projeto rodam aqui:
// é o código da pasta que a confiança libera. Sem rede própria: nenhum módulo de rede é importado.
//
// Projeto sem `eslint` instalado, configuração quebrada ou arquivo ignorado pela configuração: nenhum problema publicado (o
// motivo fica só na saída de erro, que o supervisor descarta). As mensagens vêm como o ESLint as escreve (D-089 item 6).
//
// Este arquivo vira `linguagem/eslint.cjs`, com as dependências dentro (scripts/build-servidores.mjs).
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createConnection, DiagnosticSeverity, ProposedFeatures, TextDocuments, TextDocumentSyncKind, type Diagnostic, type InitializeResult } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';

/** Espera depois da última alteração: digitar não gera uma conferência por tecla. */
const ATRASO_DA_CONFERENCIA_MS = 300;
const MAXIMO_DE_PROBLEMAS = 500;

/** O pedaço da API do ESLint que o servidor usa (o `ESLint` do 8 em diante, configuração plana ou antiga). */
interface ResultadoDoEslint {
  messages: { ruleId: string | null; severity: number; message: string; line?: number; column?: number; endLine?: number; endColumn?: number }[];
}
interface Eslint {
  lintText(texto: string, opcoes: { filePath: string }): Promise<ResultadoDoEslint[]>;
  isPathIgnored(caminho: string): Promise<boolean>;
}
type ClasseDoEslint = new (opcoes: { cwd: string }) => Eslint;
interface ModuloDoEslint {
  ESLint?: ClasseDoEslint;
  loadESLint?: (opcoes: { cwd: string }) => Promise<ClasseDoEslint>;
}

const conexao = createConnection(ProposedFeatures.all);
const documentos = new TextDocuments(TextDocument);
let raiz: string | null = null;
let eslint: Promise<Eslint | null> | null = null;

/** O ESLint do projeto, carregado uma vez: `loadESLint` escolhe a configuração plana ou a antiga, como a linha de comando. */
function eslintDoProjeto(): Promise<Eslint | null> {
  eslint ??= (async () => {
    if (raiz === null) return null;
    try {
      const resolvido = createRequire(join(raiz, 'package.json')).resolve('eslint');
      const modulo = (await import(/* @vite-ignore */ pathToFileURL(resolvido).href)) as ModuloDoEslint & { default?: ModuloDoEslint };
      const api = modulo.loadESLint || modulo.ESLint ? modulo : (modulo.default ?? modulo);
      const Classe = api.loadESLint ? await api.loadESLint({ cwd: raiz }) : api.ESLint;
      return Classe ? new Classe({ cwd: raiz }) : null;
    } catch (erro) {
      process.stderr.write(`eslint indisponível: ${erro instanceof Error ? erro.message : String(erro)}\n`);
      return null;
    }
  })();
  return eslint;
}

const gravidade = (valor: number): DiagnosticSeverity => (valor >= 2 ? DiagnosticSeverity.Error : DiagnosticSeverity.Warning);

async function conferir(documento: TextDocument): Promise<void> {
  const versao = documento.version;
  const instancia = await eslintDoProjeto();
  let problemas: Diagnostic[] = [];
  if (instancia) {
    try {
      const arquivo = fileURLToPath(documento.uri);
      if (!(await instancia.isPathIgnored(arquivo))) {
        const [resultado] = await instancia.lintText(documento.getText(), { filePath: arquivo });
        problemas = (resultado?.messages ?? []).slice(0, MAXIMO_DE_PROBLEMAS).map((mensagem) => {
          const linha = Math.max(0, (mensagem.line ?? 1) - 1);
          const coluna = Math.max(0, (mensagem.column ?? 1) - 1);
          return {
            range: {
              start: { line: linha, character: coluna },
              end: { line: Math.max(linha, (mensagem.endLine ?? mensagem.line ?? 1) - 1), character: Math.max(0, (mensagem.endColumn ?? mensagem.column ?? 1) - 1) },
            },
            severity: gravidade(mensagem.severity),
            message: mensagem.message,
            source: 'eslint',
            ...(mensagem.ruleId ? { code: mensagem.ruleId } : {}),
          };
        });
      }
    } catch (erro) {
      process.stderr.write(`eslint falhou: ${erro instanceof Error ? erro.message : String(erro)}\n`);
    }
  }
  // O texto mudou durante a conferência: a próxima conferência publica.
  if (documentos.get(documento.uri)?.version !== versao) return;
  void conexao.sendDiagnostics({ uri: documento.uri, version: versao, diagnostics: problemas });
}

const espera = new Map<string, NodeJS.Timeout>();
function agendar(documento: TextDocument): void {
  clearTimeout(espera.get(documento.uri));
  espera.set(
    documento.uri,
    setTimeout(() => {
      espera.delete(documento.uri);
      const atual = documentos.get(documento.uri);
      if (atual) void conferir(atual);
    }, ATRASO_DA_CONFERENCIA_MS),
  );
}

conexao.onInitialize((parametros): InitializeResult => {
  raiz = parametros.rootUri ? fileURLToPath(parametros.rootUri) : null;
  // O processo roda na raiz do projeto, como a linha de comando do ESLint: configurações que resolvem caminho pelo diretório
  // atual (o `parserOptions.project: 'tsconfig.json'` do @typescript-eslint, sem `tsconfigRootDir`) acham os arquivos do
  // projeto, e não os da pasta `linguagem` do Mimic. Um processo por projeto: mudar o diretório não afeta outro.
  if (raiz !== null) {
    try {
      process.chdir(raiz);
    } catch (erro) {
      process.stderr.write(`raiz inacessível: ${erro instanceof Error ? erro.message : String(erro)}\n`);
    }
  }
  return { capabilities: { textDocumentSync: TextDocumentSyncKind.Incremental }, serverInfo: { name: 'eslint-do-mimic' } };
});

documentos.onDidOpen(({ document }) => agendar(document));
documentos.onDidChangeContent(({ document }) => agendar(document));
documentos.onDidClose(({ document }) => {
  clearTimeout(espera.get(document.uri));
  espera.delete(document.uri);
  void conexao.sendDiagnostics({ uri: document.uri, diagnostics: [] });
});

documentos.listen(conexao);
conexao.listen();
