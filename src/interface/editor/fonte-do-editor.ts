// De onde o editor fala com o principal: a `PortaDoEditor` ligada às funções fixas de `window.mimic.editor` (nunca um canal
// pelo nome) e o armazém único da página, com a fábrica de estado do CodeMirror. O aviso de arquivo que mudou no disco
// (`editor.mudouNoDisco`, R-03.8 e R-03.9) entra aqui, uma vez, e vai ao armazém.
import type { ApiMimic } from '../../compartilhado/canais';
import { criarEstadoDoEditor, type EstadoDoEditor, type FabricaDeEstado, type PortaDoEditor } from './estado-do-editor';
import { configuracoesDoMimic } from '../estado/configuracoes';
import { gerenteDeLinguagem } from '../linguagem/fonte-da-linguagem';
import { criarEstadoDeTexto, montarRecarga } from './extensoes';
import { criarSalvamentoAutomatico, type SalvamentoAutomatico } from './salvamento-automatico';

export function portaDoPrincipal(api: ApiMimic): PortaDoEditor {
  return {
    abrir: (e) => api.editor.abrir(e),
    recarregar: (e) => api.editor.recarregar(e),
    salvar: (e) => api.editor.salvar(e),
    fechar: (e) => api.editor.fechar(e),
  } satisfies PortaDoEditor;
}

let unico: EstadoDoEditor | null = null;

/** O armazém do editor da página: um só, criado na primeira chamada. */
export function estadoDoEditor(): EstadoDoEditor {
  if (unico === null) {
    // Cada aba de texto ganha, na fábrica, a ligação com a inteligência de linguagem do projeto (F-15), quando há servidor.
    const fabrica: FabricaDeEstado = (opcoes) => criarEstadoDeTexto({ ...opcoes, inteligencia: gerenteDeLinguagem().extensao(opcoes) });
    const armazem = criarEstadoDoEditor(portaDoPrincipal(window.mimic), fabrica, montarRecarga);
    window.mimic.aoEvento.editor.mudouNoDisco((mudanca) => armazem.mudouNoDisco(mudanca));
    gerenteDeLinguagem().ligar(armazem);
    unico = armazem;
  }
  return unico;
}

let automatico: SalvamentoAutomatico | null = null;

/**
 * O salvamento automático da página (F-08): um só, sobre o armazém do editor, ligado e desligado pelas configurações do
 * Mimic (vale na hora, R-08.5). Enquanto as configurações não foram lidas fica desligado.
 */
export function salvamentoDoEditor(): SalvamentoAutomatico {
  if (automatico === null) {
    const novo = criarSalvamentoAutomatico({ armazem: estadoDoEditor() });
    const configuracoes = configuracoesDoMimic();
    const aplicar = () => novo.definirLigado(configuracoes.obter().carregado && configuracoes.obter().salvamentoAutomatico);
    configuracoes.assinar(aplicar);
    aplicar();
    automatico = novo;
  }
  return automatico;
}
