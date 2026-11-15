// O que a inteligência de linguagem da fatia 14 lê do disco (R-15.14, R-15.19, R-15.20), em `arquivos/` porque toca o disco:
// o texto de uma biblioteca do Mimic (a pasta virtual somente leitura, D-230), a linha de cada referência num arquivo sem aba
// (D-231) e se o projeto usa Prettier (D-233). Tudo passa pelo confinamento por caminho real (`localizarArquivo`), com
// tamanho limitado. O conteúdo lido nunca vai para o log.
import { readdir } from 'node:fs/promises';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import type { ItemDeConfianca } from '../../compartilhado/linguagem/contrato';
import { lerArquivoLocalizado, localizarArquivo } from './arquivo-de-texto';

/** A maior biblioteca que abre (a `lib.dom.d.ts` do TypeScript tem cerca de 2 MiB). */
const LIMITE_DA_BIBLIOTECA = 5 * 1_048_576;
/** Só declarações: é o que a pasta das bibliotecas tem para ler (nunca os servidores nem o `node.exe`). */
const EXTENSAO_DA_BIBLIOTECA = /\.d\.[cm]?ts$/i;
const LIMITE_DO_ARQUIVO_DOS_TRECHOS = 5 * 1_048_576;
const LIMITE_DO_TRECHO = 300;

/** O texto de uma biblioteca do Mimic, pelo relativo dentro da pasta `linguagem/` (`pasta`). */
export async function lerBiblioteca(pasta: string, relativo: string): Promise<Resultado<string>> {
  if (!EXTENSAO_DA_BIBLIOTECA.test(relativo)) return falha('ENTRADA_INVALIDA');
  const local = await localizarArquivo(pasta, relativo);
  if (!local.ok) return local;
  const lido = await lerArquivoLocalizado(local.valor, LIMITE_DA_BIBLIOTECA);
  if (!lido.ok) return lido;
  if (lido.valor.bytes === null) return falha('ENTRADA_INVALIDA');
  return ok(lido.valor.bytes.toString('utf8'));
}

/**
 * A linha (cortada, sem os espaços da ponta) de cada número pedido (a partir de 0) num arquivo do projeto, para a lista de
 * referências. Arquivo que não abre ou grande demais volta sem trechos.
 */
export async function lerTrechos(raiz: string, relativo: string, linhas: readonly number[]): Promise<Map<number, string>> {
  const trechos = new Map<number, string>();
  const local = await localizarArquivo(raiz, relativo);
  if (!local.ok) return trechos;
  const lido = await lerArquivoLocalizado(local.valor, LIMITE_DO_ARQUIVO_DOS_TRECHOS);
  if (!lido.ok || lido.valor.bytes === null) return trechos;
  const todas = lido.valor.bytes.toString('utf8').split(/\r\n|\r|\n/);
  for (const numero of linhas) {
    const linha = todas[numero];
    if (linha !== undefined) trechos.set(numero, linha.trim().slice(0, LIMITE_DO_TRECHO));
  }
  return trechos;
}

const ARQUIVOS_DO_PRETTIER = /^(\.prettierrc(\.(json|json5|ya?ml|toml|js|cjs|mjs|ts|cts|mts))?|prettier\.config\.(js|cjs|mjs|ts|cts|mts))$/i;

/**
 * O projeto tem Prettier configurado (R-15.20, D-233): um arquivo de configuração do Prettier na raiz, ou `prettier` no
 * `package.json` da raiz (a chave de configuração ou uma dependência). Só a raiz: subpastas não contam.
 */
