// Os detalhes git de um projeto para o menu da branch (D-258): as branches locais e do remoto e os arquivos alterados. Puro:
// sem Node, sem DOM, sem zod (D-139). Só nomes de branch e caminhos relativos ao repositório atravessam, sempre como texto.

/** Teto de branches e de arquivos que atravessam a fronteira (o resto é contado em `alem`). */
export const LIMITE_DE_BRANCHES = 500;
export const LIMITE_DE_ALTERACOES = 1_000;
export const LIMITE_DO_CAMINHO = 1_024;

export const ESTADOS_DA_ALTERACAO = ['modificado', 'adicionado', 'apagado', 'renomeado', 'nao-rastreado', 'conflito'] as const;
export type EstadoDaAlteracao = (typeof ESTADOS_DA_ALTERACAO)[number];

export interface AlteracaoDoGit {
  /** Caminho relativo à raiz do repositório, com `/`. */
  caminho: string;
  estado: EstadoDaAlteracao;
  /** Já está no índice (preparado para o commit). */
  preparado: boolean;
}

export interface DetalhesDoGit {
  atual: string | null;
  locais: string[];
  remotas: string[];
  alteracoes: AlteracaoDoGit[];
  /** Arquivos alterados além do teto. */
  alem: number;
}
