// O que a interface vê de um terminal (F-05; fatia 05): a aba. Puro: sem Node, sem DOM e sem zod (D-139) — os esquemas dos
// canais (`canais-terminais.ts`) conferem estas formas com `satisfies`. Nunca leva caminho, shell, argumentos, ambiente nem
// PID (R-05.15): só o que a aba mostra.
import { nomeDoTerminal } from '../textos';

/** Estados do terminal para a interface (spec, "Vocabulário e estados"): a queda do processo de terminais é `encerrado`. */
export const ESTADOS_DA_ABA = ['iniciando', 'vivo', 'encerrando', 'encerrado', 'falha-ao-iniciar'] as const;
export type EstadoDaAba = (typeof ESTADOS_DA_ABA)[number];

/**
 * Faixa acima do terminal de uma aba recriada na partida (F-19, R-19.6, R-19.7): a sessão do Claude que não retomou sozinha
 * (sem confiança ou sem `claude` resolvido) ou o programa que rodava quando o Mimic fechou. Some ao retomar, ao dispensar e
 * quando algo roda na aba.
 */
export const FAIXAS_DA_ABA = ['sessao-a-retomar', 'rodava'] as const;
export type FaixaDaAba = (typeof FAIXAS_DA_ABA)[number] | null;

export interface AbaDeTerminal {
  id: string;
  /** O N de "pwsh N": o menor número livre entre as abas do projeto (R-05.9). */
  numero: number;
  estado: EstadoDaAba;
  /** O shell tem pelo menos um descendente vivo (D-047); só é verdadeiro com o terminal vivo. */
  emExecucao: boolean;
  /** Código de saída do shell que terminou sozinho (R-05.11); `null` nos demais casos. */
  codigoSaida: number | null;
  /** Encerrado pela queda do processo de terminais (a linha da aba é outra). */
  porQueda: boolean;
  /** `<motivo>` da lista da spec, só em `falha-ao-iniciar`. */
  motivo: string | null;
  /** Faixa da aba recriada na partida (R-19.6, R-19.7), ou `null`. */
  faixa: FaixaDaAba;
  /**
   * É a aba ativa que o principal conhece para o projeto (a guardada em `terminais.json` ou a última que a interface avisou).
   * A interface só a usa quando o projeto aparece na tela pela primeira vez (partida, recarga): as abas recriadas voltam com a
   * ativa de antes, sem a interface escolher outra (R-19.5).
   */
  ativa: boolean;
  /**
   * Quantas abas guardadas deste projeto ficaram de fora da restauração (só as 20 primeiras voltam, R-19.7); o mesmo número em
   * todas as abas do projeto, 0 se nenhuma ficou. A área de terminais mostra a faixa "Só as 20 primeiras abas voltaram".
   */
  naoVoltaram: number;
  /**
   * R-17.13: o shell desta aba nasceu com outro perfil que não o atual do workspace do projeto (trocado o perfil ou movido o
   * projeto) e continua com ele até ser reiniciado: a aba ganha a marca "perfil anterior". Nunca diz qual perfil.
   */
  perfilAnterior: boolean;
}

/** Evento `terminais.mudou`: as abas do projeto, na ordem da barra de abas. */
export interface TerminaisDoProjeto {
  projetoId: string;
  terminais: AbaDeTerminal[];
}

/** Teto de abas de terminal por projeto aceito pelo contrato (a garantia de desempenho é 3 por projeto, D-065). */
export const LIMITE_DE_TERMINAIS_POR_PROJETO = 64;

/** Quantos caracteres do título do programa cabem na aba antes das reticências (R-05.8: texto puro truncado). */
export const LIMITE_DO_TITULO_NA_ABA = 32;
/** Quanto do título é guardado para a dica da aba cortada. */
export const LIMITE_DO_TITULO_GUARDADO = 256;

/** O menor número a partir de 1 que nenhuma aba do projeto usa (R-05.9). */
export function menorNumeroLivre(usados: Iterable<number>): number {
  const ocupados = new Set(usados);
  let numero = 1;
  while (ocupados.has(numero)) numero++;
  return numero;
}

/**
 * Faixas de código que não aparecem ou mudam a ordem do texto: controles C0 e C1, espaços de largura zero, marcas e
 * isolamentos de direção, separadores de linha e de parágrafo e a marca de ordem de bytes. Em números, não em literais,
 * para o arquivo não levar caractere invisível.
 */
