import { CORES_DE_PROJETO, type CorDeProjeto } from './cores';

// Regras puras do projeto: iniciais (R-01.5), próxima cor (R-01.6) e nome (R-07.3, D-109). Sem E/S, sem DOM.

export const LIMITE_DO_NOME = 40;

const segmentador = new Intl.Segmenter('pt-BR', { granularity: 'grapheme' });
const grafemas = (texto: string): string[] => Array.from(segmentador.segment(texto), (s) => s.segment);

// Bidi_Control: ALM (U+061C), LRM e RLM (U+200E, U+200F), encaixes U+202A a U+202E e isolamentos U+2066 a U+2069.
const CONTROLE_E_DIRECAO = /[\p{Cc}\p{Bidi_Control}]/gu;
const SEM_VISIBILIDADE = /^[\p{White_Space}\p{Cf}]*$/u;
const ALFANUMERICO = /^[\p{L}\p{N}]/u;

/** Normaliza em NFC e remove caracteres de controle e marcas de direção. */
export function limparNome(texto: string): string {
  return texto.normalize('NFC').replace(CONTROLE_E_DIRECAO, '');
}

/** Quantidade de caracteres visíveis (grafemas). */
export function contarVisiveis(texto: string): number {
  return grafemas(texto).length;
}

function aparar(texto: string): string {
  return texto.replace(/^\p{White_Space}+|\p{White_Space}+$/gu, '');
}

export function validarNome(texto: string): { ok: true; nome: string } | { ok: false; erro: 'vazio' | 'longo' } {
  const nome = aparar(limparNome(texto));
  if (SEM_VISIBILIDADE.test(nome)) return { ok: false, erro: 'vazio' };
  if (contarVisiveis(nome) > LIMITE_DO_NOME) return { ok: false, erro: 'longo' };
  return { ok: true, nome };
}

/** Cortar antes de limpar custa pouco: o texto do disco pode ter milhões de caracteres, então só se segmenta um prefixo. */
function limpoECortado(texto: string): string {
  const limpo = aparar(limparNome(texto.length > 4096 ? texto.slice(0, 4096) : texto));
  if (SEM_VISIBILIDADE.test(limpo)) return '';
  return aparar(grafemas(limpo).slice(0, LIMITE_DO_NOME).join(''));
}

/** D-109: nome sempre exibível. Sem grafema visível, vale o último componente da pasta; sem nada, "Projeto". */
export function nomeSeguro(nome: string, pasta: string): string {
  const doNome = limpoECortado(nome);
  if (doNome !== '') return doNome;
  const componentes = pasta.split(/[\\/]+/).filter((c) => c !== '');
  const daPasta = limpoECortado(componentes[componentes.length - 1] ?? '');
  return daPasta !== '' ? daPasta : 'Projeto';
}

/** R-01.5: dois primeiros grafemas alfanuméricos em maiúsculas; sem nenhum, os dois primeiros visíveis. */
export function iniciais(nome: string): string {
  const visiveis = grafemas(limparNome(nome)).filter((g) => !SEM_VISIBILIDADE.test(g));
  const alfanumericos = visiveis.filter((g) => ALFANUMERICO.test(g));
  const escolhidos = alfanumericos.length > 0 ? alfanumericos.slice(0, 2) : visiveis.slice(0, 2);
  return escolhidos.map((g) => g.toLocaleUpperCase('pt-BR')).join('');
}

/** R-01.6: a menor chave livre; com as 8 em uso, a menos usada (empate pela menor chave). */
export function proximaCor(emUso: readonly CorDeProjeto[]): CorDeProjeto {
  const usos = new Map<CorDeProjeto, number>(CORES_DE_PROJETO.map((c) => [c, 0]));
  for (const cor of emUso) usos.set(cor, (usos.get(cor) ?? 0) + 1);
  let melhor: CorDeProjeto = CORES_DE_PROJETO[0];
  for (const cor of CORES_DE_PROJETO) {
    if ((usos.get(cor) ?? 0) < (usos.get(melhor) ?? 0)) melhor = cor;
  }
  return melhor;
}
