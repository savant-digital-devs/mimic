// "Abrir pasta…" (R-17.7): o que fazer com a pasta escolhida no seletor. A pasta passa pelas recusas de R-01.4; a de "contém
// um projeto aberto" só deixa de valer quando a pasta vai para a procura de repositórios (a mudança de R-01.4 da F-17). O
// serviço de projetos dá o contexto (verificação pela sonda, recusas, raízes dos workspaces abertos); a busca rasa por
// repositório aninhado, até a profundidade 2 de R-17.8, mora aqui com o `fs`. Nada aqui registra caminho no log.
import { lstat, readdir } from 'node:fs/promises';
import { win32 } from 'node:path';
import type { CodigoErro } from '../../compartilhado/erros';
import type { ResultadoDaVerificacao } from '../arquivos/verificar-pasta';

export type PastaVerificada = Extract<ResultadoDaVerificacao, { estado: 'disponivel' }>;

/**
 * - `projeto`: a pasta vira um projeto ("Adicionar a"): é um repositório sem outros dentro, ou não tem repositório nenhum, ou
 *   é a pasta de um projeto já aberto (R-01.3: ativa o existente).
 * - `procura`: contém repositórios (R-17.8 e o diálogo de R-17.9).
 * - `raiz-aberta`: é a pasta-raiz de um workspace aberto (o diálogo vem com os valores dele, "Adicionar a <workspace>").
 * - `recusa`: o motivo de R-01.4 (o texto de `recusaDePasta`).
 * - `ilegivel`: a sonda não leu a pasta (aviso "Não foi possível ler…" de F-01).
 * A raiz de workspace guardado (R-17.15) é da parte 2 (D-313): até lá, ela classifica como qualquer pasta.
 */
export type ClassificacaoDePasta =
  | { tipo: 'projeto' }
  | { tipo: 'procura' }
  | { tipo: 'raiz-aberta'; workspaceId: string }
  | { tipo: 'recusa'; motivo: string; exibicao: string }
  | { tipo: 'ilegivel'; codigo: CodigoErro; exibicao: string };

export interface ContextoDaClassificacao {
  verificar(caminho: string): Promise<ResultadoDaVerificacao>;
  /** Motivo de R-01.4, ou `null`. Com `contemRecusa` falso, "contém um projeto aberto" não conta. A mesma pasta de um aberto não é recusa. */
  recusa(pasta: PastaVerificada, contemRecusa: boolean): string | null;
  /** O workspace aberto cuja pasta-raiz é esta pasta (pela chave real), ou `null`. */
  raizAberta(pasta: PastaVerificada): string | null;
  /** É a pasta de um projeto aberto (pela chave real ou pela última chave). */
  igualAUmAberto(pasta: PastaVerificada): boolean;
  /** Há repositório (`.git` pasta) dentro dela, até a profundidade 2, sem contar a própria pasta. */
  contemRepositorio(real: string): Promise<boolean>;
}

export async function classificarPasta(caminho: string, ctx: ContextoDaClassificacao): Promise<ClassificacaoDePasta> {
  const r = await ctx.verificar(caminho);
  if (r.estado === 'indisponivel') return { tipo: 'ilegivel', codigo: r.codigo, exibicao: caminho };
  const sempre = ctx.recusa(r, false);
  if (sempre !== null) return { tipo: 'recusa', motivo: sempre, exibicao: r.exibicao };
  const workspaceId = ctx.raizAberta(r);
  if (workspaceId !== null) return { tipo: 'raiz-aberta', workspaceId };
  if (ctx.igualAUmAberto(r)) return { tipo: 'projeto' };
  if (await ctx.contemRepositorio(r.real)) return { tipo: 'procura' };
  const contem = ctx.recusa(r, true);
  if (contem !== null) return { tipo: 'recusa', motivo: contem, exibicao: r.exibicao };
  return { tipo: 'projeto' };
}

/** Pastas em que a procura não entra (R-17.8). */
const IGNORADAS = new Set(['node_modules', '.git']);

export interface OpcoesDaBuscaRasa {
  /** Quantas pastas olhar no máximo (R-17.8: 2.000). */
  teto?: number;
  /** Prazo em ms (R-17.8: 3 s); passou, responde o que achou (nada). */
  prazoMs?: number;
}

/**
 * Busca rasa: algum repositório (`.git` que é pasta; worktree com `.git` arquivo não conta) até a profundidade 2, sem entrar
 * em `node_modules`, `.git`, pastas que começam por `.` e pontos de reanálise (junção, link). Para no primeiro achado. Erro
 * de leitura de uma pasta só a pula.
 */
export async function contemRepositorio(raiz: string, opcoes: OpcoesDaBuscaRasa = {}): Promise<boolean> {
  const teto = opcoes.teto ?? 2_000;
  const fim = Date.now() + (opcoes.prazoMs ?? 3_000);
  let olhadas = 0;
  let nivel = [raiz];
  for (let profundidade = 1; profundidade <= 2; profundidade += 1) {
    const proximo: string[] = [];
    for (const pasta of nivel) {
      let filhos;
      try {
        filhos = await readdir(pasta, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const filho of filhos) {
        if (!filho.isDirectory() || filho.isSymbolicLink() || IGNORADAS.has(filho.name) || filho.name.startsWith('.')) continue;
        if (olhadas >= teto || Date.now() > fim) return false;
        olhadas += 1;
        const caminho = win32.join(pasta, filho.name);
        if (await ehRepositorio(caminho)) return true;
        if (profundidade < 2) proximo.push(caminho);
      }
    }
    nivel = proximo;
  }
  return false;
}

/** `.git` que é pasta de verdade (nem arquivo de worktree, nem link). */
export async function ehRepositorio(pasta: string): Promise<boolean> {
  try {
    const git = await lstat(win32.join(pasta, '.git'));
    return git.isDirectory() && !git.isSymbolicLink();
  } catch {
    return false;
  }
}
