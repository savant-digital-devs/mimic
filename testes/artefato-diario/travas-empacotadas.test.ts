import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lerTravas } from '../../scripts/travas.mjs';
import { artefatoEmpacotado } from '../apoio/artefato-empacotado';

// Lista decidida (a mesma de testes/integracao/empacotamento/travas.test.ts, repetida de propósito).
const DIARIO = {
  RunAsNode: false,
  EnableCookieEncryption: true,
  EnableNodeOptionsEnvironmentVariable: false,
  EnableNodeCliInspectArguments: false,
  EnableEmbeddedAsarIntegrityValidation: true,
  OnlyLoadAppFromAsar: true,
  LoadBrowserProcessSpecificV8Snapshot: false,
  GrantFileProtocolExtraPrivileges: false,
  WasmTrapHandlers: true,
};
const TESTE = { ...DIARIO, EnableNodeCliInspectArguments: true };
// Electron 45.3.0 sem tocar em nenhum byte (variantes C e D): é o que se perde.
const PADRAO_DO_ELECTRON = {
  RunAsNode: true,
  EnableCookieEncryption: false,
  EnableNodeOptionsEnvironmentVariable: true,
  EnableNodeCliInspectArguments: true,
  EnableEmbeddedAsarIntegrityValidation: false,
  OnlyLoadAppFromAsar: false,
  LoadBrowserProcessSpecificV8Snapshot: false,
  GrantFileProtocolExtraPrivileges: true,
  WasmTrapHandlers: true,
};

describe('travas gravadas nos executáveis empacotados', () => {
  it.each(['teste', 'diario'] as const)('o executável empacotado (%s) traz exatamente as travas que a variante permite', async (artefato) => {
    const empacotado = artefatoEmpacotado(artefato);
    const gravadas = await lerTravas(empacotado.executavel);
    if (empacotado.variante === 'A' || empacotado.variante === 'B') {
      expect(gravadas).toEqual(artefato === 'diario' ? DIARIO : TESTE);
    } else {
      // C e D: bytes intactos, travas impossíveis (D-054, D-091): o teste documenta a perda em vez de escondê-la.
      expect(gravadas).toEqual(PADRAO_DO_ELECTRON);
    }
  });

  it('o manifesto do artefato registra a variante usada', () => {
    const manifesto = JSON.parse(readFileSync(join(resolve('saida'), 'diario.json'), 'utf8')) as { variante: string };
    expect(['A', 'B', 'C', 'D']).toContain(manifesto.variante);
  });
});
