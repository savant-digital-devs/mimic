// Procura de repositórios (R-17.8) na pasta escolhida em "Abrir pasta…": até a profundidade 2, sem entrar em `node_modules`,
// `.git`, pastas com ponto e pontos de reanálise (junção, link), com teto de 2.000 pastas e 3 segundos e cancelável. Com
// `dev/` e `analise/` na raiz, entram só os de `dev/` e os soltos na raiz; os de `analise/` são contados. Com o manifesto do
// Kaiser válido, a lista é a dele. O `fs` é injetado (`SistemaDeArquivosDaProcura`) para os testes com milhares de pastas;
// o real só usa chamadas assíncronas, e o processo principal continua respondendo durante a procura. Nada vai ao log.
import { lstat, readdir, readFile } from 'node:fs/promises';
import { win32 } from 'node:path';
import { partesDoRemoto } from '../git/remoto';
import { donoDoRemoto } from '../identidade/perfis';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { AVISO_DO_MANIFESTO_INVALIDO } from '../../compartilhado/textos';
import { resolverCanonico } from '../arquivos/canonico';
import { aceitarEntradas, relativosDoManifesto, TAMANHO_MAXIMO_DO_MANIFESTO } from './manifesto-do-kaiser';
import { montarItens, type ProcuraFeita, type ResultadosDeProcura, type SituacaoDaPasta } from './resultados-de-procura';

export type TipoDeEntrada = 'pasta' | 'arquivo' | 'link';

