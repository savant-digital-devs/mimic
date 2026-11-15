import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { caminhoExato, estaDentro } from './canonico';
import { validarRelativo } from './confinar';
import { resultadoDeErroDeDisco } from './erro-de-disco';
import { foraDoProjeto, resolverRaiz, resolverReal } from './operacoes';

/** O que uma pasta do projeto tem, para a lista de "abrir arquivo pelo nome" (F-12): só nomes, nunca conteúdo. */
export interface ConteudoDaPasta {
  arquivos: string[];
  pastas: string[];
}

/**
 * Lê uma pasta do projeto para o índice de arquivos (R-12.2). Mais leve que `listarNoProjeto` (não resolve cada link nem
 * ordena), com a mesma regra de confinamento: a pasta tem de resolver, pelo sistema, para dentro da raiz do projeto, e é o
 * caminho resolvido que é lido. Link simbólico e junção não entram na resposta, nem como arquivo nem como pasta: o índice não
 * segue link, então nada de fora do projeto é listado, e o que um link de dentro aponta já aparece pelo caminho real.
 * Sem prazo próprio: quem chama põe o dele.
 */
export async function lerPastaParaIndice(raizReal: string, relativo: string): Promise<Resultado<ConteudoDaPasta>> {
  const valido = validarRelativo(relativo);
  if (!valido.ok) return valido;
  const raizOk = await resolverRaiz(raizReal);
  if (!raizOk.ok) return raizOk;
  const resolvida = await resolverReal(join(raizReal, valido.valor));
  if ('erro' in resolvida) return resultadoDeErroDeDisco(resolvida.erro);
  if (!estaDentro(raizOk.valor, caminhoExato(resolvida.real))) return foraDoProjeto();
  try {
    const entradas = await readdir(resolvida.real, { withFileTypes: true });
    const conteudo: ConteudoDaPasta = { arquivos: [], pastas: [] };
    for (const entrada of entradas) {
      if (entrada.isSymbolicLink()) continue;
      if (entrada.isFile()) conteudo.arquivos.push(entrada.name);
      else if (entrada.isDirectory()) conteudo.pastas.push(entrada.name);
    }
    return ok(conteudo);
  } catch (erro) {
    // O caminho existe e não é pasta (um arquivo tomou o lugar dela): para o índice, a pasta não existe mais.
    if ((erro as NodeJS.ErrnoException).code === 'ENOTDIR') return falha('NAO_ENCONTRADO');
    return resultadoDeErroDeDisco(erro);
  }
}
