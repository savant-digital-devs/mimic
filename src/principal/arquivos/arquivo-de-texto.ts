// Leitura e gravação dos arquivos que o editor abre (fatia 06; R-03.5, R-03.6, D-048), sempre confinadas à pasta do projeto.
// Só bytes: o que eles significam (codificação, fim de linha, conflito) é decidido por quem chama (`principal/editor`).
//
// Gravar é substituir: o conteúdo novo vai para um temporário de nome reservado (`.~mimic-<16hex>.tmp`, D-154) na mesma pasta
// do arquivo real, com criação exclusiva e descarga em disco, e o temporário é renomeado por cima do arquivo. O disco é lido e
// conferido por quem chama (`compor`) imediatamente antes; em qualquer falha o arquivo fica como estava e o temporário é
// apagado. Nada daqui vai ao log além do código da falha: nunca caminho, nome nem conteúdo.
import { randomBytes } from 'node:crypto';
import { mkdir, open, rename, rm, stat, type FileHandle } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { nomeDoTemporario } from '../../compartilhado/arvore/escondidos';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { registrarErro } from '../log/log';
import { caminhoExato, estaDentro } from './canonico';
import { validarRelativo } from './confinar';
import { resultadoDeErroDeDisco } from './erro-de-disco';
import { confirmarDentro, foraDoProjeto, resolverRaiz, resolverReal } from './operacoes';

/** Um arquivo do projeto já resolvido pelo sistema: links e junções seguidos, dentro da raiz. */
export interface ArquivoLocalizado {
  /** Raiz real do projeto, na forma exata (a base do confinamento). */
  raiz: string;
  /** Caminho real do arquivo. Fica no principal: nunca vai à interface (D-050). */
  real: string;
  /** O caminho real relativo à raiz, com `\` e a caixa do disco. */
  relativo: string;
  /** Identidade do arquivo dentro do projeto: o relativo real sem diferença de caixa (R-03.1). */
  chave: string;
}

const naoEArquivo = <T>() => falha<T>('ENTRADA_INVALIDA', 'O caminho não é um arquivo.');

/**
 * Resolve `relativo` para o arquivo real e confere que ele está dentro do projeto. O texto é validado antes de tocar o disco;
 * link ou junção para fora volta `FORA_DO_PROJETO`; o que não existe, o erro de disco (`NAO_ENCONTRADO`...).
 */
export async function localizarArquivo(raizReal: string, relativo: string): Promise<Resultado<ArquivoLocalizado>> {
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  if (valido.valor === '') return falha('ENTRADA_INVALIDA', 'Caminho inválido: é a própria raiz.');
  const raizOk = await resolverRaiz(raizReal);
  if (!raizOk.ok) return raizOk;
  const raiz = raizOk.valor;
  const resolvido = await resolverReal(join(raizReal, valido.valor));
  if ('erro' in resolvido) return resultadoDeErroDeDisco(resolvido.erro);
  const real = caminhoExato(resolvido.real);
  if (!estaDentro(raiz, real)) return foraDoProjeto();
  if (real === raiz) return naoEArquivo();
  const relativoReal = real.slice(raiz.length).replace(/^\\+/, '');
  return ok({ raiz, real, relativo: relativoReal, chave: relativoReal.toLowerCase() });
}

export interface ArquivoLido {
  /** O arquivo inteiro, ou `null` quando ele passa do limite pedido (aí só o tamanho é lido). */
  bytes: Buffer | null;
  /** Tamanho em disco no momento da leitura. */
  tamanho: number;
  /** Data de modificação (ms). */
  modificadoEm: number;
  /** O atributo "somente leitura" do Windows está ligado. */
  somenteLeitura: boolean;
}

const PEDACO_DA_LEITURA = 1_048_576;

