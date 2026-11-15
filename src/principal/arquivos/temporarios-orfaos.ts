// Limpeza dos temporários de gravação órfãos (D-048, D-189): o Mimic grava por um temporário de nome reservado
// (`.~mimic-<16hex>.tmp`, D-154) na pasta do arquivo, e ele só sobra se o Mimic cair entre criar e renomear. Como pode estar em
// qualquer pasta do projeto, varrer o projeto inteiro ao abrir custaria caro num projeto grande: a limpeza acontece quando a
// pasta é listada pela árvore (a raiz ao abrir o projeto; as demais ao serem abertas), sobre a lista que ela já leu.
//
// Só some o que é com certeza lixo do Mimic: arquivo comum (nunca link nem pasta), com o nome reservado exato e parado há
// mais de um minuto (uma gravação em andamento dura segundos). Falha ao apagar não é erro de ninguém: fica para a próxima.
import { lstat, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { PADRAO_DO_TEMPORARIO } from '../../compartilhado/arvore/escondidos';

/** Idade mínima do temporário para ser tratado como órfão. */
export const IDADE_DO_ORFAO_MS = 60_000;

export interface DiscoDosOrfaos {
  /** Sem seguir link: o tipo e a data de modificação do próprio item. */
  estado(caminho: string): Promise<{ arquivoComum: boolean; modificadoEm: number }>;
  apagar(caminho: string): Promise<void>;
}

const DISCO_REAL: DiscoDosOrfaos = {
  async estado(caminho) {
    const info = await lstat(caminho);
    return { arquivoComum: info.isFile() && !info.isSymbolicLink(), modificadoEm: info.mtimeMs };
  },
  apagar: (caminho) => unlink(caminho),
};

/**
 * Apaga, da pasta já conferida como de dentro do projeto, os temporários órfãos entre os nomes dados. Devolve quantos apagou.
 * Nunca rejeita.
 */
export async function limparTemporariosOrfaos(pastaReal: string, nomes: readonly string[], opcoes: { disco?: DiscoDosOrfaos; agora?: () => number } = {}): Promise<number> {
  const disco = opcoes.disco ?? DISCO_REAL;
  const agora = opcoes.agora ?? Date.now;
  let apagados = 0;
  for (const nome of nomes) {
    if (!PADRAO_DO_TEMPORARIO.test(nome)) continue;
    const caminho = join(pastaReal, nome);
    try {
      const { arquivoComum, modificadoEm } = await disco.estado(caminho);
      if (!arquivoComum || agora() - modificadoEm < IDADE_DO_ORFAO_MS) continue;
      await disco.apagar(caminho);
      apagados += 1;
    } catch {
      // Sumiu, está em uso ou sem permissão: não é desta vez.
    }
  }
  return apagados;
}
