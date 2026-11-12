import { join } from 'node:path';

/** Arquivo de configuração que só existe na cópia sob teste, ao lado do executável. Nunca vai para a instalação. */
export const NOME_CONFIGURACAO_DE_TESTE = 'mimic.teste.json';

export interface ConfiguracaoDeTeste {
  pastaDados: string;
}

export interface EntradaPastaDeDados {
  /** Constante de build __MIMIC_TESTE__: verdadeira só no artefato de teste. */
  teste: boolean;
  /** Constante de build __MIMIC_DEV__: verdadeira só em `npm run dev`. */
  desenvolvimento: boolean;
  env: { MIMIC_PASTA_DADOS?: string | undefined };
  /** Conteúdo do arquivo ao lado do executável; undefined quando ele não existe (ou não vale neste modo). */
  configuracaoDeTeste: ConfiguracaoDeTeste | undefined;
  appData: string;
}

/**
 * Decide a pasta de dados. A variável MIMIC_PASTA_DADOS só vale no artefato de teste e em desenvolvimento:
 * o artefato de uso diário a ignora e só aceita a pasta do arquivo de configuração ao lado do executável.
 * Devolve undefined quando nada redireciona (o Electron usa o padrão).
 */
export function escolherPastaDeDados(entrada: EntradaPastaDeDados): string | undefined {
  const doAmbiente = entrada.env.MIMIC_PASTA_DADOS || undefined;
  if (entrada.desenvolvimento) return doAmbiente ?? join(entrada.appData, 'Mimic-dev');
  if (entrada.teste) return doAmbiente ?? entrada.configuracaoDeTeste?.pastaDados;
  return entrada.configuracaoDeTeste?.pastaDados;
}

/** A pasta de dados definitiva: a escolhida ou, sem nenhuma, a do uso diário (`%APPDATA%\Mimic`). */
export function resolverPastaDeDados(entrada: EntradaPastaDeDados): string {
  return escolherPastaDeDados(entrada) ?? join(entrada.appData, 'Mimic');
}
