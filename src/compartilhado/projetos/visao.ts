import type { CorDeProjeto } from './cores';
import type { InterfaceDoProjeto, TemaDoProjeto } from './interface-do-projeto';
import type { IconeDeWorkspace } from '../workspaces';

// O que a interface vê dos projetos (fatia 02) e dos workspaces (F-17): só os abertos, na ordem da barra. Puro: sem Node, sem DOM.

/** Estados do projeto (spec, "Vocabulário e estados"). */
export type EstadoDoProjeto = 'verificando' | 'disponivel' | 'indisponivel';

export interface ProjetoNaBarra {
  id: string;
  /** A pasta do projeto (na v1, uma só). */
  pastaId: string;
  nome: string;
  cor: CorDeProjeto;
  /** Só para exibição (dica, diálogo, aviso); a interface nunca o devolve ao principal (D-050). */
  caminho: string;
  estado: EstadoDoProjeto;
  /** `<motivo>` de `motivoDe` quando indisponível; senão `null`. */
  motivo: string | null;
  interface: InterfaceDoProjeto;
  /**
   * R-15.8: desde quando a pasta é confiável (data e hora ISO), ou `null` se não é. Vale só se a pasta real é a mesma da
   * concessão (D-243). Iniciado como administrador, o projeto continua restrito mesmo com a data (a interface sabe por
   * `app.estado`). Ausente nos dados de antes da fatia 16: não confiável.
   */
  confiavelDesde?: string | null;
  /** "Manter restrito" da faixa do modo restrito (CA-D.5): a faixa não aparece mais neste projeto. */
  manterRestrito?: boolean;
  /** F-17: o workspace aberto em que o projeto está (sempre um dos de `VisaoDosProjetos.workspaces`). */
  workspaceId: string;
}

/**
 * R-17.17: quantos projetos do workspace, sem contar o projeto ativo, têm cada condição. O principal conta `indisponivel` e
 * `verificando`; `execucao` e `alerta` saem zerados dele, porque o terminal em execução e a aba em alerta são estado da
 * interface, que os soma por cima.
 */
export interface IndicadoresDoWorkspace {
  execucao: number;
  indisponivel: number;
  verificando: number;
  alerta: number;
}

/** Um workspace aberto (F-17), na ordem da coluna. */
export interface WorkspaceNaBarra {
  id: string;
  nome: string;
  icone: IconeDeWorkspace;
  cor: CorDeProjeto;
  tema: TemaDoProjeto;
  /** Só o nome do perfil do `perfis.conf` (R-17.14), ou `null` em "Nenhum". */
  perfil: string | null;
  /** Só para exibição (dica de nomes repetidos); a interface nunca o devolve ao principal (D-050). */
  pastaRaiz: string | null;
  /** Os projetos abertos dele, na ordem da barra. */
  projetoIds: string[];
  indicadores: IndicadoresDoWorkspace;
}

export interface VisaoDosProjetos {
  projetos: ProjetoNaBarra[];
  ativoId: string | null;
  /** F-17: os workspaces abertos, na ordem da coluna. */
  workspaces: WorkspaceNaBarra[];
  /** F-17: o workspace ativo; `null` só sem workspace aberto. */
  workspaceAtivoId: string | null;
}

export interface Aviso {
  id: string;
  nivel: 'erro' | 'aviso';
  texto: string;
}

/**
 * Quanto um aviso de nível "aviso" fica (o erro fica até ser dispensado), nos dois lados: o principal o tira da lista dele
 * (`ListaDeAvisos`) e a interface o tira da tela, cada um contando a partir de quando o recebeu (D-120).
 */
export const DURACAO_DO_AVISO_MS = 8_000;
