import { appAbrirPastaDeLogs, appVersao } from '../../compartilhado/canais';
import { ok, type Resultado } from '../../compartilhado/erros';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoApp {
  versao(): string;
  /** Abre a pasta de logs no Explorer ("Sobre", R-08.5). O caminho fica no principal. */
  abrirPastaDeLogs(): Promise<Resultado<unknown>>;
}

/** Canais do próprio aplicativo. */
export function instalarIpcDoApp(registro: Registro, deps: DependenciasDosCanaisDoApp): void {
  registro.registrarCanal(appVersao, () => ok({ versao: deps.versao() }));
  registro.registrarCanal(appAbrirPastaDeLogs, async () => {
    const aberta = await deps.abrirPastaDeLogs();
    return aberta.ok ? ok(null) : aberta;
  });
}
