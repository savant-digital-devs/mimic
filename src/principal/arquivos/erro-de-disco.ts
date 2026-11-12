import { existsSync } from 'node:fs';
import { parse } from 'node:path';
import { falha, type CodigoErro, type Resultado } from '../../compartilhado/erros';

const DE_UNIDADE = new Set(['ENODEV', 'ENXIO', 'ENETUNREACH', 'EHOSTUNREACH', 'ENETDOWN']);

/** A raiz do caminho (`C:\` ou `\servidor\compartilhamento\`) não existe: a unidade sumiu. */
function unidadeAusente(caminho: string): boolean {
  const { root } = parse(caminho);
  return root !== '' && !existsSync(root);
}

/**
 * Traduz o erro do sistema (`code` do Node) para o código do contrato. O texto da exceção nunca sai daqui:
 * quem chama devolve só o código e a mensagem padrão dele, e registra o detalhe no log.
 */
export function codigoDeErroDeDisco(erro: unknown): CodigoErro {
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
      return typeof path === 'string' && unidadeAusente(path) ? 'UNIDADE_INDISPONIVEL' : 'NAO_ENCONTRADO';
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
export function resultadoDeErroDeDisco<T = never>(erro: unknown): Resultado<T> {
  const codigo = codigoDeErroDeDisco(erro);
  const errno = (erro as { code?: unknown } | undefined)?.code;
  try {
    destinoDasFalhas?.({ codigo, errno: typeof errno === 'string' ? errno : 'desconhecido' });
  } catch {
    // O registro nunca pode mudar o resultado da operação.
  }
  return falha<T>(codigo);
}