/** Lê o identificador aberto até o fim, em pedaços, parando se o sinal for abortado (o prazo de quem chamou estourou). */
async function lerTudo(identificador: FileHandle, tamanho: number, sinal?: AbortSignal): Promise<Buffer | null> {
  const destino = Buffer.allocUnsafe(tamanho);
  let lidos = 0;
  while (lidos < tamanho) {
    if (sinal?.aborted) return null;
    const { bytesRead } = await identificador.read(destino, lidos, Math.min(PEDACO_DA_LEITURA, tamanho - lidos), lidos);
    // Encolheu durante a leitura: vale o que foi lido (o hash de quem chama acusa a diferença na próxima conferência).
    if (bytesRead === 0) break;
    lidos += bytesRead;
  }
  return destino.subarray(0, lidos);
}

/**
 * Lê o arquivo localizado. O tamanho é conferido primeiro (R-03.5): acima de `limiteBytes` nada é lido e `bytes` volta `null`.
 * A identidade do arquivo aberto é reconferida contra o projeto (`confirmarDentro`), como nas outras leituras confinadas.
 */
export async function lerArquivoLocalizado(local: ArquivoLocalizado, limiteBytes: number, sinal?: AbortSignal): Promise<Resultado<ArquivoLido>> {
  let identificador: FileHandle | undefined;
  try {
    identificador = await open(local.real, 'r');
    const confirmado = await confirmarDentro(identificador, local.real, local.raiz);
    if (!confirmado.ok) return confirmado;
    const info = await identificador.stat();
    if (!info.isFile()) return naoEArquivo();
    // No Windows o Node tira os bits de escrita do `mode` quando o atributo "somente leitura" está ligado.
    const atributos = { tamanho: info.size, modificadoEm: info.mtimeMs, somenteLeitura: (info.mode & 0o200) === 0 };
    if (info.size > limiteBytes) return ok({ bytes: null, ...atributos });
    const bytes = await lerTudo(identificador, info.size, sinal);
    if (bytes === null) return falha('TEMPO_ESGOTADO');
    return ok({ bytes, ...atributos, tamanho: bytes.byteLength });
  } catch (erro) {
    return resultadoDeErroDeDisco(erro);
  } finally {
    await identificador?.close().catch(() => undefined);
  }
}

/** Tamanho e data do arquivo localizado, sem ler o conteúdo: o atalho da conferência de alteração externa (R-03.8). */
export async function estadoDoArquivoLocalizado(local: ArquivoLocalizado): Promise<Resultado<{ tamanho: number; modificadoEm: number }>> {
  try {
    const info = await stat(local.real);
    return ok({ tamanho: info.size, modificadoEm: info.mtimeMs });
  } catch (erro) {
    return resultadoDeErroDeDisco(erro);
  }
}

export interface ArquivoCriado {
  /** O relativo do arquivo real criado, com `\` e a caixa do disco. */
  relativo: string;
  chave: string;
  tamanho: number;
  modificadoEm: number;
}

/**
 * Cria um arquivo que não existe (recriar o que foi apagado no disco, R-03.9), com as pastas-mãe que faltarem. Sempre dentro
 * do projeto: cada pasta-mãe que já existe é resolvida pelo sistema e conferida contra a raiz antes de qualquer criação, então
 * uma junção para fora no caminho recusa (`FORA_DO_PROJETO`) sem criar nada. A criação é exclusiva: se o arquivo reapareceu
 * nesse meio-tempo, nada é escrito por cima dele (`CONFLITO_DISCO`).
 */