export interface SistemaDeArquivosDaProcura {
  /** As entradas da pasta; `link` é qualquer ponto de reanálise (junção, link simbólico). Rejeita sem acesso. */
  listar(pasta: string): Promise<Array<{ nome: string; tipo: TipoDeEntrada }>>;
  /** O que é o `.git` da pasta: `pasta` (repositório), `outro` (arquivo de worktree, link) ou `ausente`. Rejeita sem acesso. */
  git(pasta: string): Promise<'pasta' | 'outro' | 'ausente'>;
  /** O que é o caminho, sem seguir ponto de reanálise (`lstat`): um link nunca é resolvido, nem o alvo dele tocado. */
  tipo(caminho: string): Promise<TipoDeEntrada | 'ausente'>;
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

/** O que `Limite.esperar` devolve quando o prazo passou ou a procura foi cancelada antes de a E/S terminar. */
const PAROU = Symbol('parou');

/**
 * O prazo e o cancelamento valem também com uma leitura em andamento (pasta numa unidade fora do ar, antivírus, pasta com
 * milhões de itens): cada E/S corre contra o limite, e quem espera segue em frente quando ele chega. A E/S que ficou para trás
 * termina sozinha, e o resultado dela é ignorado.
 */
interface Limite {
  readonly passou: Promise<typeof PAROU>;
  esperar<T>(io: Promise<T>): Promise<T | typeof PAROU>;
  encerrar(): void;
}

function criarLimite(fim: number, sinal: AbortSignal): Limite {
  let soltar: () => void = () => undefined;
  const passou = new Promise<typeof PAROU>((resolver) => (soltar = () => resolver(PAROU)));
  const relogio = setTimeout(soltar, Math.max(0, fim - Date.now()));
  sinal.addEventListener('abort', soltar, { once: true });
  return {
    passou,
    esperar: (io) => Promise.race([io, passou]),
    encerrar: () => {
      clearTimeout(relogio);
      sinal.removeEventListener('abort', soltar);
    },
  };
}

/** Uma pasta a olhar: da profundidade 1 (listada) ou 2 (só o `.git`). */
type ItemDaFila = { profundidade: 1; entrada: { nome: string; tipo: TipoDeEntrada } } | { profundidade: 2; caminho: string; deAnalise: boolean };

/**
 * A procura de R-17.8. Repositório é a pasta cujo `.git` é pasta (worktree, com `.git` arquivo, não conta); a própria raiz não
 * entra, e a procura não desce dentro de um repositório. Uma fila só, com até `PARALELAS` leituras ao mesmo tempo: uma pasta
 * presa não impede as outras. Teto e prazo param a procura com o que ela achou; cancelada pelo `sinal`, rejeita com o motivo
 * do sinal, sem esperar a E/S em andamento. A fila nunca passa do teto.
 */
export async function procurarRepositorios(raiz: string, fs: SistemaDeArquivosDaProcura, opcoes: OpcoesDaProcura): Promise<ResultadoDaProcura> {
  const { sinal } = opcoes;
  sinal.throwIfAborted();
  const fim = Date.now() + opcoes.prazoMs;
  const limite = criarLimite(fim, sinal);
  let olhadas = 0;
  let pulados = 0;
  let parouNoTeto = false;
  const repositorios: string[] = [];
  let foraDeAnalise = 0;
  const passouDoPrazo = (): boolean => {
    if (Date.now() <= fim) return false;
    parouNoTeto = true;
    return true;
  };

  try {
    const daRaiz = await limite.esperar(fs.listar(raiz)).catch(() => null);
    sinal.throwIfAborted();
    if (daRaiz === PAROU) return { repositorios: [], foraDeAnalise: 0, pulados: 0, parouNoTeto: true };
    if (daRaiz === null) return { repositorios: [], foraDeAnalise: 0, pulados: 1, parouNoTeto: false };
    const nivel1 = daRaiz.filter(entra);
    const dev = nivel1.find((e) => e.nome.toLowerCase() === 'dev');
    const analise = nivel1.find((e) => e.nome.toLowerCase() === 'analise');
    const doKaiser = dev !== undefined && analise !== undefined;

    const fila: ItemDaFila[] = nivel1.slice(0, opcoes.teto).map((entrada) => ({ profundidade: 1, entrada }));
    if (nivel1.length > opcoes.teto) parouNoTeto = true;
    let proximo = 0;
    /** Entra na fila só o que ainda cabe no teto (as pastas olhadas mais as que esperam). */
    const enfileirar = (item: ItemDaFila): boolean => {
      if (olhadas + (fila.length - proximo) >= opcoes.teto) {
        parouNoTeto = true;
        return false;
      }
      fila.push(item);
      return true;
    };

    const olhar = async (item: ItemDaFila): Promise<void> => {
      if (item.profundidade === 1) {
        const caminho = win32.join(raiz, item.entrada.nome);
        const filhas = await limite.esperar(fs.listar(caminho)).catch(() => null);
        if (filhas === PAROU) {
          // O prazo chegou com a leitura em andamento (o cancelamento rejeita depois, por `throwIfAborted`).
          parouNoTeto = true;
          return;
        }
        if (filhas === null) {
          pulados += 1;
          return;
        }
        const ehDev = item.entrada === dev;
        const ehAnalise = item.entrada === analise;
        if (filhas.some((f) => f.nome === '.git' && f.tipo === 'pasta')) {
          if (!(doKaiser && (ehDev || ehAnalise))) repositorios.push(caminho);
          return;
        }
        // Com `dev/` e `analise/`, só eles descem (os soltos na raiz já entraram na profundidade 1).
        if (doKaiser && !ehDev && !ehAnalise) return;
        for (const filha of filhas) {
          if (entra(filha) && !enfileirar({ profundidade: 2, caminho: win32.join(caminho, filha.nome), deAnalise: doKaiser && ehAnalise })) break;
        }
        return;
      }
      const git = await limite.esperar(fs.git(item.caminho)).catch(() => null);
      if (git === PAROU) {
        parouNoTeto = true;
        return;
      }
      if (git === null) {
        pulados += 1;
        return;
      }
      if (git !== 'pasta') return;
      if (item.deAnalise) foraDeAnalise += 1;
      else repositorios.push(item.caminho);
    };

    await new Promise<void>((terminar) => {
      let ativos = 0;
      let terminou = false;
      const acabar = () => {
        if (terminou) return;
        terminou = true;
        terminar();
      };
      // O temporizador do prazo pode disparar ~1 ms antes de `Date.now()` passar do fim: a parada pelo limite é parada pelo
      // prazo assim mesmo, sem depender do relógio (o cancelamento rejeita depois, por `throwIfAborted`).
      void limite.passou.then(() => {
        if (terminou) return;
        parouNoTeto = true;
        acabar();
      });
      const puxar = (): void => {
        while (!terminou && ativos < PARALELAS && proximo < fila.length && !sinal.aborted && !passouDoPrazo()) {
          if (olhadas >= opcoes.teto) {
            parouNoTeto = true;
            break;
          }
          const item = fila[proximo++]!;
          olhadas += 1;
          opcoes.aoAvancar(olhadas);
          ativos += 1;
          void olhar(item).finally(() => {
            ativos -= 1;
            puxar();
          });
        }
        if (ativos === 0) acabar();
      };
      puxar();
    });

    sinal.throwIfAborted();
    if (proximo < fila.length) parouNoTeto = true;
    passouDoPrazo();
    return { repositorios: [...repositorios].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())), foraDeAnalise, pulados, parouNoTeto };
  } finally {
    limite.encerrar();
  }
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
  async tipo(caminho) {
    try {
      const s = await lstat(caminho);
      return s.isSymbolicLink() ? 'link' : s.isDirectory() ? 'pasta' : 'arquivo';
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

/**
 * O caminho de `raiz\relativo` quando cada segmento é pasta comum: um ponto de reanálise no caminho (junção, link simbólico,
 * inclusive um que levaria a `\\host\share`) faz a entrada ser pulada sem ser resolvida, então nenhum alvo de link é tocado e
 * nenhuma conexão de rede sai (CA-17.2). Sem links no caminho, o caminho real é o próprio. `null`: pulada; `PAROU`: o limite
 * chegou antes. O relativo já foi conferido pelo texto (não sai da raiz, não é UNC nem absoluto).
 */
async function caminhoSemLinks(raiz: string, relativo: string, fs: SistemaDeArquivosDaProcura, limite: Limite): Promise<string | null | typeof PAROU> {
  let atual = raiz;
  for (const segmento of relativo.split('\\')) {
    atual = win32.join(atual, segmento);
    const tipo = await limite.esperar(fs.tipo(atual)).catch(() => 'ausente' as const);
    if (tipo === PAROU) return PAROU;
    if (tipo !== 'pasta') return null;
  }
  return atual;
}

export interface DependenciasDaProcuraNaPasta {
  fs?: SistemaDeArquivosDaProcura;
  lerManifesto?: (raiz: string) => Promise<LeituraDoManifesto>;
}

/**
 * A procura com o manifesto, dentro de um só prazo e do mesmo cancelamento: `manifestoInvalido` pede o aviso; as entradas do
 * manifesto que têm link no caminho, que não existem ou que não são repositório são puladas e contadas. Entrada que o prazo
 * alcança também é pulada, com `parouNoTeto`.
 */
export async function procurarNaPasta(
  raiz: string,
  opcoes: OpcoesDaProcura,
  deps: DependenciasDaProcuraNaPasta = {},
): Promise<ResultadoDaProcura & { manifestoInvalido: boolean }> {
  const fs = deps.fs ?? SISTEMA_DE_ARQUIVOS_DA_PROCURA;
  const fim = Date.now() + opcoes.prazoMs;
  const procura = await procurarRepositorios(raiz, fs, opcoes);
  const limite = criarLimite(fim, opcoes.sinal);
  try {
    const arquivo = await limite.esperar((deps.lerManifesto ?? lerArquivoDoManifesto)(raiz));
    opcoes.sinal.throwIfAborted();
    if (arquivo === PAROU || arquivo.tipo === 'ausente') return { ...procura, manifestoInvalido: false };
    const relativos = arquivo.tipo === 'ok' ? relativosDoManifesto(raiz, arquivo.texto) : null;
    if (relativos === null) return { ...procura, manifestoInvalido: true };
    let parou = false;
    const reais = await Promise.all(
      relativos.map(async (relativo) => {
        if (relativo === null) return null;
        const caminho = await caminhoSemLinks(raiz, relativo, fs, limite);
        if (caminho === PAROU) parou = true;
        return caminho === PAROU ? null : caminho;
      }),
    );
    opcoes.sinal.throwIfAborted();
    const manifesto = aceitarEntradas(raiz, reais);
    const gits = await Promise.all(manifesto.entradas.map((entrada) => limite.esperar(fs.git(entrada)).catch(() => 'sem-acesso' as const)));
    opcoes.sinal.throwIfAborted();
    const repositorios: string[] = [];
    let puladas = manifesto.puladas;
    manifesto.entradas.forEach((entrada, i) => {
      if (gits[i] === PAROU) parou = true;
      if (gits[i] === 'pasta') repositorios.push(entrada);
      else puladas += 1;
    });
    // A lista é a do manifesto; a procura continua dando a contagem de `analise/` e as pastas sem permissão.
    return { repositorios, foraDeAnalise: procura.foraDeAnalise, pulados: procura.pulados + puladas, parouNoTeto: parou || procura.parouNoTeto, manifestoInvalido: false };
  } finally {
    limite.encerrar();
  }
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
  /** O prazo da procura inteira, leituras do `origin` incluídas (padrão: `PRAZO_DA_PROCURA_MS`; menor só nos testes). */
  prazoMs?: number;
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
      const prazoMs = deps.prazoMs ?? PRAZO_DA_PROCURA_MS;
      const fim = Date.now() + prazoMs;
      const achado = await procurarNaPasta(raiz, { teto: TETO_DA_PROCURA, prazoMs, ...opcoes }, deps);
      if (achado.manifestoInvalido) deps.avisar({ nivel: 'aviso', texto: AVISO_DO_MANIFESTO_INVALIDO });
      // O `origin` de cada achado corre contra o mesmo prazo e o mesmo cancelamento (antivírus, unidade de rede): a leitura que
      // não termina a tempo dá o item sem dono, e "Cancelar" não espera nenhuma.
      const limite = criarLimite(fim, opcoes.sinal);
      let repositorios: Array<string | null>;
      try {
        const lidos = await Promise.all(achado.repositorios.map((p) => limite.esperar((deps.repositorioDe ?? lerRepositorioDoOrigin)(p)).catch(() => null)));
        repositorios = lidos.map((r) => (r === PAROU ? null : r));
      } finally {
        limite.encerrar();
      }
      opcoes.sinal.throwIfAborted();
      const montado = montarItens(achado.repositorios, deps.situacoes(achado.repositorios), repositorios, deps.workspaces());
      const resultadoId = deps.resultados.guardar(caminho, montado.pastas);
      return ok({ resultadoId, nome: win32.basename(caminho) || caminho, itens: montado.itens, foraDeAnalise: achado.foraDeAnalise, pulados: achado.pulados + montado.recusadas, parouNoTeto: achado.parouNoTeto });
    },
  };
}
