// O estado git da pasta de um projeto (F-10), como o principal o lê e a interface o mostra na barra de status. Puro: sem
// Node, sem DOM, sem zod (D-139) — o esquema dos canais (`canais-git.ts`) confere este tipo com `satisfies`. Cobre todos os
// formatos de R-10.2. Nenhum texto livre do git atravessa a fronteira: só o nome da branch e o hash curto, sempre tratados
// como texto puro; o motivo de "git indisponível" é de uma lista fechada.
import {
  GIT_EM_DIA,
  GIT_HEAD_DESTACADO,
  GIT_HEAD_DESTACADO_EXPLICACAO,
  GIT_INDISPONIVEL,
  GIT_MERGE_EM_ANDAMENTO,
  GIT_MOTIVO_CORROMPIDO,
  GIT_MOTIVO_DONO_DUVIDOSO,
  GIT_MOTIVO_INESPERADO,
  GIT_MOTIVO_TEMPO_ESGOTADO,
  GIT_NAO_ENCONTRADO,
  GIT_NAO_ENCONTRADO_EXPLICACAO,
  GIT_REBASE_EM_ANDAMENTO,
  GIT_REMOTO_APAGADO,
  GIT_REMOTO_APAGADO_EXPLICACAO,
  GIT_SEM_COMMITS,
  GIT_SEM_COMMITS_EXPLICACAO,
  GIT_SO_LOCAL,
  GIT_SO_LOCAL_EXPLICACAO,
  gitAEnviarEAPuxar,
  gitSetas,
  rotuloDoGit,
  SEM_GIT,
  SEM_GIT_EXPLICACAO,
} from '../textos';

/** Teto do nome de branch que atravessa a fronteira (o git aceita nomes bem menores que isto na prática). */
export const LIMITE_DO_NOME_DE_BRANCH = 1_024;
/** Tamanho do hash curto do HEAD destacado (R-10.2: `abc1234`). */
export const TAMANHO_DO_HASH_CURTO = 7;
/** Teto de cada contagem (a enviar, a puxar): acima disto o leitor trata a resposta do git como inválida. */
export const LIMITE_DE_COMMITS = 9_999_999;

export const MOTIVOS_DO_GIT_INDISPONIVEL = ['tempo-esgotado', 'dono-duvidoso', 'corrompido', 'inesperado'] as const;
export type MotivoDoGitIndisponivel = (typeof MOTIVOS_DO_GIT_INDISPONIVEL)[number];

export type EstadoDoGit =
  /** Branch com upstream: em dia quando as duas contagens são zero (`main`), senão `main ↑2 ↓1`. */
  | { tipo: 'branch'; nome: string; aEnviar: number; aPuxar: number }
  /** Branch sem upstream configurado ou sem remoto (D-052). */
  | { tipo: 'so-local'; nome: string }
  /** O upstream está configurado, mas a branch do remoto sumiu no último fetch. */
  | { tipo: 'remoto-apagado'; nome: string }
  | { tipo: 'head-destacado'; hash: string }
  | { tipo: 'sem-commits'; nome: string }
  /** `nome` é a branch em rebase ou merge; sem ela (HEAD destacado), o hash curto. */
  | { tipo: 'rebase'; nome: string }
  | { tipo: 'merge'; nome: string }
  /** A pasta do projeto não está em repositório nenhum. */
  | { tipo: 'sem-git' }
  /** Não há `git.exe` confiável no PATH do sistema. */
  | { tipo: 'git-nao-encontrado' }
  | { tipo: 'indisponivel'; motivo: MotivoDoGitIndisponivel };

/** O evento `git.mudou`: `estado` nulo quer dizer "nada a mostrar" (o projeto deixou de ser lido). */
export interface MudancaDoGit {
  projetoId: string;
  estado: EstadoDoGit | null;
}

const MOTIVOS: Record<MotivoDoGitIndisponivel, string> = {
  'tempo-esgotado': GIT_MOTIVO_TEMPO_ESGOTADO,
  'dono-duvidoso': GIT_MOTIVO_DONO_DUVIDOSO,
  corrompido: GIT_MOTIVO_CORROMPIDO,
  inesperado: GIT_MOTIVO_INESPERADO,
};

/** O texto do motivo de "git indisponível" (R-10.2: aparece na dica). */
export function motivoDoGitIndisponivel(motivo: MotivoDoGitIndisponivel): string {
  return MOTIVOS[motivo];
}

export interface PartesDoGit {
  /** O que pode ser cortado com reticências (R-10.4): o nome da branch ou o hash curto. `null` nos estados sem nome. */
  nome: string | null;
  /** O que nunca é cortado: `↑2 ↓1`, `· só local`, `sem git`… Vazio na branch em dia. */
  complemento: string;
}

const comPonto = (texto: string): string => `· ${texto}`;