export async function criarArquivoNoProjeto(raizReal: string, relativo: string, bytes: Uint8Array): Promise<Resultado<ArquivoCriado>> {
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  if (valido.valor === '') return falha('ENTRADA_INVALIDA', 'Caminho inválido: é a própria raiz.');
  const raizOk = await resolverRaiz(raizReal);
  if (!raizOk.ok) return raizOk;
  const raiz = raizOk.valor;
  const pastas = valido.valor.split('\\');
  const nome = pastas.pop() ?? '';
  let pasta = raiz;
  let faltam: string[] = [];
  for (let i = 0; i < pastas.length; i += 1) {
    const resolvido = await resolverReal(join(pasta, pastas[i] ?? ''));
    if ('erro' in resolvido) {
      if (codigoDoErro(resolvido.erro) !== 'ENOENT') return resultadoDeErroDeDisco(resolvido.erro);
      faltam = pastas.slice(i);
      break;
    }
    const real = caminhoExato(resolvido.real);
    if (!estaDentro(raiz, real)) return foraDoProjeto();
    pasta = real;
  }
  try {
    const destinoDaPasta = join(pasta, ...faltam);
    if (faltam.length > 0) await mkdir(destinoDaPasta, { recursive: true });
    const destino = join(destinoDaPasta, nome);
    await discoDaGravacao.criarTemporario(destino, bytes);
    const resolvido = await resolverReal(destino);
    if ('erro' in resolvido) return await resultadoDeErroDeDisco(resolvido.erro);
    const real = caminhoExato(resolvido.real);
    if (!estaDentro(raiz, real)) return foraDoProjeto();
    const info = await stat(real);
    const relativoReal = real.slice(raiz.length).replace(/^\\+/, '');
    return ok({ relativo: relativoReal, chave: relativoReal.toLowerCase(), tamanho: info.size, modificadoEm: info.mtimeMs });
  } catch (erro) {
    if (codigoDoErro(erro) === 'EEXIST') return falha('CONFLITO_DISCO');
    return resultadoDeErroDeDisco(erro);
  }
}

function codigoDoErro(erro: unknown): string | undefined {
  const codigo = (erro as { code?: unknown } | null)?.code;
  return typeof codigo === 'string' ? codigo : undefined;
}

/**
 * O disco visto pela gravação. Os testes trocam partes dele para injetar falha em cada ponto (CA-03.9) e bloqueio passageiro
 * (CA-03.13); nada disto chega por IPC.
 */
export interface DiscoDaGravacao {
  /** O arquivo atual, até `limiteBytes` (acima disso, `bytes` nulo). A falha volta como `Resultado`, já com o código do contrato. */
  ler(local: ArquivoLocalizado, limiteBytes: number): Promise<Resultado<ArquivoLido>>;
  /** Tamanho e data do arquivo agora, para a reconferência logo antes de substituir. */
  estado(caminho: string): Promise<{ tamanho: number; modificadoEm: number }>;
  /** Cria o temporário (criação exclusiva), grava, descarrega em disco e fecha. Se falhar depois de criar, apaga o que criou. */
  criarTemporario(caminho: string, bytes: Uint8Array): Promise<void>;
  renomear(de: string, para: string): Promise<void>;
  apagar(caminho: string): Promise<void>;
  /** Abre o arquivo para escrita e fecha, sem mudar nada: separa "em uso" de "acesso negado" quando a substituição falha. */
  provarEscrita(caminho: string): Promise<void>;
}

export const discoDaGravacao: DiscoDaGravacao = {
  ler: (local, limiteBytes) => lerArquivoLocalizado(local, limiteBytes),
  async estado(caminho) {
    const info = await stat(caminho);
    return { tamanho: info.size, modificadoEm: info.mtimeMs };
  },
  async criarTemporario(caminho, bytes) {
    // `wx`: se o nome já existe, falha sem tocar nele (o arquivo de outro nunca é truncado nem apagado por engano).
    const identificador = await open(caminho, 'wx');
    try {
      try {
        await identificador.writeFile(bytes);
        await identificador.sync();
      } finally {
        await identificador.close();
      }
    } catch (erro) {
      // Criado por esta chamada e incompleto: não pode sobrar (CA-03.9).
      await rm(caminho, { force: true }).catch(() => undefined);
      throw erro;
    }
  },
  renomear: (de, para) => rename(de, para),
  apagar: (caminho) => rm(caminho, { force: true }),
  async provarEscrita(caminho) {
    const identificador = await open(caminho, 'r+');
    await identificador.close();
  },
};

export interface OpcoesDaGravacao {
  disco?: DiscoDaGravacao;
  /** Espera entre tentativas. Os testes passam uma espera imediata. */
  esperar?: (ms: number) => Promise<void>;
  /** Os 16 dígitos hexadecimais do nome do temporário. */
  aleatorio?: () => string;
}

