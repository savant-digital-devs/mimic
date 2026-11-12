import type { CorDeProjeto } from './cores';
import type { InterfaceDoProjeto } from './interface-do-projeto';

// O que a interface vê dos projetos (fatia 02): só os abertos, na ordem da barra. Puro: sem Node, sem DOM.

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
}

export interface VisaoDosProjetos {
  projetos: ProjetoNaBarra[];
  ativoId: string | null;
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

/** A árvore mínima da fatia 02 lista até este número de itens do primeiro nível; o resto só conta em `total` (D-113). */
export const LIMITE_DA_ARVORE_MINIMA = 2_000;
