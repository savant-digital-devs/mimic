export const NOME_CONFIGURACAO_DE_TESTE: string;
export const VERSOES_ANTERIORES_MANTIDAS: number;
export function lerAtalho(atalho: string): { destino: string; argumentos: string; icone: string; pastaDeTrabalho: string };
export function instalar(opcoes?: { destino?: string; pastaAtalho?: string; saida?: string; origem?: string; commit?: string }): {
  pasta: string;
  versao: string;
  atalho: string;
  removidas: string[];
  /** Versões antigas que deviam sair e estavam abertas: ficam na lista e saem numa instalação seguinte. */
  emUso: string[];
  executavel: string;
};
export function lerOpcao(argv: readonly string[], nome: string): string | undefined;