/** R-03.10: bloqueio passageiro tem até 3 tentativas em cerca de 1 segundo (0 ms, 400 ms e 900 ms). */
export const ESPERAS_ENTRE_TENTATIVAS_MS: readonly number[] = [400, 500];
const TENTATIVAS_DE_NOME = 3;

const codigoDe = (erro: unknown): string | undefined => {
  const codigo = (erro as { code?: unknown } | null)?.code;
  return typeof codigo === 'string' ? codigo : undefined;
};

type Etapa = 'ler' | 'temporario' | 'renomear';

/** Erro do sistema carregando a etapa em que aconteceu (a mesma falha pede tratamento diferente em cada uma). */
class FalhaNaEtapa extends Error {
  constructor(
    readonly etapa: Etapa,
    readonly causa: unknown,
  ) {
    super('falha na gravação');
  }
}

/**
 * Passageiro: `EBUSY` (violação de compartilhamento) em qualquer etapa; na substituição, também `EPERM` e `EACCES`, que é
 * como o Windows recusa renomear por cima de um arquivo aberto por outro programa (ou ainda preso pelo antivírus).
 */
function passageiro(falhou: FalhaNaEtapa): boolean {
  const codigo = codigoDe(falhou.causa);
  return codigo === 'EBUSY' || (falhou.etapa === 'renomear' && (codigo === 'EPERM' || codigo === 'EACCES'));
}

const emUso = (): NodeJS.ErrnoException => Object.assign(new Error('em uso'), { code: 'EBUSY' });

/**
 * O erro que vira o motivo da falha. A substituição recusada com "acesso negado" é ambígua: se o arquivo abre para escrita
 * (ou a abertura acusa uso), quem impede é outro programa com o arquivo aberto → "arquivo em uso por outro programa"; se nem
 * abre, é permissão de verdade → "acesso negado".
 */
async function causaFinal(falhou: FalhaNaEtapa, destino: string, disco: DiscoDaGravacao): Promise<unknown> {
  const codigo = codigoDe(falhou.causa);
  if (falhou.etapa !== 'renomear' || (codigo !== 'EPERM' && codigo !== 'EACCES')) return falhou.causa;
  try {
    await disco.provarEscrita(destino);
    return emUso();
  } catch (erro) {
    return codigoDe(erro) === 'EBUSY' ? emUso() : falhou.causa;
  }
}

export interface ArquivoSubstituido {
  bytes: Uint8Array;
  tamanho: number;
  modificadoEm: number;
}

/**
 * Substitui o arquivo localizado pelo que `compor` devolver para o conteúdo que está em disco agora (D-048):
 * 1. lê o disco (até `lerAte` bytes; acima disso `compor` recebe `null`) e chama `compor`, que confere a base da aba e monta os
 *    bytes novos, ou recusa (conflito) — a recusa volta como está e nada é escrito;
 * 2. arquivo com o atributo "somente leitura" → `ACESSO_NEGADO`, sem tocar no atributo (CA-03.12);
 * 3. grava o temporário reservado na mesma pasta (uma vez só, mesmo com novas tentativas);
 * 4. reconfere tamanho e data logo antes de substituir; se mudaram, relê e chama `compor` de novo;
 * 5. renomeia o temporário por cima do arquivo.
 * Bloqueio passageiro (arquivo em uso) repete do passo 1, até 3 tentativas em cerca de 1 s (R-03.10). Em toda saída sem
 * substituição o temporário é apagado (CA-03.9). Resta a janela de milissegundos entre o passo 4 e o 5 (limite declarado na
 * D-048). A gravação não tem prazo: escrita abandonada no meio poderia terminar depois, sem ninguém saber (ver `prazo.ts`).
 */
