// Prefixos e nomes que não passam do Mimic para o shell: configuração do Electron, do Node, do Chromium,
// do Vite, do npm e do próprio Mimic. O Windows não diferencia maiúsculas nos nomes, então a comparação também não.
// NODE_OPTIONS e NODE_ENV saem pelo nome exato; os demais, pelo prefixo.
const PREFIXOS = ['ELECTRON_', 'CHROME_', 'VITE_', 'NPM_', 'MIMIC_'];
const EXATOS = ['NODE_OPTIONS', 'NODE_ENV'];

/**
 * R-17.12: a conta e as credenciais do `gh` que o Mimic herdou nunca chegam ao terminal, venham do ambiente ou do adicional; a
 * conta do terminal é só a do perfil do workspace do projeto.
 */
export const NOMES_DO_GH: readonly string[] = ['GH_CONFIG_DIR', 'GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GH_HOST'];

/** A conta do `gh` do terminal: `GH_CONFIG_DIR` = `pasta`; nula (perfil sem `ghdir` ou "Nenhum"), a variável não é definida. */
export interface ContaDoTerminal {
  pasta: string | null;
}

const sai = (nome: string): boolean => {
  const maiusculo = nome.toUpperCase();
  return EXATOS.includes(maiusculo) || NOMES_DO_GH.includes(maiusculo) || PREFIXOS.some((prefixo) => maiusculo.startsWith(prefixo));
};

/** Ambiente do shell: o ambiente base sem as variáveis do aplicativo nem as do `gh`, mais as adicionais e a pasta da conta. */
export function montarAmbiente(base: NodeJS.ProcessEnv, adicional: Record<string, string>, conta: ContaDoTerminal): Record<string, string> {
  const resultado: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(base)) {
    if (valor === undefined || sai(nome)) continue;
    resultado[nome] = valor;
  }
  for (const [nome, valor] of Object.entries(adicional)) if (!NOMES_DO_GH.includes(nome.toUpperCase())) resultado[nome] = valor;
  return { ...resultado, ...(conta.pasta === null ? {} : { GH_CONFIG_DIR: conta.pasta }) };
}
