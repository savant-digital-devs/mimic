// O realce dos blocos de código do preview de Markdown (R-11.1), com as mesmas gramáticas e os mesmos cinco grupos de cor do
// editor (D-063). O código vira uma lista de pedaços de texto com o nome de um grupo: quem desenha põe cada pedaço num
// `<span>` de classe fixa. O nome da linguagem escrito no documento não vai para atributo nem classe nenhuma (CA-11.3, "nome
// de linguagem com aspas"): só escolhe, por uma tabela fechada, uma das linguagens que o editor conhece.
import type { Parser } from '@lezer/common';
import { highlightTree, tagHighlighter } from '@lezer/highlight';
import { GRUPOS_DO_REALCE, suporteDaLinguagem, type GrupoDoRealce } from '../editor/gramaticas';
import { linguagemDoArquivo, type IdDeLinguagem } from '../editor/linguagens';

export interface PedacoDeCodigo {
  texto: string;
  /** O grupo de cor do pedaço, ou `null` para o que fica na cor do texto. */
  grupo: GrupoDoRealce | null;
}

/** Acima disto o bloco aparece sem realce (analisar um bloco enorme a cada tecla travaria o preview). */
export const LIMITE_DO_REALCE = 100_000;

/** Nomes que as pessoas escrevem na cerca e que não são a extensão do arquivo. */
const APELIDOS: Readonly<Record<string, IdDeLinguagem>> = {
  typescript: 'typescript',
  javascript: 'javascript',
  node: 'javascript',
  json5: 'json',
  xml: 'html',
  svg: 'html',
  scss: 'css',
  python: 'python',
  shell: 'shell',
  zsh: 'shell',
  console: 'shell',
  powershell: 'powershell',
  pwsh: 'powershell',
};

/** A linguagem de um bloco pelo que vem depois da cerca; o que não é um nome simples e conhecido é "Texto simples". */
export function linguagemDoBloco(info: string): IdDeLinguagem {
  const nome = info.trim().toLowerCase();
  if (!/^[a-z0-9+#.-]{1,24}$/.test(nome)) return 'texto';
  return APELIDOS[nome] ?? linguagemDoArquivo(`bloco.${nome}`);
}

const GRUPOS = Object.keys(GRUPOS_DO_REALCE) as GrupoDoRealce[];
const realcador = tagHighlighter(GRUPOS.map((grupo) => ({ tag: [...GRUPOS_DO_REALCE[grupo]], class: grupo })));

const analisadores = new Map<IdDeLinguagem, Parser | null>();

function analisadorDe(linguagem: IdDeLinguagem): Parser | null {
  if (!analisadores.has(linguagem)) {
    const suporte = suporteDaLinguagem(linguagem);
    analisadores.set(linguagem, suporte === null ? null : 'language' in suporte ? suporte.language.parser : suporte.parser);
  }
  return analisadores.get(linguagem) ?? null;
}

/** O código em pedaços, na ordem; juntos, os textos dão exatamente o código recebido. */
export function realcarCodigo(texto: string, linguagem: IdDeLinguagem): PedacoDeCodigo[] {
  const analisador = texto.length > LIMITE_DO_REALCE ? null : analisadorDe(linguagem);
  if (analisador === null || texto === '') return [{ texto, grupo: null }];
  const pedacos: PedacoDeCodigo[] = [];
  let posicao = 0;
  try {
    highlightTree(analisador.parse(texto), realcador, (de, ate, classes) => {
      if (de > posicao) pedacos.push({ texto: texto.slice(posicao, de), grupo: null });
      // Com mais de uma marca no mesmo trecho vale a primeira das cinco (a classe aqui é o próprio nome do grupo).
      const grupo = GRUPOS.find((g) => classes.split(' ').includes(g)) ?? null;
      pedacos.push({ texto: texto.slice(de, ate), grupo });
      posicao = ate;
    });
  } catch {
    // Gramática que não analisa fora de um editor: o bloco aparece sem realce.
    return [{ texto, grupo: null }];
  }
  if (posicao < texto.length) pedacos.push({ texto: texto.slice(posicao), grupo: null });
  return pedacos;
}
