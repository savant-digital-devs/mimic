// Cenário do teste do Explorer: roda DENTRO do processo principal do Electron (aberto por comElectron) e expõe o
// `Sistema` de verdade e o `shell.openPath` de verdade. Tudo o que entra e sai é JSON.
import { shell } from 'electron';
import { criarSistema } from '../../src/principal/sistema/sistema';

export async function mostrarNoExplorer(caminho: string): Promise<{ ok: boolean; codigo: string | null }> {
  const resultado = await criarSistema(() => null).mostrarNoExplorer(caminho);
  return { ok: resultado.ok, codigo: resultado.ok ? null : resultado.erro.codigo };
}

/** `shell.openPath` direto, como o Windows o receberia se o caminho virasse arquivo entre a conferência e a abertura. */
export async function abrirDireto(caminho: string): Promise<string> {
  return shell.openPath(caminho);
}