export async function substituirArquivo(
  local: ArquivoLocalizado,
  lerAte: number,
  compor: (atual: Uint8Array | null) => Resultado<Uint8Array>,
  opcoes: OpcoesDaGravacao = {},
): Promise<Resultado<ArquivoSubstituido>> {
  const disco = opcoes.disco ?? discoDaGravacao;
  const esperar = opcoes.esperar ?? ((ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms)));
  const aleatorio = opcoes.aleatorio ?? (() => randomBytes(8).toString('hex'));
  const pasta = dirname(local.real);
  // Num objeto (e não em variáveis soltas) porque quem escreve é a função interna e quem lê é o `finally`.
  const andamento: { temporario: string | null; substituiu: boolean } = { temporario: null, substituiu: false };

  const naEtapa = async <T>(etapa: Etapa, fazer: () => Promise<T>): Promise<T> => {
    try {
      return await fazer();
    } catch (erro) {
      throw new FalhaNaEtapa(etapa, erro);
    }
  };

  const criarTemporario = async (bytes: Uint8Array): Promise<string> => {
    for (let tentativa = 1; ; tentativa += 1) {
      const caminho = join(pasta, nomeDoTemporario(aleatorio()));
      try {
        await disco.criarTemporario(caminho, bytes);
        return caminho;
      } catch (erro) {
        // Nome já usado (um acaso em 2^64, ou um órfão): tenta outro; o arquivo que já existia não é tocado.
        if (codigoDe(erro) !== 'EEXIST' || tentativa === TENTATIVAS_DE_NOME) throw new FalhaNaEtapa('temporario', erro);
      }
    }
  };

  /** A leitura devolve `Resultado`; o arquivo em uso vira exceção da etapa, para entrar nas novas tentativas. */
  const lerOuLancar = async (): Promise<Resultado<ArquivoLido>> => {
    const lido = await naEtapa('ler', () => disco.ler(local, lerAte));
    if (!lido.ok && lido.erro.codigo === 'EM_USO') throw new FalhaNaEtapa('ler', emUso());
    return lido;
  };

  /** Uma tentativa inteira. Devolve o resultado, ou lança `FalhaNaEtapa`. */
  const tentar = async (): Promise<Resultado<ArquivoSubstituido>> => {
    const lido = await lerOuLancar();
    if (!lido.ok) return lido;
    const composto = compor(lido.valor.bytes);
    if (!composto.ok) return composto;
    if (lido.valor.somenteLeitura) return falha('ACESSO_NEGADO');
    // O temporário sai do conteúdo conferido; nas novas tentativas o conteúdo conferido é o mesmo (senão `compor` recusa).
    const origem = (andamento.temporario ??= await criarTemporario(composto.valor));
    const agora = await naEtapa('ler', () => disco.estado(local.real));
    if (agora.tamanho !== lido.valor.tamanho || agora.modificadoEm !== lido.valor.modificadoEm) {
      const denovo = await lerOuLancar();
      if (!denovo.ok) return denovo;
      const reconferido = compor(denovo.valor.bytes);
      if (!reconferido.ok) return reconferido;
    }
    await naEtapa('renomear', () => disco.renomear(origem, local.real));
    andamento.substituiu = true;
    // A data nova só serve de atalho para a próxima conferência (quem decide é o hash): se não der para ler, vale a de agora.
    const depois = await disco.estado(local.real).catch(() => ({ tamanho: composto.valor.byteLength, modificadoEm: Date.now() }));
    return ok({ bytes: composto.valor, tamanho: composto.valor.byteLength, modificadoEm: depois.modificadoEm });
  };

  try {
    for (let tentativa = 0; ; tentativa += 1) {
      try {
        return await tentar();
      } catch (erro) {
        if (!(erro instanceof FalhaNaEtapa)) return await resultadoDeErroDeDisco(erro);
        const espera = ESPERAS_ENTRE_TENTATIVAS_MS[tentativa];
        if (!passageiro(erro) || espera === undefined) return await resultadoDeErroDeDisco(await causaFinal(erro, local.real, disco));
        await esperar(espera);
      }
    }
  } finally {
    if (andamento.temporario !== null && !andamento.substituiu) {
      await disco.apagar(andamento.temporario).catch((erro: unknown) => registrarErro('arquivos', 'arquivos.temporario_nao_apagado', erro));
    }
  }
}
