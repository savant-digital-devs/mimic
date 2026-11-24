import { contarLinhas, lerDiff, type Contagem } from './diff';

export type GrupoDePr = 'aguardando' | 'suas' | 'recentes';
export type EstadoDosChecks = 'ok' | 'falhou' | 'rodando';
export type StatusDoArquivo = 'novo' | 'modificado' | 'removido';
export type GravidadeDoAchado = 'bloqueante' | 'importante' | 'sugestao';
export type TipoDeEvento = 'comentario' | 'aprovacao' | 'mudancas' | 'kaiser' | 'push';

export interface ComentarioNaLinha {
  id: string;
  linha: number;
  autor: string;
  hora: string;
  texto: string;
}

export interface ArquivoAlterado {
  caminho: string;
  status: StatusDoArquivo;
  diff: string;
  comentarios: readonly ComentarioNaLinha[];
}

export interface Achado {
  id: string;
  arquivo: string;
  linha: number;
  gravidade: GravidadeDoAchado;
  titulo: string;
  explicacao: string;
  sugestao?: string;
}

export interface EventoDaConversa {
  id: string;
  tipo: TipoDeEvento;
  autor: string;
  hora: string;
  texto: string;
}

export interface CommitDaPr {
  sha: string;
  mensagem: string;
  autor: string;
  hora: string;
}

export interface CheckDaPr {
  nome: string;
  estado: EstadoDosChecks | 'pulado';
  duracao: string;
  detalhe: string;
}

export interface PullRequest {
  numero: number;
  titulo: string;
  autor: string;
  origem: string;
  destino: string;
  repositorio: string;
  grupo: GrupoDePr;
  checks: EstadoDosChecks;
  aprovacoes: number;
  aprovacoesNecessarias: number;
  comentarios: number;
  abertaHa: string;
  descricao: readonly string[];
  conversa: readonly EventoDaConversa[];
  arquivos: readonly ArquivoAlterado[];
  commits: readonly CommitDaPr[];
  verificacoes: readonly CheckDaPr[];
  resumoDoKaiser: string;
  achados: readonly Achado[];
}

export const ROTULO_DA_GRAVIDADE: Record<GravidadeDoAchado, string> = {
  bloqueante: 'Bloqueante',
  importante: 'Importante',
  sugestao: 'Sugestão',
};

export const ROTULO_DOS_CHECKS: Record<EstadoDosChecks, string> = {
  ok: 'Checks passaram',
  falhou: 'Check falhou',
  rodando: 'Checks rodando',
};

export function totaisDaPr(pr: PullRequest): Contagem {
  return pr.arquivos.reduce<Contagem>(
    (soma, arquivo) => {
      const { adicoes, remocoes } = contarLinhas(lerDiff(arquivo.diff));
      return { adicoes: soma.adicoes + adicoes, remocoes: soma.remocoes + remocoes };
    },
    { adicoes: 0, remocoes: 0 },
  );
}

export function textoDeAprovacoes(pr: PullRequest): string {
  const plural = pr.aprovacoesNecessarias === 1 ? 'aprovação' : 'aprovações';
  return `${pr.aprovacoes} de ${pr.aprovacoesNecessarias} ${plural}`;
}

export function contarAchados(achados: readonly Achado[]): Record<GravidadeDoAchado, number> {
  const contagem: Record<GravidadeDoAchado, number> = { bloqueante: 0, importante: 0, sugestao: 0 };
  for (const achado of achados) contagem[achado.gravidade]++;
  return contagem;
}

function criarPrEscolhida() {
  let atual: number | null = null;
  const ouvintes = new Set<() => void>();
  return {
    obter: (): number | null => atual,
    assinar: (ouvinte: () => void) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    definir: (novo: number | null) => {
      if (novo === atual) return;
      atual = novo;
      ouvintes.forEach((o) => o());
    },
  };
}

export const prEscolhida = criarPrEscolhida();
