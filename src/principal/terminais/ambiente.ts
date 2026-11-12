// Prefixos e nomes que não passam do Mimic para o shell: configuração do Electron, do Node, do Chromium,
// do Vite, do npm e do próprio Mimic. O Windows não diferencia maiúsculas nos nomes, então a comparação também não.
const PROIBIDOS = ['ELECTRON_', 'NODE_OPTIONS', 'NODE_ENV', 'CHROME_', 'VITE_', 'NPM_', 'MIMIC_'];

/** Ambiente do shell: o ambiente base sem as variáveis do aplicativo, mais as adicionais. */
export function montarAmbiente(base: NodeJS.ProcessEnv, adicional: Record<string, string> = {}): Record<string, string> {
  const resultado: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(base)) {
    if (valor === undefined) continue;
    const maiusculo = nome.toUpperCase();
    if (PROIBIDOS.some((proibido) => maiusculo.startsWith(proibido))) continue;
    resultado[nome] = valor;
  }
  return { ...resultado, ...adicional };
}
