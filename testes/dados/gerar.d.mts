export const comPrefixoLongo: (caminho: string) => string;
export const ARQUIVOS_DE_LINGUAGEM: string[];
export const ARQUIVOS_DE_ICONE: string[];
export const PASTAS_BASICO: string[];
export const NOME_DA_PASTA_HOSTIL: string;
export const NOMES_HOSTIS: string[];
export const NOMES_INVISIVEIS: string[];
export function segmentosDoCaminhoLongo(): string[];
export function gerarBasico(pasta: string, opcoes?: { somenteLeitura?: boolean }): void;
export function marcarSomenteLeitura(pasta: string, ligado: boolean): void;
/** Gera o projeto hostil em `<base>\<NOME_DA_PASTA_HOSTIL>` (e o alvo da junção para fora em `<base>\fora`); devolve a pasta do projeto. */
export function gerarHostil(base: string): string;
export function removerJuncoes(pasta: string): void;
export function consegueLinkDeArquivo(base: string): boolean;
export const ARQUIVO_NAO_GERADO: string;
export function registrarNaoGerado(base: string): void;
