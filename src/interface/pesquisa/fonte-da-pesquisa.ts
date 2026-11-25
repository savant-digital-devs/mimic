import { criarPesquisaGlobal, type PesquisaGlobal } from './pesquisa';

export const CAMPO_DA_PESQUISA_FOCO = 'pesquisa-campo';

let unica: PesquisaGlobal | null = null;

export function pesquisaGlobal(): PesquisaGlobal {
  if (unica === null) {
    const pesquisa = criarPesquisaGlobal(
      { pesquisar: (e) => window.mimic.arquivos.pesquisar(e) },
      { setTimeout: (funcao, ms) => window.setTimeout(funcao, ms), clearTimeout: (alca) => window.clearTimeout(alca as number) },
    );
    window.mimic.aoEvento.arquivos.indiceMudou((mudanca) => pesquisa.indiceMudou(mudanca));
    unica = pesquisa;
  }
  return unica;
}
