// Procura de repositórios (R-17.8) na pasta escolhida em "Abrir pasta…": até a profundidade 2, sem entrar em `node_modules`,
// `.git`, pastas com ponto e pontos de reanálise (junção, link), com teto de 2.000 pastas e 3 segundos e cancelável. Com
// `dev/` e `analise/` na raiz, entram só os de `dev/` e os soltos na raiz; os de `analise/` são contados. Com o manifesto do
// Kaiser válido, a lista é a dele. O `fs` é injetado (`SistemaDeArquivosDaProcura`) para os testes com milhares de pastas;
// o real só usa chamadas assíncronas, e o processo principal continua respondendo durante a procura. Nada vai ao log.
import { lstat, readdir, readFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { win32 } from 'node:path';
import { partesDoRemoto } from '../git/remoto';
import { donoDoRemoto } from '../identidade/perfis';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { AVISO_DO_MANIFESTO_INVALIDO } from '../../compartilhado/textos';
import { resolverCanonico } from '../arquivos/canonico';
import { lerManifestoDoKaiser, TAMANHO_MAXIMO_DO_MANIFESTO } from './manifesto-do-kaiser';
import { montarItens, type ProcuraFeita, type ResultadosDeProcura, type SituacaoDaPasta } from './resultados-de-procura';

export type TipoDeEntrada = 'pasta' | 'arquivo' | 'link';

export interface SistemaDeArquivosDaProcura {
  /** As entradas da pasta; `link` é qualquer ponto de reanálise (junção, link simbólico). Rejeita sem acesso. */
  listar(pasta: string): Promise<Array<{ nome: string; tipo: TipoDeEntrada }>>;
  /** O que é o `.git` da pasta: `pasta` (repositório), `outro` (arquivo de worktree, link) ou `ausente`. Rejeita sem acesso. */
  git(pasta: string): Promise<'pasta' | 'outro' | 'ausente'>;
}

export interface OpcoesDaProcura {
  /** R-17.8: 2.000 pastas. */
  teto: number;
  /** R-17.8: 3.000 ms. */
  prazoMs: number;
  sinal: AbortSignal;
  /** Quantas pastas já foram olhadas. */
  aoAvancar(n: number): void;
}

export interface ResultadoDaProcura {
  repositorios: string[];
  /** Repositórios de `analise/` deixados de fora (raiz com `dev/` e `analise/`). */
  foraDeAnalise: number;
  /** Pastas sem permissão (puladas e contadas). */
  pulados: number;
  /** Passou do teto de pastas ou do prazo: o resultado é o que achou até ali. */
  parouNoTeto: boolean;
}

export const TETO_DA_PROCURA = 2_000;
export const PRAZO_DA_PROCURA_MS = 3_000;
/** Leituras em paralelo: o suficiente para não esperar uma pasta por vez, sem tomar a fila de E/S do processo. */
const PARALELAS = 8;

const entra = (e: { nome: string; tipo: TipoDeEntrada }): boolean => e.tipo === 'pasta' && !e.nome.startsWith('.') && e.nome.toLowerCase() !== 'node_modules';

/** Roda `fazer` sobre os itens com até `PARALELAS` ao mesmo tempo, parando quando `parar()` diz. */
async function emParalelo<T>(itens: readonly T[], parar: () => boolean, fazer: (item: T) => Promise<void>): Promise<void> {
  let proximo = 0;
  const trabalhador = async (): Promise<void> => {
    while (proximo < itens.length && !parar()) await fazer(itens[proximo++]!);
  };
  await Promise.all(Array.from({ length: Math.min(PARALELAS, itens.length) }, trabalhador));
}

/**
 * A procura de R-17.8. Repositório é a pasta cujo `.git` é pasta (worktree, com `.git` arquivo, não conta); a própria raiz não
 * entra, e a procura não desce dentro de um repositório. Cancelada pelo `sinal`, rejeita com o motivo do sinal.
 */
export async function procurarRepositorios(raiz: string, fs: SistemaDeArquivosDaProcura, opcoes: OpcoesDaProcura): Promise<ResultadoDaProcura> {
  const { sinal } = opcoes;
  const fim = Date.now() + opcoes.prazoMs;
  let olhadas = 0;
  let pulados = 0;
  let parouNoTeto = false;
  const repositorios: string[] = [];
  let foraDeAnalise = 0;

  sinal.throwIfAborted();
  /** Reserva uma pasta do teto; `false` quando o teto ou o prazo acabou (ou a procura foi cancelada). */
  const reservar = (): boolean => {
    if (sinal.aborted) return false;
    if (olhadas >= opcoes.teto || Date.now() > fim) {
      parouNoTeto = true;
      return false;
    }
    olhadas += 1;
    opcoes.aoAvancar(olhadas);
    return true;
  };
  const acabou = (): boolean => sinal.aborted || parouNoTeto;

  let daRaiz;
  try {
    daRaiz = await fs.listar(raiz);
  } catch {
    sinal.throwIfAborted();
    return { repositorios: [], foraDeAnalise: 0, pulados: 1, parouNoTeto: false };
  }
  const nivel1 = daRaiz.filter(entra);
  const dev = nivel1.find((e) => e.nome.toLowerCase() === 'dev');
  const analise = nivel1.find((e) => e.nome.toLowerCase() === 'analise');
  const doKaiser = dev !== undefined && analise !== undefined;

  // Profundidade 1: cada pasta é listada (a listagem diz se ela é repositório e dá as filhas da profundidade 2).
  const nivel2: Array<{ caminho: string; deAnalise: boolean }> = [];
  await emParalelo(nivel1, acabou, async (entrada) => {
    if (!reservar()) return;
    const caminho = win32.join(raiz, entrada.nome);
    let filhas;
    try {
      filhas = await fs.listar(caminho);
    } catch {
      pulados += 1;
      return;
    }
    const ehDev = entrada === dev;
    const ehAnalise = entrada === analise;
    if (filhas.some((f) => f.nome === '.git' && f.tipo === 'pasta')) {
      if (!(doKaiser && (ehDev || ehAnalise))) repositorios.push(caminho);
      return;
    }
    // Com `dev/` e `analise/`, só eles descem (os soltos na raiz já entraram na profundidade 1).
    if (doKaiser && !ehDev && !ehAnalise) return;
    for (const filha of filhas.filter(entra)) nivel2.push({ caminho: win32.join(caminho, filha.nome), deAnalise: doKaiser && ehAnalise });
  });

  // Profundidade 2: basta o `.git` de cada uma.
  await emParalelo(nivel2, acabou, async ({ caminho, deAnalise }) => {
    if (!reservar()) return;
    let git;
    try {
      git = await fs.git(caminho);
    } catch {
      pulados += 1;
      return;
    }
    if (git !== 'pasta') return;
    if (deAnalise) foraDeAnalise += 1;
    else repositorios.push(caminho);
  });

  sinal.throwIfAborted();
  repositorios.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  return { repositorios, foraDeAnalise, pulados, parouNoTeto };
}

const semAcesso = (erro: unknown): boolean => {
  const codigo = (erro as { code?: string } | null)?.code;
  return codigo === 'EPERM' || codigo === 'EACCES';
};

/** O `fs` real: `readdir` marca junção e link simbólico como link no Windows; `.git` pelo `lstat`, sem seguir link. */
export const SISTEMA_DE_ARQUIVOS_DA_PROCURA: SistemaDeArquivosDaProcura = {
  async listar(pasta) {
    const entradas = await readdir(pasta, { withFileTypes: true });
    return entradas.map((e) => ({ nome: e.name, tipo: e.isSymbolicLink() ? 'link' : e.isDirectory() ? 'pasta' : 'arquivo' }));
  },
  async git(pasta) {
    try {
      const s = await lstat(win32.join(pasta, '.git'));
      return s.isDirectory() && !s.isSymbolicLink() ? 'pasta' : 'outro';
    } catch (erro) {
      if (semAcesso(erro)) throw erro;
      return 'ausente';
    }
  },
};

/** `.git/config` acima disto não é lido (o `origin` fica sem dono). */
const TAMANHO_MAXIMO_DO_CONFIG = 64 * 1024;

/** O endereço de `[remote "origin"]` de um `.git/config`, ou `null`. */
export function enderecoDoOrigin(config: string): string | null {
  let naOrigin = false;
  for (const bruta of config.split(/\r?\n/u)) {
    const linha = bruta.trim();
    const secao = /^\[\s*([^\]\s"]+)(?:\s+"([^"]*)")?\s*\]/u.exec(linha);
    if (secao) {
      naOrigin = secao[1]!.toLowerCase() === 'remote' && secao[2] === 'origin';
      continue;
    }
    if (!naOrigin) continue;
    const chave = /^url\s*=\s*(.*)$/iu.exec(linha);
    if (chave) return chave[1]!.replace(/^"(.*)"$/u, '$1').trim() || null;
  }
  return null;
}

/** `dono/repositório` do `origin` (Review Focus: SSH e caixa diferente dão o mesmo dono do HTTPS), ou `null`. */
export function repositorioDoOrigin(endereco: string): string | null {
  const dono = donoDoRemoto(endereco);
  const partes = partesDoRemoto(endereco);
  return dono !== null && partes !== null ? `${dono}/${partes.nome}` : null;
}

/** `dono/repositório` lido do `.git/config` da pasta: só arquivo comum, sem ponto de reanálise, até 64 KiB. */
export async function lerRepositorioDoOrigin(pasta: string): Promise<string | null> {
  try {
    const caminho = win32.join(pasta, '.git', 'config');
    const s = await lstat(caminho);
    if (!s.isFile() || s.isSymbolicLink() || s.size > TAMANHO_MAXIMO_DO_CONFIG) return null;
    const endereco = enderecoDoOrigin(await readFile(caminho, 'utf8'));
    return endereco === null ? null : repositorioDoOrigin(endereco);
  } catch {
    return null;
  }
}

export type LeituraDoManifesto = { tipo: 'ausente' } | { tipo: 'invalido' } | { tipo: 'ok'; texto: string };

/** `projetos.json` da raiz: ausente, inválido (não é arquivo comum, ou passa de 256 KiB, CA-17.32) ou o texto. */
export async function lerArquivoDoManifesto(raiz: string): Promise<LeituraDoManifesto> {
  const caminho = win32.join(raiz, 'projetos.json');
  let s;
  try {
    s = await lstat(caminho);
  } catch {
    return { tipo: 'ausente' };
  }
  if (!s.isFile() || s.isSymbolicLink() || s.size > TAMANHO_MAXIMO_DO_MANIFESTO) return { tipo: 'invalido' };
  try {
    return { tipo: 'ok', texto: await readFile(caminho, 'utf8') };
  } catch {
    return { tipo: 'invalido' };
  }
}

/** O caminho real de `raiz\relativo`, ou `null` (o relativo já foi conferido pelo leitor do manifesto: não sai da raiz). */
export const resolverRealNaRaiz =
  (raiz: string) =>
  (relativo: string): string | null => {
    try {
      return win32.normalize(realpathSync.native(win32.join(raiz, relativo)));
    } catch {
      return null;
    }
  };

export interface DependenciasDaProcuraNaPasta {
  fs?: SistemaDeArquivosDaProcura;
  lerManifesto?: (raiz: string) => Promise<LeituraDoManifesto>;
  resolverReal?: (raiz: string) => (relativo: string) => string | null;
}

/** A procura com o manifesto: `manifestoInvalido` pede o aviso; as entradas do manifesto que não são repositório são puladas. */
export async function procurarNaPasta(
  raiz: string,
  opcoes: OpcoesDaProcura,
  deps: DependenciasDaProcuraNaPasta = {},
): Promise<ResultadoDaProcura & { manifestoInvalido: boolean }> {
  const fs = deps.fs ?? SISTEMA_DE_ARQUIVOS_DA_PROCURA;
  const procura = await procurarRepositorios(raiz, fs, opcoes);
  const arquivo = await (deps.lerManifesto ?? lerArquivoDoManifesto)(raiz);
  if (arquivo.tipo === 'ausente') return { ...procura, manifestoInvalido: false };
  const manifesto = arquivo.tipo === 'ok' ? lerManifestoDoKaiser(raiz, arquivo.texto, (deps.resolverReal ?? resolverRealNaRaiz)(raiz)) : null;
  if (manifesto === null) return { ...procura, manifestoInvalido: true };
  const repositorios: string[] = [];
  let puladas = manifesto.puladas;
  for (const entrada of manifesto.entradas) {
    opcoes.sinal.throwIfAborted();
    const git = await fs.git(entrada).catch(() => 'sem-acesso' as const);
    if (git === 'pasta') repositorios.push(entrada);
    else puladas += 1;
  }
  // A lista é a do manifesto; a procura continua dando a contagem de `analise/` e as pastas sem permissão.
  return { repositorios, foraDeAnalise: procura.foraDeAnalise, pulados: procura.pulados + puladas, parouNoTeto: false, manifestoInvalido: false };
}

export interface DependenciasDaProcuraDoPrincipal extends DependenciasDaProcuraNaPasta {
  resultados: ResultadosDeProcura;
  /** A situação de cada pasta diante dos projetos abertos (`ServicoDeProjetos.situacaoDasPastas`). */
  situacoes(reais: readonly string[]): SituacaoDaPasta[];
  /** Os workspaces da visão, para o nome e a pasta-raiz de "Já está no workspace <nome>". */
  workspaces(): ReadonlyArray<{ id: string; nome: string; pastaRaiz: string | null }>;
  avisar(aviso: { nivel: 'erro' | 'aviso'; texto: string }): void;
  /** Caminho real da pasta escolhida (padrão: `resolverCanonico`). */
  caminhoReal?(caminho: string): Promise<string>;
  /** `dono/repositório` do `origin` (padrão: lido do `.git/config`). */
  repositorioDe?(pasta: string): Promise<string | null>;
}

/**
 * `pastas.procurar` no principal: a procura (com o manifesto) na pasta real escolhida, a situação de cada achado, o `origin` de
 * cada um, e o resultado guardado para "Criar". Pasta que sumiu: `NAO_ENCONTRADO` com o aviso de F-01 já dado na escolha.
 */
export function criarProcuraDoPrincipal(deps: DependenciasDaProcuraDoPrincipal) {
  return {
    async procurar(caminho: string, opcoes: { sinal: AbortSignal; aoAvancar(n: number): void }): Promise<Resultado<ProcuraFeita>> {
      let raiz: string;
      try {
        raiz = await (deps.caminhoReal ?? (async (c: string) => (await resolverCanonico(c)).real))(caminho);
      } catch {
        return falha('NAO_ENCONTRADO');
      }
      const achado = await procurarNaPasta(raiz, { teto: TETO_DA_PROCURA, prazoMs: PRAZO_DA_PROCURA_MS, ...opcoes }, deps);
      if (achado.manifestoInvalido) deps.avisar({ nivel: 'aviso', texto: AVISO_DO_MANIFESTO_INVALIDO });
      const repositorios = await Promise.all(achado.repositorios.map((p) => (deps.repositorioDe ?? lerRepositorioDoOrigin)(p)));
      opcoes.sinal.throwIfAborted();
      const montado = montarItens(achado.repositorios, deps.situacoes(achado.repositorios), repositorios, deps.workspaces());
      const resultadoId = deps.resultados.guardar(caminho, montado.pastas);
      return ok({ resultadoId, itens: montado.itens, foraDeAnalise: achado.foraDeAnalise, pulados: achado.pulados + montado.recusadas, parouNoTeto: achado.parouNoTeto });
    },
  };
}
