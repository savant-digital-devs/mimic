import { createRequire } from 'node:module';
import { registrar } from '../arquivos/registro-minimo';

const carregar = createRequire(__filename);

/**
 * Teste de fumaça dos módulos nativos (CA-G.11): carrega node-pty e @parcel/watcher de verdade, o que
 * exige o Windows aceitar os .node, e registra `nativos.carregados` com as versões.
 */
export function testeDeFumacaDosNativos(pastaDados: string): void {
  try {
    const pty = carregar('node-pty') as { spawn?: unknown };
    const watcher = carregar('@parcel/watcher') as { subscribe?: unknown };
    if (typeof pty.spawn !== 'function' || typeof watcher.subscribe !== 'function') {
      throw new Error('a interface dos módulos nativos não é a esperada');
    }
    registrar(pastaDados, 'info', 'nativos.carregados', {
      nodePty: (carregar('node-pty/package.json') as { version: string }).version,
      parcelWatcher: (carregar('@parcel/watcher/package.json') as { version: string }).version,
    });
  } catch (erro) {
    // Se nem o log puder ser gravado, a janela ainda precisa abrir: a falha do registro não sobe.
    try {
      registrar(pastaDados, 'erro', 'nativos.falha', { mensagem: erro instanceof Error ? erro.message : String(erro) });
    } catch (erroDoRegistro) {
      console.error('Não foi possível registrar nativos.falha:', erroDoRegistro instanceof Error ? erroDoRegistro.message : erroDoRegistro);
    }
  }
}
