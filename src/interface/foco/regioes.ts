// Modelo das regiões e do foco (R-06.15, R-06.8, R-06.9, R-06.13), em regras puras. Quem lê o DOM e move o foco é
// `focar.ts`; quem decide para onde é daqui.
import type { Visao } from '../estado/contrato';
import { ladoDaRegiao as ladoDe, REGIOES, type Regiao } from '../estado/regiao';
import type { Lado } from '../visoes/layout';

/**
 * A região seguinte (`sentido` 1, F6) ou a anterior (-1, Shift+F6) entre as `visiveis`, na ordem da janela (`REGIOES`: a
 * barra de título é a primeira, R-06.15), dando a volta. `atual` fora da lista (escondida, ou `null` sem foco em região)
 * conta pela posição que teria. Sem região visível, `null`.
 */
export function proximaRegiao(atual: Regiao | null, visiveis: readonly Regiao[], sentido: 1 | -1): Regiao | null {
  const ordenadas = REGIOES.filter((r) => visiveis.includes(r));
  if (ordenadas.length === 0) return null;
  if (atual === null) return sentido === 1 ? ordenadas[0]! : ordenadas[ordenadas.length - 1]!;
  const posicao = REGIOES.indexOf(atual);
  if (sentido === 1) return ordenadas.find((r) => REGIOES.indexOf(r) > posicao) ?? ordenadas[0]!;
  return [...ordenadas].reverse().find((r) => REGIOES.indexOf(r) < posicao) ?? ordenadas[ordenadas.length - 1]!;
}

/** O lado da área principal da região (as abas do terminal são do lado do terminal), ou `null` fora dela. */
export function ladoDaRegiao(regiao: Regiao | null): Lado | null {
  return ladoDe(regiao);
}

/**
 * Para que lado vai o foco ao entrar na visão `para`, vindo de `de` (R-06.13: a visão escondida nunca tem foco; trocar de
 * visão leva o foco ao que apareceu). Editor e Terminal: o próprio. Dividir: o lado em que o foco já estava (os dois
 * continuam na tela); com o foco fora da área, o último lado lembrado e, sem ele, o da visão de antes.
 */
export function ladoAoEntrarEm(para: Visao, de: Visao, ladoComFoco: Lado | null, ladoLembrado: Lado | null): Lado {
  if (para !== 'dividir') return para;
  return ladoComFoco ?? ladoLembrado ?? (de === 'terminal' ? 'terminal' : 'editor');
}

/** Ctrl+Shift+J (R-06.8, R-06.13): liga Dividir; desligado, volta à visão do lado com foco (sem lado, o editor). */
export function aoAlternarDividir(atual: Visao, ladoComFoco: Lado | null, ladoLembrado: Lado | null): { visao: Visao; lado: Lado } {
  if (atual === 'dividir') {
    const lado = ladoComFoco ?? ladoLembrado ?? 'editor';
    return { visao: lado, lado };
  }
  return { visao: 'dividir', lado: ladoAoEntrarEm('dividir', atual, ladoComFoco, ladoLembrado) };
}

/**
 * Ctrl+' (R-06.8): alterna entre editor e terminal, trocando a visão; em Dividir, troca o lado do foco. Com o foco fora dos
 * dois lados (na árvore, numa barra), o atalho vai ao editor em qualquer visão (CA-D.1): na visão Editor só leva o foco a
 * ele, sem trocar para Terminal. Sem terminal, a visão Terminal mostra "Novo terminal (Ctrl+Shift+')", e quem trata o
 * atalho cria um (R-06.8; `AreaPrincipal`).
 */
export function aoAlternarEditorETerminal(atual: Visao, ladoComFoco: Lado | null): { visao: Visao; lado: Lado } {
  if (atual === 'editor') return ladoComFoco === null ? { visao: 'editor', lado: 'editor' } : { visao: 'terminal', lado: 'terminal' };
  if (atual === 'terminal') return { visao: 'editor', lado: 'editor' };
  return { visao: 'dividir', lado: ladoComFoco === 'editor' ? 'terminal' : 'editor' };
}
