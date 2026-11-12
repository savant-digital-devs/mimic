/**
 * Endereço do servidor do electron-vite, só em `npm run dev` (`__MIMIC_DEV__`). Os builds de teste e de
 * uso diário ignoram `ELECTRON_RENDERER_URL` mesmo rodados pelo electron.exe e carregam apenas app://.
 */
export function enderecoDesenvolvimento(): string | undefined {
  if (!__MIMIC_DEV__) return undefined;
  return process.env.ELECTRON_RENDERER_URL || undefined;
}
