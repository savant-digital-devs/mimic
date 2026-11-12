import { appVersao } from '../../compartilhado/canais';
import { ok } from '../../compartilhado/erros';
import type { Registro } from './registrar';

/** Canais do próprio aplicativo. */
export function instalarIpcDoApp(registro: Registro, versao: () => string): void {
  registro.registrarCanal(appVersao, () => ok({ versao: versao() }));
}
