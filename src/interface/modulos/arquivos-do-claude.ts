// D-271: a ponte da interface para os arquivos do Claude Code (personas em .claude/agents, skills em .claude/skills). Só ids,
// tipo, escopo e nome vão ao principal; o caminho é montado lá.

export type TipoDoArquivo = 'agente' | 'skill';
export type EscopoDoArquivo = 'global' | 'projeto';

export interface ArquivoLido {
  escopo: EscopoDoArquivo;
  nome: string;
  texto: string;
  avatar?: string;
}

type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: string; mensagem: string } };

/** O que a tela usa do principal; o teste troca por uma de mentira. */
export interface PortaDosArquivos {
  listar(entrada: { projetoId: string | null; tipo: TipoDoArquivo }): Promise<Resposta<{ itens: ArquivoLido[] }>>;
  gravar(entrada: { projetoId: string | null; tipo: TipoDoArquivo; escopo: EscopoDoArquivo; nome: string; texto: string }): Promise<Resposta<null>>;
  apagar(entrada: { projetoId: string | null; tipo: TipoDoArquivo; escopo: EscopoDoArquivo; nome: string }): Promise<Resposta<null>>;
}

export function portaDosArquivos(): PortaDosArquivos {
  return {
    listar: (e) => window.mimic.claude.listar(e) as Promise<Resposta<{ itens: ArquivoLido[] }>>,
    gravar: (e) => window.mimic.claude.gravar(e) as Promise<Resposta<null>>,
    apagar: (e) => window.mimic.claude.apagar(e) as Promise<Resposta<null>>,
  };
}

/** A frase para a pessoa quando gravar ou apagar falha. */
export function motivoDaFalha(codigo: string): string {
  switch (codigo) {
    case 'ACESSO_NEGADO':
      return 'Este projeto não é confiável: confie na pasta para gravar em .claude, ou use o escopo Global.';
    case 'FORA_DO_PROJETO':
      return 'A pasta .claude deste projeto aponta para fora dele. O Mimic não grava lá.';
    case 'NAO_ENCONTRADO':
      return 'O arquivo não existe mais. Recarregue a lista.';
    case 'UNIDADE_INDISPONIVEL':
      return 'A pasta do projeto não está acessível agora.';
    case 'DISCO_CHEIO':
      return 'Sem espaço no disco.';
    case 'EM_USO':
      return 'Outro programa está usando o arquivo. Tente de novo.';
    default:
      return 'Não deu para gravar o arquivo.';
  }
}
