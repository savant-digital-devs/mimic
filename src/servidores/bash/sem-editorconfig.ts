// O lugar do `editorconfig` dentro de `linguagem/bash.cjs` (D-265): o pacote só o usa para ler o `.editorconfig` antes de
// chamar o `shfmt`, que o Mimic não tem nem poderia executar (sem processo filho). O `editorconfig` carregaria um `.wasm` do
// disco logo ao iniciar; trocado por este arquivo, nada disso entra no servidor.
export function parse(): Promise<Record<string, never>> {
  return Promise.resolve({});
}

export default { parse };
