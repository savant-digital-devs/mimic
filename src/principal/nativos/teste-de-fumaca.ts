import { createRequire } from 'node:module';
import { registrar, registrarErro } from '../log/log';

const carregar = createRequire(__filename);

/**
 * Teste de fumaça dos módulos nativos (CA-G.11): carrega node-pty e @parcel/watcher de verdade, o que
 * exige o Windows aceitar os .node, e registra `nativos.carregados` com as versões em `versao`.
 */
export function testeDeFumacaDosNativos(): void {
  try {
    const pty = carregar('node-pty') as { spawn?: unknown };
    const watcher = carregar('@parcel/watcher') as { subscribe?: unknown };
    if (typeof pty.spawn !== 'function' || typeof watcher.subscribe !== 'function') {
      throw new Error('a interface dos módulos nativos não é a esperada');
    }
    const nodePty = (carregar('node-pty/package.json') as { version: string }).version;
    const parcelWatcher = (carregar('@parcel/watcher/package.json') as { version: string }).version;
    registrar({ nivel: 'info', origem: 'nativos', codigo: 'nativos.carregados', dados: { versao: `node-pty ${nodePty}; @parcel/watcher ${parcelWatcher}` } });
  } catch (erro) {
    // Se nem o log puder ser gravado, a janela ainda precisa abrir: a falha do registro não sobe.
    try {
      registrarErro('nativos', 'nativos.falha', erro);
    } catch (erroDoRegistro) {
      console.error('Não foi possível registrar nativos.falha:', erroDoRegistro instanceof Error ? erroDoRegistro.message : erroDoRegistro);
    }
  }
}
