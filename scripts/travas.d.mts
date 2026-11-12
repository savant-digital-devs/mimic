export type NomeDeTrava =
  | 'RunAsNode'
  | 'EnableCookieEncryption'
  | 'EnableNodeOptionsEnvironmentVariable'
  | 'EnableNodeCliInspectArguments'
  | 'EnableEmbeddedAsarIntegrityValidation'
  | 'OnlyLoadAppFromAsar'
  | 'LoadBrowserProcessSpecificV8Snapshot'
  | 'GrantFileProtocolExtraPrivileges'
  | 'WasmTrapHandlers';
export type Travas = Readonly<Record<NomeDeTrava, boolean>>;
export const TRAVAS_DIARIO: Travas;
export const TRAVAS_TESTE: Travas;
export function aplicarTravas(executavel: string, travas: Travas): Promise<void>;
export function lerTravas(executavel: string): Promise<Record<NomeDeTrava, boolean>>;
