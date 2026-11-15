import { open, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { validarRelativo } from './confinar';
import { resultadoDeErroDeDisco } from './erro-de-disco';
import { confirmarDentro, resolverRaiz } from './operacoes';

/**
 * Lê os bytes de uma imagem do projeto para o preview de Markdown (R-11.5), com o confinamento de `lerNoProjeto` (o arquivo
 * aberto tem de resolver para dentro da raiz: link ou junção para fora é recusado) e com teto de tamanho: acima de
 * `limiteBytes` nada é lido. Só arquivo comum. O conteúdo não vai a log nenhum. Sem prazo próprio: quem chama põe o dele.
 */
export async function lerImagemNoProjeto(raizReal: string, relativo: string, limiteBytes: number): Promise<Resultado<Uint8Array>> {
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  if (valido.valor === '') return falha('ENTRADA_INVALIDA', 'Caminho inválido: é a própria raiz.');
  const raizOk = await resolverRaiz(raizReal);
  if (!raizOk.ok) return raizOk;
  const caminho = join(raizReal, valido.valor);
  let identificador: FileHandle | undefined;
  try {
    identificador = await open(caminho, 'r');
    const confirmado = await confirmarDentro(identificador, caminho, raizOk.valor);
    if (!confirmado.ok) return confirmado;
    const info = await identificador.stat();
    if (!info.isFile()) return falha('ENTRADA_INVALIDA', 'O caminho não é um arquivo.');
    if (info.size > limiteBytes) return falha('ENTRADA_INVALIDA', 'Imagem acima do limite de tamanho.');
    // Lê no máximo o teto mais um byte: se o arquivo cresceu depois da conferência, a leitura acusa e nada é entregue.
    const destino = new Uint8Array(Math.min(limiteBytes, info.size) + 1);
    let lidos = 0;
    while (lidos < destino.length) {
      const { bytesRead } = await identificador.read(destino, lidos, destino.length - lidos, lidos);
      if (bytesRead === 0) break;
      lidos += bytesRead;
    }
    if (lidos > limiteBytes) return falha('ENTRADA_INVALIDA', 'Imagem acima do limite de tamanho.');
    return ok(destino.subarray(0, lidos));
  } catch (erro) {
    return resultadoDeErroDeDisco(erro);
  } finally {
    await identificador?.close().catch(() => undefined);
  }
}
