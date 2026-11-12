import { lstatSync, readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { NOME_CONFIGURACAO_DE_TESTE, type ConfiguracaoDeTeste } from '../dados/escolher-pasta-de-dados';

/**
 * Lê `mimic.teste.json` da pasta do executável (e só dela). Ausente: undefined. Presente e inválido: erro,
 * porque ignorá-lo faria o teste gravar na pasta de dados de verdade.
 */
export function lerConfiguracaoDeTeste(pastaDoExecutavel: string): ConfiguracaoDeTeste | undefined {
  const caminho = join(pastaDoExecutavel, NOME_CONFIGURACAO_DE_TESTE);
  let informacao;
  try {
    informacao = lstatSync(caminho);
  } catch {
    return undefined;
  }
  if (!informacao.isFile()) throw new Error(`${NOME_CONFIGURACAO_DE_TESTE} precisa ser um arquivo comum.`);
  const conteudo: unknown = JSON.parse(readFileSync(caminho, 'utf8'));
  const pastaDados = (conteudo as { pastaDados?: unknown } | null)?.pastaDados;
  if (typeof pastaDados !== 'string' || !isAbsolute(pastaDados)) {
    throw new Error(`${NOME_CONFIGURACAO_DE_TESTE}: "pastaDados" precisa ser um caminho absoluto.`);
  }
  return { pastaDados };
}
