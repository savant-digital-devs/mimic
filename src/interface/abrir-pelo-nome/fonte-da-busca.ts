// De onde "abrir arquivo pelo nome" fala com o principal: a busca única da página, ligada à função fixa de
// `window.mimic.arquivos` (nunca um canal pelo nome), ao aviso de que a lista de arquivos mudou e às abas recentes do armazém
// do editor. Também guarda de onde o foco veio, para devolvê-lo quando o campo fecha sem abrir nada (R-06.9).
import { estadoDoEditor } from '../editor/fonte-do-editor';
import { criarBuscaDeArquivos, type BuscaDeArquivos } from './busca';

let unica: BuscaDeArquivos | null = null;

export function buscaDeArquivos(): BuscaDeArquivos {
  if (unica === null) {
    const busca = criarBuscaDeArquivos({ buscar: (e) => window.mimic.arquivos.buscar(e) }, (projetoId) => estadoDoEditor().recentes(projetoId));
    window.mimic.aoEvento.arquivos.indiceMudou((mudanca) => busca.indiceMudou(mudanca));
    unica = busca;
  }
  return unica;
}

let origem: HTMLElement | null = null;

/** Ctrl+P (R-12.1): abre o campo para o projeto e lembra o elemento que tinha o foco. */
export function abrirPeloNome(projeto: { id: string; pastaId: string }): void {
  const busca = buscaDeArquivos();
  if (busca.obter().aberta) return;
  origem = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  busca.abrir(projeto);
}

/** O elemento que tinha o foco quando o campo abriu, se ainda está na tela. */
export function origemDoFoco(): HTMLElement | null {
  return origem?.isConnected ? origem : null;
}
