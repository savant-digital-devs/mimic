// Conferência de existência de uma pasta de projeto (D-105, D-106). É o que a sonda de pastas roda, no processo dela:
// uma pasta de rede inalcançável prende a chamada de disco aqui, nunca no principal.
import { opendir, stat } from 'node:fs/promises';
import type { CodigoErro } from '../../compartilhado/erros';
import { normalizarParaExibicao, resolverCanonico } from './canonico';
import { codigoDeErroDeDisco } from './erro-de-disco';

export type ResultadoDaVerificacao = { estado: 'disponivel'; chave: string; exibicao: string; real: string } | { estado: 'indisponivel'; codigo: CodigoErro };

/**
 * A pasta existe, é pasta e dá para listar? Resolve a chave canônica (junção, `subst`, nome curto), confere com `stat`
 * que é pasta (arquivo no lugar conta como `NAO_ENCONTRADO`) e lê uma entrada (`ACESSO_NEGADO` quando a leitura é negada).
 * Nunca rejeita: todo erro vira código do contrato, sem o texto da exceção nem o caminho.
 */
export async function verificarPasta(caminho: string): Promise<ResultadoDaVerificacao> {
  try {
    const { chave, real } = await resolverCanonico(caminho);
    if (!(await stat(caminho)).isDirectory()) return { estado: 'indisponivel', codigo: 'NAO_ENCONTRADO' };
    const pasta = await opendir(caminho, { bufferSize: 1 });
    try {
      await pasta.read();
    } finally {
      await pasta.close();
    }
    return { estado: 'disponivel', chave, exibicao: normalizarParaExibicao(caminho), real };
  } catch (erro) {
    return { estado: 'indisponivel', codigo: await codigoDeErroDeDisco(erro) };
  }
}
