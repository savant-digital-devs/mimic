// D-281 (substituída em parte pela D-299): a conta do GitHub de cada projeto, em `github-dos-projetos.json` na pasta de dados.
// O formato 5 não o lê mais (R-17.12) e o arquivo fica no disco para a volta de versão; só a migração o lê, uma vez, para
// pré-escolher o perfil de "Geral" (R-17.19). Só leitura: nunca grava, e arquivo ilegível vale como vazio.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const ARQUIVO_DO_GITHUB_DOS_PROJETOS = 'github-dos-projetos.json';
const LOGIN = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/u;
/** O arquivo da D-281 tinha só id e login: acima disto, não é ele. */
const TAMANHO_MAXIMO = 256 * 1024;

/** Os logins da D-281 dos projetos pedidos (os que a migração pôs em "Geral"); id sem conta não entra. */
export function lerContasDaD281(pastaDados: string, projetoIds: readonly string[]): string[] {
  try {
    const texto = readFileSync(join(pastaDados, ARQUIVO_DO_GITHUB_DOS_PROJETOS), 'utf8');
    if (texto.length > TAMANHO_MAXIMO) return [];
    const dados = JSON.parse(texto) as { projetos?: unknown };
    if (typeof dados.projetos !== 'object' || dados.projetos === null) return [];
    const contas = dados.projetos as Record<string, unknown>;
    return projetoIds.flatMap((id) => {
      const login = Object.hasOwn(contas, id) ? contas[id] : undefined;
      return typeof login === 'string' && LOGIN.test(login) ? [login] : [];
    });
  } catch {
    return [];
  }
}
