import { lstat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { caminhoExato, caminhoRealNativo, estaDentro } from './canonico';
import { validarRelativo } from './confinar';
import { resultadoDeErroDeDisco } from './erro-de-disco';
import { comPrazo } from './prazo';

/**
 * Confere um item (arquivo, pasta ou link) de um projeto local antes de o Explorer marcá-lo (D-152). A raiz de rede (UNC) ou de
 * dispositivo (prefixo de barra, barra, interrogação, barra) é recusada só pelo texto, sem tocar o disco. O relativo passa por `validarRelativo` e não pode ser vazio
 * (a raiz não tem menu de item). Depois, dentro de `comPrazo` de 2 s (D-105): `lstat` do item sem seguir link (o item que é
 * link é o próprio link, que o Explorer só marca, nunca abre) e o caminho real da pasta-mãe, que precisa estar dentro da raiz
 * (item dentro de junção para fora é `FORA_DO_PROJETO`). Devolve o caminho do item: nunca se executa nada com ele.
 */
export async function conferirItemLocal(raizReal: string, relativo: string): Promise<Resultado<string>> {
  if (typeof raizReal !== 'string' || /^[\\/]{2}/.test(raizReal) || !/^[a-z]:[\\/]/i.test(raizReal)) {
    return falha('UNIDADE_INDISPONIVEL', 'Pasta em rede ou de dispositivo não é aceita.');
  }
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  if (valido.valor === '') return falha('ENTRADA_INVALIDA', 'Caminho inválido: é a própria raiz.');
  const raiz = caminhoExato(raizReal);
  const item = join(raizReal, valido.valor);
  const mae = join(raizReal, dirname(valido.valor));
  return comPrazo<string>(async () => {
    try {
      const realDaMae = await caminhoRealNativo(mae);
      if (!estaDentro(raiz, caminhoExato(realDaMae))) return falha('FORA_DO_PROJETO', 'O caminho resolve para fora da pasta do projeto.');
      await lstat(item);
      return ok(item);
    } catch (erro) {
      return resultadoDeErroDeDisco<string>(erro);
    }
  });
}
