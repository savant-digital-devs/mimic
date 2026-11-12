import { app } from 'electron';

/**
 * Endereço do servidor do electron-vite, só em `npm run dev`. Os artefatos de teste e de uso diário e o
 * aplicativo empacotado ignoram a variável e carregam apenas app://.
 */
export function enderecoDesenvolvimento(): string | undefined {
  if (__MIMIC_TESTE__ || app.isPackaged) return undefined;
  return process.env.ELECTRON_RENDERER_URL || undefined;
}
