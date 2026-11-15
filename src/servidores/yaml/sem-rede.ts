// O lugar do `request-light` dentro de `linguagem/yaml.cjs` (D-239): o build troca o pacote por este arquivo, então o
// servidor de YAML não tem cliente HTTP. Toda busca falha como falha de conexão, com o motivo no texto.
const MOTIVO = 'o Mimic não acessa a rede';

export function configure(): void {
  // Proxy e certificado não se aplicam: não há rede.
}

export function xhr(): Promise<never> {
  return Promise.reject({ status: 0, responseText: MOTIVO, headers: {} });
}

export function getErrorStatusDescription(): string {
  return MOTIVO;
}

export default { configure, xhr, getErrorStatusDescription };
