import { describe, expect, it } from 'vitest';
import { TRAVAS_DIARIO, TRAVAS_TESTE } from '../../../scripts/travas.mjs';

// Lista decidida das travas (cópia literal, independente de scripts/travas.mjs: se alguém mudar uma, o teste acusa).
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

describe('travas do executável', () => {
  it('a lista aplicada pelo empacotador é a decidida', () => {
    expect({ ...TRAVAS_DIARIO }).toEqual(DIARIO);
    expect({ ...TRAVAS_TESTE }).toEqual(TESTE);
  });

  it('o artefato de uso diário não tem a depuração liberada e o de teste tem', () => {
    expect(DIARIO.EnableNodeCliInspectArguments).toBe(false);
    expect(TESTE.EnableNodeCliInspectArguments).toBe(true);
    expect(DIARIO.RunAsNode).toBe(false);
  });

});