/** Um `package.json` da pasta do projeto como objeto; `null` se não há, é grande demais ou não é JSON de objeto. */
async function lerPacote(raiz: string, relativo: string): Promise<Record<string, unknown> | null> {
  const local = await localizarArquivo(raiz, relativo);
  if (!local.ok) return null;
  const lido = await lerArquivoLocalizado(local.valor, 1_048_576);
  if (!lido.ok || lido.valor.bytes === null) return null;
  try {
    const pacote: unknown = JSON.parse(lido.valor.bytes.toString('utf8'));
    return pacote !== null && typeof pacote === 'object' && !Array.isArray(pacote) ? (pacote as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** O primeiro número de um texto de versão ou de faixa (`7.0.2`, `^7.0.0`, `~6.0`, `npm:typescript@7.0.2`). */
const numeroMaior = (texto: unknown): number | null => {
  if (typeof texto !== 'string') return null;
  const achado = /(?:^|[^\d.])(\d{1,3})(?!\d)/.exec(texto.replace(/^npm:typescript@/, ''));
  return achado ? Number(achado[1]) : null;
};

/**
 * O número maior do TypeScript do projeto (R-15.9, D-241), só lendo arquivos dentro da pasta (pelo caminho real): primeiro a
 * versão instalada em `node_modules\typescript\package.json`; sem ela, a faixa declarada no `package.json` da raiz. `null`
 * se nenhum dos dois diz. Nada da pasta é executado.
 */
export async function versaoMaiorDoTypeScript(raiz: string): Promise<number | null> {
  const instalado = await lerPacote(raiz, 'node_modules\\typescript\\package.json');
  const daInstalacao = numeroMaior(instalado?.version);
  if (daInstalacao !== null) return daInstalacao;
  const pacote = await lerPacote(raiz, 'package.json');
  for (const chave of ['devDependencies', 'dependencies', 'peerDependencies']) {
    const lista = pacote?.[chave];
    if (lista !== null && typeof lista === 'object') {
      const declarado = numeroMaior((lista as Record<string, unknown>).typescript);
      if (declarado !== null) return declarado;
    }
  }
  return null;
}

/** Configuração do ESLint na raiz (plana, do ESLint 9 em diante, ou a antiga `.eslintrc`). */
const ARQUIVOS_DO_ESLINT = /^(eslint\.config\.(js|cjs|mjs|ts|cts|mts)|\.eslintrc(\.(js|cjs|json|ya?ml))?)$/i;

/** Os programas da pasta que a confiança libera (R-15.8, D-244): caminho real, confinado à pasta; `null` o que não existe. */
export interface ProgramasDoProjeto {
  /** `node_modules\typescript\lib\tsserver.js` do TypeScript 6 do projeto. */
  tsserver: string | null;
  /** `tsc.exe` do TypeScript 7 do projeto (o pacote da plataforma). */
  tsc7: string | null;
  /** O `python.exe` do ambiente do projeto (`.venv` ou `venv`). */
  python: string | null;
}

/** Caminho real de um arquivo da pasta, se existe e não sai dela; `null` no resto. Nada é executado. */
async function arquivoDaPasta(raiz: string, relativo: string): Promise<string | null> {
  const local = await localizarArquivo(raiz, relativo);
  return local.ok ? local.valor.real : null;
}

/** O `python.exe` do ambiente do projeto, procurado só em `.venv` e `venv` da raiz. */
const pythonDoProjeto = async (raiz: string): Promise<string | null> =>
  (await arquivoDaPasta(raiz, '.venv\\Scripts\\python.exe')) ?? (await arquivoDaPasta(raiz, 'venv\\Scripts\\python.exe'));

/**
 * Os programas do projeto que só rodam com confiança (D-244), só lendo a pasta: o TypeScript 6 ou 7 instalado em
 * `node_modules` e o interpretador do ambiente do Python. Quem chama só chama em projeto confiável.
 */
export async function programasDoProjeto(raiz: string): Promise<ProgramasDoProjeto> {
  const [tsserver, tsc7, python] = await Promise.all([
    arquivoDaPasta(raiz, 'node_modules\\typescript\\lib\\tsserver.js'),
    arquivoDaPasta(raiz, 'node_modules\\@typescript\\typescript-win32-x64\\lib\\tsc.exe'),
    pythonDoProjeto(raiz),
  ]);
  return { tsserver, tsc7, python };
}

/**
 * O que a pasta tem e só roda com confiança (R-15.8, CA-D.5, D-243), para a faixa do modo restrito: configuração do ESLint
 * na raiz; `tailwindcss` entre as dependências do `package.json` da raiz (CA-15.6); o TypeScript 6 ou 7 instalado em
 * `node_modules` (a faixa da D-091; o 5 e anteriores usam o embutido de todo jeito); o ambiente do Python em `.venv` ou
 * `venv`. Só a raiz conta, e só lendo.
 */
export async function itensQuePedemConfianca(raiz: string): Promise<ItemDeConfianca[]> {
  const itens: ItemDeConfianca[] = [];
  const nomes = await readdir(raiz).catch(() => null);
  if (nomes === null) return itens;
  const pacote = await lerPacote(raiz, 'package.json');
  if (nomes.some((nome) => ARQUIVOS_DO_ESLINT.test(nome)) || (pacote !== null && pacote.eslintConfig !== undefined)) itens.push('eslint');
  const dependencias = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].map((chave) => pacote?.[chave]);
  if (dependencias.some((lista) => lista !== null && typeof lista === 'object' && Object.hasOwn(lista, 'tailwindcss'))) itens.push('tailwind');
  const instalado = numeroMaior((await lerPacote(raiz, 'node_modules\\typescript\\package.json'))?.version);
  if (instalado === 6 || instalado === 7) itens.push('typescript');
  if ((await pythonDoProjeto(raiz)) !== null) itens.push('python');
  return itens;
}

export async function usaPrettier(raiz: string): Promise<boolean> {
  try {
    const nomes = await readdir(raiz);
    if (nomes.some((nome) => ARQUIVOS_DO_PRETTIER.test(nome))) return true;
  } catch {
    return false;
  }
  const local = await localizarArquivo(raiz, 'package.json');
  if (!local.ok) return false;
  const lido = await lerArquivoLocalizado(local.valor, 1_048_576);
  if (!lido.ok || lido.valor.bytes === null) return false;
  try {
    const pacote = JSON.parse(lido.valor.bytes.toString('utf8')) as Record<string, unknown>;
    if (pacote.prettier !== undefined) return true;
    return ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].some((chave) => {
      const lista = pacote[chave];
      return lista !== null && typeof lista === 'object' && Object.hasOwn(lista, 'prettier');
    });
  } catch {
    return false;
  }
}
