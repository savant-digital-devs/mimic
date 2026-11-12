// Formas do contrato de projetos e avisos que a casca consome (plano 03, tarefas 5, 7 e 8), espelhadas aqui enquanto essas
// tarefas não estão juntas nesta branch. Na junção, cada tipo passa a ser importado da origem e este arquivo fica só com
// as reexportações:
//   InterfaceDoProjeto          -> src/compartilhado/projetos/interface-do-projeto.ts (tarefa 5)
//   EstadoDoProjeto, ProjetoNaBarra, VisaoDosProjetos, Aviso -> src/compartilhado/projetos/visao.ts (tarefa 7)
// Nada aqui é canal novo: os canais (projetos.listar, avisos.listar, ...) são da tarefa 8.
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';

export type Visao = 'editor' | 'terminal' | 'dividir';

export type InterfaceDoProjeto = {
  visao: Visao;
  arvore: { editor: boolean; terminal: boolean; dividir: boolean };
  /** Fração da área principal ocupada pelo editor em Dividir (0,05 a 0,95); `null` = ao meio. */
  divisoria: number | null;
};

export type EstadoDoProjeto = 'verificando' | 'disponivel' | 'indisponivel';

export type ProjetoNaBarra = {
  id: string;
  pastaId: string;
  nome: string;
  cor: CorDeProjeto;
  /** Só para exibição. A interface nunca manda caminho ao principal (D-050). */
  caminho: string;
  estado: EstadoDoProjeto;
  motivo: string | null;
  interface: InterfaceDoProjeto;
};

export type VisaoDosProjetos = { projetos: ProjetoNaBarra[]; ativoId: string | null };

export type Aviso = { id: string; nivel: 'erro' | 'aviso'; texto: string };

/** O que `projetos.guardarInterface` aceita além do `projetoId` (tarefa 8). */
export type ParcialDaInterface = Partial<InterfaceDoProjeto>;

/**
 * Quanto um aviso de nível "aviso" fica na tela (o erro fica até ser dispensado). O principal tira o aviso da lista dele
 * no mesmo prazo (`ListaDeAvisos`, tarefa 8); a interface conta o prazo a partir de quando o aviso chegou a ela, porque o
 * contrato não traz evento de remoção. Na junção com a tarefa 8 a constante vai para o compartilhado e os dois lados a usam.
 */
export const DURACAO_DO_AVISO_MS = 8_000;
