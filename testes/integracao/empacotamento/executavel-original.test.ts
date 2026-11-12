import { appendFileSync, cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { hashDoArquivo } from '../../../scripts/apoio/hash.mjs';
import { empacotar } from '../../../scripts/empacotar.mjs';

// D-098: o executável de cada artefato é o electron.exe original, só renomeado, com os bytes intactos. As preferências
// das janelas (isolamento, sandbox, sem Node) são conferidas pelo CA-G.6 (testes/e2e/gerais/CA-G.6.spec.ts).
describe('executável do artefato (variante C)', () => {
  const area = mkdtempSync(join(tmpdir(), 'mimic-executavel-'));
  const original = resolve('node_modules', 'electron', 'dist', 'electron.exe');
  afterAll(() => {
    rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  });

  it('Mimic.exe é idêntico ao electron.exe original e não muda entre dois empacotamentos de conteúdo diferente', async () => {
    const primeiro = await empacotar({ saida: join(area, 'um'), raizBuilds: resolve('saida') });
    // Segundo empacotamento: outro "commit" (build com uma linha a mais).
    const alterados = join(area, 'builds-alterados');
    for (const nome of ['build-teste', 'build-diario']) {
      cpSync(resolve('saida', nome), join(alterados, nome), { recursive: true });
      appendFileSync(join(alterados, nome, 'principal', 'index.cjs'), '\n// outro commit\n');
    }
    const segundo = await empacotar({ saida: join(area, 'dois'), raizBuilds: alterados });

    const esperado = hashDoArquivo(original);
    for (const artefato of ['teste', 'diario'] as const) {
      expect(primeiro[artefato]?.hashExecutavel).toBe(esperado);
      expect(hashDoArquivo(join(primeiro[artefato]?.pasta as string, 'Mimic.exe'))).toBe(esperado);
      expect(segundo[artefato]?.hashExecutavel).toBe(esperado);
    }
    // Controle: o conteúdo do aplicativo mudou de verdade entre os dois empacotamentos.
    expect(primeiro.diario?.hashBuild).not.toBe(segundo.diario?.hashBuild);
  }, 240_000);
});
