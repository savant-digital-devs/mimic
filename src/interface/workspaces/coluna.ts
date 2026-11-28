// O que cada botão da coluna de workspaces mostra e diz (F-17, R-17.1, R-17.17), quantos módulos cabem em janela baixa
// (R-17.2) e para onde vai o foco quando o workspace focado sai da coluna (R-17.15). Puro: sem DOM, para ser testado sem janela.
import type { IconeDeWorkspace } from '../../compartilhado/workspaces';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { IndicadoresDoWorkspace, ProjetoNaBarra, WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import { dicaDoWorkspace, indicadorDeAlerta, indicadorDeExecucao, indicadorDeIndisponivel, indicadorDeVerificando } from '../../compartilhado/textos';
import { atalhoDaPosicao, type AtalhoDoProjeto } from '../projetos/barra';

export interface WorkspaceDescrito {
  id: string;
  icone: IconeDeWorkspace;
  cor: CorDeProjeto;
  ativo: boolean;
  /** A linha da dica: "<nome> · N projetos · Ctrl+N" (com a pasta-raiz depois do nome quando o nome repete). */
  linha: string;
  /** Os indicadores em texto, um por condição presente, com a contagem (R-17.17). */
  estados: string[];
  /** O nome falado: a linha e os estados. */
  rotulo: string;
  atalho: AtalhoDoProjeto | null;
  /** As contagens (sem o projeto ativo): o principal manda indisponível e verificando; execução e alerta saem da interface. */
  indicadores: IndicadoresDoWorkspace;
}

const chaveDoNome = (nome: string): string => nome.trim().toLocaleLowerCase('pt-BR');

/**
 * Descreve os botões na ordem da coluna. `comTerminalEmExecucao` e `comAbaEmAlerta` dizem, por projeto, o estado que só a
 * interface conhece (D-047, R-03.7); o projeto ativo nunca conta (R-17.17). Com dois workspaces de mesmo nome, a dica de cada um
 * leva a pasta-raiz; sem pasta-raiz gravada (workspace criado vazio, ou o "Geral" da migração), a pasta do primeiro projeto dele.
 */
export function descreverWorkspaces(
  workspaces: readonly WorkspaceNaBarra[],
  workspaceAtivoId: string | null,
  projetos: readonly ProjetoNaBarra[],
  projetoAtivoId: string | null,
  comTerminalEmExecucao: (projetoId: string) => boolean,
  comAbaEmAlerta: (projetoId: string) => boolean,
): WorkspaceDescrito[] {
  const vezes = new Map<string, number>();
  for (const w of workspaces) vezes.set(chaveDoNome(w.nome), (vezes.get(chaveDoNome(w.nome)) ?? 0) + 1);
  const caminhoDe = new Map(projetos.map((p) => [p.id, p.caminho]));
  return workspaces.map((w, posicao) => {
    const outros = w.projetoIds.filter((id) => id !== projetoAtivoId);
    const indicadores: IndicadoresDoWorkspace = {
      execucao: outros.filter(comTerminalEmExecucao).length,
      indisponivel: w.indicadores.indisponivel,
      verificando: w.indicadores.verificando,
      alerta: outros.filter(comAbaEmAlerta).length,
    };
    const repetido = (vezes.get(chaveDoNome(w.nome)) ?? 0) > 1;
    const pasta = repetido ? (w.pastaRaiz ?? caminhoDe.get(w.projetoIds[0] ?? '') ?? null) : null;
    const atalho = atalhoDaPosicao(posicao);
    const linha = dicaDoWorkspace(w.nome, w.projetoIds.length, atalho?.texto ?? null, pasta);
    const estados = [
      indicadores.execucao > 0 ? indicadorDeExecucao(indicadores.execucao) : null,
      indicadores.verificando > 0 ? indicadorDeVerificando(indicadores.verificando) : null,
      indicadores.indisponivel > 0 ? indicadorDeIndisponivel(indicadores.indisponivel) : null,
      indicadores.alerta > 0 ? indicadorDeAlerta(indicadores.alerta) : null,
    ].filter((parte): parte is string => parte !== null);
    return {
      id: w.id,
      icone: w.icone,
      cor: w.cor,
      ativo: w.id === workspaceAtivoId,
      linha,
      estados,
      rotulo: [linha, ...estados].join(', '),
      atalho,
      indicadores,
    };
  });
}

/**
 * R-17.2: quantos módulos ficam na coluna com `espaco` px para eles (cada um com `porModulo` px, contando o vão). Cabendo todos,
 * todos; senão, os que cabem com um lugar a menos, que é o do "Mais módulos". Nunca negativo.
 */
export function modulosQueCabem(espaco: number, total: number, porModulo: number): number {
  if (total <= 0) return 0;
  if (!(porModulo > 0) || total * porModulo <= espaco) return total;
  return Math.max(0, Math.floor(espaco / porModulo) - 1);
}

/**
 * R-17.15, CA-17.29: o workspace focado saiu da coluna (fechado). Devolve o id do workspace seguinte que ficou (na ordem de
 * antes), ou `null` quando não há seguinte, e o foco vai ao "+" do pé. `undefined`: nada a fazer (o focado continua, ou não
 * havia focado na coluna).
 */
export function focoDepoisDeSair(antes: readonly string[], depois: readonly string[], focadoId: string | null): string | null | undefined {
  if (focadoId === null || depois.includes(focadoId)) return undefined;
  const posicao = antes.indexOf(focadoId);
  if (posicao < 0) return undefined;
  const ficaram = new Set(depois);
  return antes.slice(posicao + 1).find((id) => ficaram.has(id)) ?? null;
}
