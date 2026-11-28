// Perfis de identidade do git (F-17, R-17.14): o que o leitor de `perfis.conf` entrega e o que ele recusa. Nada aqui carrega
// o valor de um perfil recusado: o motivo diz só a linha, o campo e o código (RG-4).

export interface Perfil {
  /** O nome da seção `[perfil "<nome>"]`: é o que o workspace guarda. */
  nome: string;
  /** `user.name` dos commits (a chave `nome` do arquivo). */
  nomeDoAutor: string;
  email: string;
  /** Login esperado na conta do `gh`. */
  ghuser: string | null;
  /** Pasta do `gh` da conta (já validada); nulo = pasta padrão do `gh`. */
  ghdir: string | null;
  owners: string[];
}

export type CodigoDeMotivoDePerfil = 'sem-email' | 'email-invalido' | 'tamanho' | 'controle' | 'repetido' | 'ghdir-recusado' | 'arquivo-grande' | 'ilegivel';

export interface MotivoDePerfil {
  /** Linha do arquivo (1 é a primeira); 0 quando o arquivo inteiro foi recusado. */
  linha: number;
  campo: string;
  codigo: CodigoDeMotivoDePerfil;
}
