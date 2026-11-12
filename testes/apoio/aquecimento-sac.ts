import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirCopia } from '../../scripts/apoio/abrir-copia.mjs';
import { artefatoEmpacotado } from './artefato-empacotado';

/**
 * Aquecimento compartilhado do grupo artefato-diario (globalSetup do vitest).
 *
 * A primeira abertura de um executável em pasta nova passa pela avaliação do Smart App Control (20 a 50 s nesta
 * máquina). Abrir os dois artefatos uma vez, antes de qualquer arquivo de teste, absorve essa avaliação: o resultado
 * deixa de depender da ordem dos arquivos e os limites curtos (5 s da recusa, 60 s da abertura) valem só para o que
 * se quer medir.
 */
export default async function aquecer(): Promise<void> {
  for (const artefato of ['diario', 'teste'] as const) {
    const alvo = artefatoEmpacotado(artefato);
    const pastaDados = mkdtempSync(join(tmpdir(), 'mimic-aquecimento-'));
    try {
      const copia = await abrirCopia({ executavel: alvo.executavel, argumentos: alvo.argumentos, pastaDados, limiteMs: 240_000 });
      await copia.fechar();
      if (!copia.abriu) {
        throw new Error(`O aquecimento não conseguiu abrir o artefato "${artefato}" (saiu: ${JSON.stringify(copia.saiu)}, erro: ${copia.erroDeInicio ?? 'nenhum'}).`);
      }
    } finally {
      rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  }
}