/** As duas partes do texto curto da barra (R-10.2). */
export function partesDoGit(estado: EstadoDoGit): PartesDoGit {
  switch (estado.tipo) {
    case 'branch':
      // D-161: com qualquer das duas contagens acima de zero as duas aparecem (`↑2 ↓0`, como no mockup).
      return { nome: estado.nome, complemento: estado.aEnviar === 0 && estado.aPuxar === 0 ? '' : gitSetas(estado.aEnviar, estado.aPuxar) };
    case 'so-local':
      return { nome: estado.nome, complemento: comPonto(GIT_SO_LOCAL) };
    case 'remoto-apagado':
      return { nome: estado.nome, complemento: comPonto(GIT_REMOTO_APAGADO) };
    case 'head-destacado':
      return { nome: estado.hash, complemento: comPonto(GIT_HEAD_DESTACADO) };
    case 'sem-commits':
      return { nome: estado.nome, complemento: comPonto(GIT_SEM_COMMITS) };
    case 'rebase':
      return { nome: estado.nome, complemento: comPonto(GIT_REBASE_EM_ANDAMENTO) };
    case 'merge':
      return { nome: estado.nome, complemento: comPonto(GIT_MERGE_EM_ANDAMENTO) };
    case 'sem-git':
      return { nome: null, complemento: SEM_GIT };
    case 'git-nao-encontrado':
      return { nome: null, complemento: GIT_NAO_ENCONTRADO };
    case 'indisponivel':
      return { nome: null, complemento: GIT_INDISPONIVEL };
  }
}

/** O texto curto inteiro, numa linha só: `main`, `main ↑2 ↓1`, `feature/x · só local`, `abc1234 · HEAD destacado`, `sem git`… */
export function textoDoGit(estado: EstadoDoGit): string {
  const { nome, complemento } = partesDoGit(estado);
  return [nome, complemento].filter((parte) => parte !== null && parte !== '').join(' ');
}

/** A explicação da dica (R-10.4), sem o nome: "2 a enviar, 1 a puxar, segundo o último fetch", o motivo do indisponível… */
export function explicacaoDoGit(estado: EstadoDoGit): string {
  switch (estado.tipo) {
    case 'branch':
      return estado.aEnviar === 0 && estado.aPuxar === 0 ? GIT_EM_DIA : gitAEnviarEAPuxar(estado.aEnviar, estado.aPuxar);
    case 'so-local':
      return GIT_SO_LOCAL_EXPLICACAO;
    case 'remoto-apagado':
      return GIT_REMOTO_APAGADO_EXPLICACAO;
    case 'head-destacado':
      return GIT_HEAD_DESTACADO_EXPLICACAO;
    case 'sem-commits':
      return GIT_SEM_COMMITS_EXPLICACAO;
    case 'rebase':
      return GIT_REBASE_EM_ANDAMENTO;
    case 'merge':
      return GIT_MERGE_EM_ANDAMENTO;
    case 'sem-git':
      return SEM_GIT_EXPLICACAO;
    case 'git-nao-encontrado':
      return GIT_NAO_ENCONTRADO_EXPLICACAO;
    case 'indisponivel':
      return motivoDoGitIndisponivel(estado.motivo);
  }
}

/** A primeira linha da dica: o nome completo (R-10.4) ou, nos estados sem nome, o texto curto. */
export function tituloDaDicaDoGit(estado: EstadoDoGit): string {
  return partesDoGit(estado).nome ?? textoDoGit(estado);
}

/**
 * O que o leitor de tela ouve (nome do item e anúncio de mudança, R-10.3): sem as setas, que cada leitor lê de um jeito.
 * Ex.: "Git: main, 2 a enviar, 1 a puxar, segundo o último fetch"; "Git: sem git, a pasta do projeto não é um repositório git".
 */
export function faladoDoGit(estado: EstadoDoGit): string {
  const { nome, complemento } = partesDoGit(estado);
  const explicacao = explicacaoDoGit(estado);
  if (nome === null) return rotuloDoGit(`${complemento}, ${explicacao}`);
  // Nos estados com "· rótulo" o rótulo vai antes da explicação (ela pode repeti-lo: rebase e merge não repetem).
  const rotulo = complemento.startsWith('· ') ? complemento.slice(2) : '';
  const partes = rotulo !== '' && rotulo !== explicacao ? [nome, rotulo, explicacao] : [nome, explicacao];
  return rotuloDoGit(partes.join(', '));
}

/** Dois estados iguais campo a campo (o gerente só publica `git.mudou` quando muda de verdade). */
export function mesmoEstadoDoGit(a: EstadoDoGit | null, b: EstadoDoGit | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.tipo !== b.tipo) return false;
  const [ca, cb] = [a as Record<string, unknown>, b as Record<string, unknown>];
  return ['nome', 'hash', 'aEnviar', 'aPuxar', 'motivo'].every((campo) => ca[campo] === cb[campo]);
}

/** D-284: a leitura achou um repositório do projeto (a busca automática só roda nesses). */
export function ehRepositorio(estado: EstadoDoGit | null): boolean {
  return estado !== null && estado.tipo !== 'sem-git' && estado.tipo !== 'git-nao-encontrado' && estado.tipo !== 'indisponivel';
}
