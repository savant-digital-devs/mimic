import { mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Cria uma pasta temporária já no caminho canônico (nome longo). O %TEMP% pode vir no formato curto 8.3
 * (C:\Users\EDUARD~1\...), enquanto o Windows devolve o caminho longo em atalhos, ExecutablePath e logs de integridade:
 * comparar os dois como texto falharia, ou, pior, uma varredura por caminho não acharia nada e passaria em silêncio.
 */
export function pastaTemporaria(prefixo: string): string {
  return realpathSync.native(mkdtempSync(join(tmpdir(), prefixo)));
}
