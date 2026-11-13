import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pastaTemporaria } from './temporaria';

// Pasta "lenta" das montagens (D-128): no artefato de teste, `MIMIC_TESTE_PASTAS_LENTAS` faz a sonda demorar para
// responder sobre ela e o principal esperar o mesmo tanto, para o estado "verificando" durar. `abrirMimic` passa a variável
// em toda abertura (só esta pasta é afetada), então a montagem `projeto-verificando` funciona em qualquer Mimic de teste.

/**
 * Quanto dura o "verificando" da pasta lenta. Curto o bastante para não segurar muito uma abertura seguinte no mesmo Mimic
 * (abrir espera as verificações em andamento, D-118).
 */
export const DEMORA_DA_PASTA_LENTA_MS = 20_000;

let pasta: string | undefined;

/** A pasta lenta deste processo de teste (criada na primeira chamada, com o caminho longo; apagada quando o processo termina). */
export function pastaLenta(): string {
  if (pasta === undefined) {
    const base = pastaTemporaria('mimic-teste-pasta-lenta-');
    process.once('exit', () => rmSync(base, { recursive: true, force: true }));
    pasta = join(base, 'lenta');
    mkdirSync(pasta);
  }
  return pasta;
}

/** O ambiente que liga a pasta lenta (comparação exata do caminho, como a lista de pastas mudas). */
export function ambienteDaPastaLenta(): Record<string, string> {
  return { MIMIC_TESTE_PASTAS_LENTAS: JSON.stringify({ [pastaLenta()]: DEMORA_DA_PASTA_LENTA_MS }) };
}
