// De onde o editor fala com o principal: a `PortaDoEditor` ligada às funções fixas de `window.mimic.editor` (nunca um canal
// pelo nome) e o armazém único da página, com a fábrica de estado do CodeMirror.
import type { ApiMimic } from '../../compartilhado/canais';
import { criarEstadoDoEditor, type EstadoDoEditor, type PortaDoEditor } from './estado-do-editor';
import { criarEstadoDeTexto } from './extensoes';

export function portaDoPrincipal(api: ApiMimic): PortaDoEditor {
  return {
    abrir: (e) => api.editor.abrir(e),
    salvar: (e) => api.editor.salvar(e),
    fechar: (e) => api.editor.fechar(e),
  } satisfies PortaDoEditor;
}

let unico: EstadoDoEditor | null = null;

/** O armazém do editor da página: um só, criado na primeira chamada. */
export function estadoDoEditor(): EstadoDoEditor {
  unico ??= criarEstadoDoEditor(portaDoPrincipal(window.mimic), criarEstadoDeTexto);
  return unico;
}
