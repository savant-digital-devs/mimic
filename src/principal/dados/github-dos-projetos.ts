// D-281: a conta do GitHub escolhida para cada projeto (`github-dos-projetos.json` na pasta de dados): só id do projeto e
// login, nenhum token. Arquivo ilegível vale como vazio; gravação atômica (temporário e renomear).
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { registrar } from '../log/log';

export const ARQUIVO_DO_GITHUB_DOS_PROJETOS = 'github-dos-projetos.json';
const LOGIN = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;

export interface ArquivoDoGithubDosProjetos {
  ler(): Record<string, string>;
  gravar(projetos: Record<string, string>): void;
}

export function criarArquivoDoGithubDosProjetos(pastaDados: string): ArquivoDoGithubDosProjetos {
  const arquivo = join(pastaDados, ARQUIVO_DO_GITHUB_DOS_PROJETOS);
  return {
    ler() {
      try {
        const dados = JSON.parse(readFileSync(arquivo, 'utf8')) as { projetos?: unknown };
        const lidos: Record<string, string> = {};
        if (typeof dados.projetos === 'object' && dados.projetos !== null) {
          for (const [id, login] of Object.entries(dados.projetos)) {
            if (id.length > 0 && id.length <= 128 && typeof login === 'string' && LOGIN.test(login)) lidos[id] = login;
          }
        }
        return lidos;
      } catch {
        return {};
      }
    },
    gravar(projetos) {
      try {
        const temporario = `${arquivo}.tmp`;
        writeFileSync(temporario, JSON.stringify({ projetos }), 'utf8');
        renameSync(temporario, arquivo);
      } catch (erro) {
        registrar({ nivel: 'erro', origem: 'github', codigo: 'github.gravar_projetos', dados: { estado: erro instanceof Error ? erro.name : 'desconhecido' } });
      }
    },
  };
}