const FAIXAS_INVISIVEIS: ReadonlyArray<readonly [number, number]> = [
  [0x00, 0x1f],
  [0x7f, 0x9f],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
  [0x2060, 0x2069],
  [0xfeff, 0xfeff],
];

function invisivel(codigo: number): boolean {
  return FAIXAS_INVISIVEIS.some(([inicio, fim]) => codigo >= inicio && codigo <= fim);
}

/**
 * O título que o programa definiu, como texto puro (R-05.8, D-051): sem caracteres de controle nem de formatação invisível
 * (inclusive os de direção, que inverteriam o texto da aba), espaços seguidos viram um e o resto é cortado no teto guardado.
 * Vazio depois da limpeza: `null` (a aba volta a "pwsh N").
 */
export function limparTitulo(titulo: string): string | null {
  const limpo = [...titulo]
    .map((caractere) => (invisivel(caractere.codePointAt(0) ?? 0) ? ' ' : caractere))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  if (limpo === '') return null;
  return [...limpo].slice(0, LIMITE_DO_TITULO_GUARDADO).join('');
}

/** O título é o do próprio shell: o caminho ou o nome do `pwsh.exe` ou do `powershell.exe`. */
const TITULO_DO_SHELL = /(^|[\\/])(pwsh|powershell)(\.exe)?$/i;
/** Prefixo que o Windows põe no título do console de um processo elevado. */
const PREFIXO_DE_ADMINISTRADOR = /^(Administrador|Administrator): /;

/**
 * O título que vale como nome da aba (R-05.9). O console do Windows já nasce com um título, o caminho do executável do
 * shell, e volta a ele quando o programa termina: isso não é "título definido pelo programa", e a aba fica em "pwsh N".
 */
export function tituloDoPrograma(titulo: string): string | null {
  const limpo = limparTitulo(titulo);
  if (limpo === null) return null;
  return TITULO_DO_SHELL.test(limpo.replace(PREFIXO_DE_ADMINISTRADOR, '')) ? null : limpo;
}

/** Corta em caracteres visíveis (não em unidades UTF-16), com reticências no fim. */
export function truncar(texto: string, limite: number): string {
  const caracteres = [...texto];
  return caracteres.length <= limite ? texto : `${caracteres.slice(0, Math.max(1, limite - 1)).join('')}…`;
}

/** Nome da aba (R-05.9): o título do programa (já limpo por `limparTitulo`); sem título, "pwsh N". */
export function nomeCompletoDaAba(aba: Pick<AbaDeTerminal, 'numero'>, titulo: string | null): string {
  return titulo ?? nomeDoTerminal(aba.numero);
}

/** O nome como cabe na aba: cortado com reticências. */
export function nomeDaAba(aba: Pick<AbaDeTerminal, 'numero'>, titulo: string | null): string {
  return truncar(nomeCompletoDaAba(aba, titulo), LIMITE_DO_TITULO_NA_ABA);
}

/**
 * A aba que fica ativa quando a lista muda: a mesma, se continua lá; senão a que ocupa a posição da que saiu (ao reiniciar,
 * o terminal novo entra no lugar do antigo; ao fechar, é a vizinha da direita, ou a última). Lista vazia: `null`.
 */
export function abaAtivaDepoisDe(antes: readonly string[], ativaId: string | null, agora: readonly string[]): string | null {
  if (agora.length === 0) return null;
  if (ativaId !== null && agora.includes(ativaId)) return ativaId;
  const posicao = ativaId === null ? -1 : antes.indexOf(ativaId);
  if (posicao < 0) return agora[0]!;
  return agora[Math.min(posicao, agora.length - 1)]!;
}

/** A aba vizinha (Ctrl+PageDown: 1; Ctrl+PageUp: -1), dando a volta (R-05.14). Com uma aba só, ela mesma. */
export function abaVizinha(ids: readonly string[], ativaId: string | null, sentido: 1 | -1): string | null {
  if (ids.length === 0) return null;
  const posicao = ativaId === null ? -1 : ids.indexOf(ativaId);
  if (posicao < 0) return sentido === 1 ? ids[0]! : ids[ids.length - 1]!;
  return ids[(posicao + sentido + ids.length) % ids.length]!;
}
