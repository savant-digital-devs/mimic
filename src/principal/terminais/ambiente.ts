// Prefixos e nomes que não passam do Mimic para o shell: configuração do Electron, do Node, do Chromium,
// do Vite, do npm e do próprio Mimic. O Windows não diferencia maiúsculas nos nomes, então a comparação também não.
// NODE_OPTIONS e NODE_ENV saem pelo nome exato; os demais, pelo prefixo.
const PREFIXOS = ['ELECTRON_', 'CHROME_', 'VITE_', 'NPM_', 'MIMIC_'];
const EXATOS = ['NODE_OPTIONS', 'NODE_ENV'];

/** Ambiente do shell: o ambiente base sem as variáveis do aplicativo, mais as adicionais. */
export function montarAmbiente(base: NodeJS.ProcessEnv, adicional: Record<string, string> = {}): Record<string, string> {
  const resultado: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(base)) {
    if (valor === undefined) continue;
    const maiusculo = nome.toUpperCase();
    if (EXATOS.includes(maiusculo) || PREFIXOS.some((prefixo) => maiusculo.startsWith(prefixo))) continue;
    resultado[nome] = valor;
  }
  return { ...resultado, ...adicional };
}
