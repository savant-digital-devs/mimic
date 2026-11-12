import { stat } from 'node:fs/promises';
import { parse } from 'node:path';
import { falha, type CodigoErro, type Resultado } from '../../compartilhado/erros';

const DE_UNIDADE = new Set(['ENODEV', 'ENXIO', 'ENETUNREACH', 'EHOSTUNREACH', 'ENETDOWN']);

/** Prazo da sondagem da unidade. Passou disso, a unidade conta como indisponível. */
const PRAZO_DA_SONDAGEM_MS = 1500;

/** Diz se a raiz da unidade (`C:\`, `\\servidor\compartilhamento\`) responde. Assíncrona: nunca trava o principal. */
export async function sondarUnidade(raiz: string): Promise<boolean> {
  try {
    await stat(raiz);
    return true;
  } catch {
    return false;
  }
}

const VALIDADE_DA_SONDAGEM_MS = 2000;

/**
 * Sondagem com uma chamada em curso por raiz de unidade, compartilhada pelas chamadas concorrentes, e o resultado em cache por
 * um tempo curto (rajadas de ENOENT na mesma unidade não geram uma rajada de `stat`, que seguraria threads do libuv). Uma
 * sondagem que rejeita vale como "ausente".
 */
export function criarSondagemDeduplicada(
  sondar: (raiz: string) => Promise<boolean>,
  validadeMs: number = VALIDADE_DA_SONDAGEM_MS,
  agora: () => number = Date.now,
): (raiz: string) => Promise<boolean> {
  const conhecidas = new Map<string, { resultado: Promise<boolean>; expira: number }>();
  return (raiz) => {
    const existente = conhecidas.get(raiz);
    if (existente && existente.expira > agora()) return existente.resultado;
    const registro = { resultado: Promise.resolve(false), expira: Number.POSITIVE_INFINITY };
    // Em curso, vale sem prazo (nunca duas sondagens da mesma raiz ao mesmo tempo); ao terminar, vale por `validadeMs`.
    registro.resultado = sondar(raiz)
      .catch(() => false)
      .then((presente) => {
        registro.expira = agora() + validadeMs;
        return presente;
      });
    conhecidas.set(raiz, registro);
    return registro.resultado;
  };
}

const sondagemPadrao = criarSondagemDeduplicada(sondarUnidade);

/**
 * A unidade do caminho está fora do ar? A sondagem é assíncrona e tem prazo. Ambiguidade aceita: estourar o prazo (disco lento,
 * pool de threads ocupado) também conta como unidade indisponível, em vez de um arquivo simplesmente ausente.
 */
async function unidadeAusente(caminho: string, sondar: (raiz: string) => Promise<boolean>, prazoMs: number): Promise<boolean> {
  const { root } = parse(caminho);
  if (root === '') return false;
  let relogio: NodeJS.Timeout | undefined;
  const prazo = new Promise<boolean>((resolver) => {
    relogio = setTimeout(() => resolver(false), prazoMs);
  });
  try {
    return !(await Promise.race([sondar(root).catch(() => false), prazo]));
  } finally {
    clearTimeout(relogio);
  }
}

/**
 * Traduz o erro do sistema (`code` do Node) para o código do contrato. O texto da exceção nunca sai daqui:
 * quem chama devolve só o código e a mensagem padrão dele, e registra o detalhe no log.
 * Só o ENOENT com caminho sonda o disco (para separar "unidade ausente" de "arquivo ausente"), de forma assíncrona e com prazo.
 */
export async function codigoDeErroDeDisco(erro: unknown, sondar: (raiz: string) => Promise<boolean> = sondagemPadrao, prazoMs: number = PRAZO_DA_SONDAGEM_MS): Promise<CodigoErro> {
  const { code, path } = (erro ?? {}) as { code?: unknown; path?: unknown };
  if (typeof code !== 'string') return 'INESPERADO';
  switch (code) {
    case 'EACCES':
    case 'EPERM':
      return 'ACESSO_NEGADO';
    case 'EBUSY':
      return 'EM_USO';
    case 'ENOSPC':
      return 'DISCO_CHEIO';
    case 'ENAMETOOLONG':
      return 'CAMINHO_LONGO';
    case 'ETIMEDOUT':
      return 'TEMPO_ESGOTADO';
    case 'ENOENT':
      return typeof path === 'string' && (await unidadeAusente(path, sondar, prazoMs)) ? 'UNIDADE_INDISPONIVEL' : 'NAO_ENCONTRADO';
    case 'ENOTDIR':
      return 'NAO_ENCONTRADO';
    default:
      return DE_UNIDADE.has(code) ? 'UNIDADE_INDISPONIVEL' : 'INESPERADO';
  }
}

let destinoDasFalhas: ((falhou: { codigo: CodigoErro; errno: string }) => void) | undefined;

/** Liga (ou desliga, com `undefined`) o registro das falhas de disco: só o código do contrato e o `code` do sistema, nunca caminho. */
export function aoFalharDeDisco(destino: typeof destinoDasFalhas): void {
  destinoDasFalhas = destino;
}

/** O resultado de falha para um erro de disco: código do contrato e mensagem padrão; o detalhe mínimo vai ao registro. */
export async function resultadoDeErroDeDisco<T = never>(erro: unknown): Promise<Resultado<T>> {
  const codigo = await codigoDeErroDeDisco(erro);
  const errno = (erro as { code?: unknown } | undefined)?.code;
  try {
    destinoDasFalhas?.({ codigo, errno: typeof errno === 'string' ? errno : 'desconhecido' });
  } catch {
    // O registro nunca pode mudar o resultado da operação.
  }
  return falha<T>(codigo);
}
