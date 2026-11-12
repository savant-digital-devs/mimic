// Migrações dos arquivos do Mimic. A chave N é a migração da versão N para a N+1; todos os arquivos estão na versão 1,
// então ainda não há nenhuma. Quando um formato mudar: suba a versão, escreva a migração e o teste a partir da anterior.
export type Migracoes = Record<number, (antigo: unknown) => unknown>;

export const VERSAO_PROJETOS = 1;
export const VERSAO_CONFIGURACOES = 1;
export const VERSAO_JANELA = 1;

export const MIGRACOES_PROJETOS: Migracoes = {};
export const MIGRACOES_CONFIGURACOES: Migracoes = {};
export const MIGRACOES_JANELA: Migracoes = {};
