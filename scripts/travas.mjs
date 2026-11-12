// Travas (fuses) do executável do Mimic: a lista decidida na D-096 e as funções que aplicam e leem.
import { FuseV1Options, FuseVersion, flipFuses, getCurrentFuseWire } from '@electron/fuses';

/** Uso diário: não roda como Node, ignora NODE_OPTIONS e --inspect, só carrega do asar e confere a integridade dele. */
export const TRAVAS_DIARIO = Object.freeze({
  RunAsNode: false,
  EnableCookieEncryption: true,
  EnableNodeOptionsEnvironmentVariable: false,
  EnableNodeCliInspectArguments: false,
  EnableEmbeddedAsarIntegrityValidation: true,
  OnlyLoadAppFromAsar: true,
  LoadBrowserProcessSpecificV8Snapshot: false,
  GrantFileProtocolExtraPrivileges: false,
  WasmTrapHandlers: true,
});

/** Teste: igual ao de uso diário, menos a trava de depuração (o Playwright abre o aplicativo por --inspect). */
export const TRAVAS_TESTE = Object.freeze({ ...TRAVAS_DIARIO, EnableNodeCliInspectArguments: true });

const NOMES = Object.keys(TRAVAS_DIARIO);

/** Grava as travas no executável. */
export async function aplicarTravas(executavel, travas) {
  const configuracao = { version: FuseVersion.V1, strictlyRequireAllFuses: true };
  for (const nome of NOMES) configuracao[FuseV1Options[nome]] = travas[nome];
  await flipFuses(executavel, configuracao);
}

/** Lê as travas gravadas no executável: { nome: boolean }. */
export async function lerTravas(executavel) {
  const fio = await getCurrentFuseWire(executavel);
  return Object.fromEntries(NOMES.map((nome) => [nome, fio[FuseV1Options[nome]] === 49]));
}
