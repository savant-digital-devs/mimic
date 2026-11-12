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
