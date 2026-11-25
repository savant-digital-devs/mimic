// D-275: o arquivo que o Mimic abre por baixo, ao abrir o projeto, para o TypeScript indexar antes do primeiro Ctrl+clique.
// Só projeto com `tsconfig.json` (ou `jsconfig.json`) na raiz. Procura um `.ts`/`.tsx` (não declaração) em `src/`, depois na
// raiz, em largura e com tetos: poucas pastas lidas, sem `node_modules`, `.git` nem saídas de build. O texto lido nunca vai
// para o log e tem teto de tamanho.
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { lerArquivoLocalizado, localizarArquivo } from './arquivo-de-texto';
import { lerPastaParaIndice } from './pasta-para-indice';

const CONFIGURACOES = ['tsconfig.json', 'jsconfig.json'];
const IGNORADAS = new Set(['node_modules', '.git', 'dist', 'build', 'out', 'saida', 'coverage', '.next', '.turbo', '.cache']);
const EXTENSAO = /\.(?:[cm]?ts|tsx)$/i;
const DECLARACAO = /\.d\.[cm]?ts$/i;
/** Nomes preferidos: é o que costuma puxar o projeto inteiro pelos imports. */
const PREFERIDOS = /^(?:main|index|app|server)\.(?:[cm]?ts|tsx)$/i;
const MAXIMO_DE_PASTAS = 40;
const PROFUNDIDADE = 4;
const LIMITE_DO_TEXTO = 512 * 1024;

export interface ArquivoDeAquecimento {
  relativo: string;
  texto: string;
  /** O id de linguagem do protocolo. */
  linguagem: 'typescript' | 'typescriptreact';
}

/** O melhor candidato entre os arquivos de uma pasta: preferidos primeiro, depois o primeiro em ordem. */
export function escolherNaPasta(arquivos: readonly string[]): string | null {
  const candidatos = arquivos.filter((nome) => EXTENSAO.test(nome) && !DECLARACAO.test(nome)).sort();
  return candidatos.find((nome) => PREFERIDOS.test(nome)) ?? candidatos[0] ?? null;
}

const juntar = (pasta: string, nome: string): string => (pasta === '' ? nome : `${pasta}\\${nome}`);

/** Procura em largura a partir de `inicio`, com os tetos; `null` se não achou. */
async function procurar(raiz: string, inicio: string, orcamento: { pastas: number }): Promise<string | null> {
  let nivel = [inicio];
  for (let profundidade = 0; profundidade < PROFUNDIDADE && nivel.length > 0; profundidade++) {
    const proximo: string[] = [];
    for (const pasta of nivel) {
      if (orcamento.pastas <= 0) return null;
      orcamento.pastas--;
      const lida = await lerPastaParaIndice(raiz, pasta);
      if (!lida.ok) continue;
      const escolhido = escolherNaPasta(lida.valor.arquivos);
      if (escolhido) return juntar(pasta, escolhido);
      for (const sub of lida.valor.pastas.sort()) if (!IGNORADAS.has(sub.toLowerCase()) && !sub.startsWith('.')) proximo.push(juntar(pasta, sub));
    }
    nivel = proximo;
  }
  return null;
}

/** O arquivo para aquecer o TypeScript do projeto em `raiz` (caminho real), ou `NAO_ENCONTRADO` se o projeto não é TypeScript. */
export async function arquivoDeAquecimento(raiz: string): Promise<Resultado<ArquivoDeAquecimento>> {
  const topo = await lerPastaParaIndice(raiz, '');
  if (!topo.ok) return topo;
  const nomes = new Set(topo.valor.arquivos.map((n) => n.toLowerCase()));
  if (!CONFIGURACOES.some((c) => nomes.has(c))) return falha('NAO_ENCONTRADO');
  const orcamento = { pastas: MAXIMO_DE_PASTAS };
  const temSrc = topo.valor.pastas.some((p) => p === 'src');
  const relativo = (temSrc ? await procurar(raiz, 'src', orcamento) : null) ?? escolherNaPasta(topo.valor.arquivos) ?? (await procurar(raiz, '', orcamento));
  if (relativo === null) return falha('NAO_ENCONTRADO');
  const local = await localizarArquivo(raiz, relativo);
  if (!local.ok) return local;
  const lido = await lerArquivoLocalizado(local.valor, LIMITE_DO_TEXTO);
  if (!lido.ok) return lido;
  if (lido.valor.bytes === null) return falha('NAO_ENCONTRADO');
  return ok({ relativo, texto: lido.valor.bytes.toString('utf8'), linguagem: /\.tsx$/i.test(relativo) ? 'typescriptreact' : 'typescript' });
}
