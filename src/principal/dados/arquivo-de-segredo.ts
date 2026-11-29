// Os arquivos de segredo do Mimic (R-16.6, D-086): `<dados>\segredos\<nome>` (`clickup.bin`, o token do ClickUp;
// `notificacoes.bin`, o segredo das chaves dos avisos, F-18), na pasta de dados deste ambiente, fora dos
// arquivos de dados do produto. Guarda só os bytes já cifrados que recebe (quem cifra é o cofre, pela proteção de dados do
// Windows): aqui nada sabe o que há dentro. Sem cópia de segurança (`.bak`) e sem versão antiga: gravar troca o arquivo
// inteiro (temporário + renomear) e remover apaga o arquivo e o temporário que tiver sobrado. Nada do conteúdo vai ao log.
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** Teto do arquivo: um token cifrado e o nome da conta ocupam poucas centenas de bytes. */
const TAMANHO_MAXIMO = 16 * 1_024;

export interface ArquivoDeSegredo {
  /** Os bytes guardados, ou `null` se não há arquivo, se ele é grande demais ou se não pôde ser lido. */
  ler(): Promise<Buffer | null>;
  /** Troca o arquivo pelos bytes. Rejeita se o disco falhar. */
  gravar(bytes: Buffer): Promise<void>;
  /** Apaga o arquivo. Sem arquivo, não faz nada. Rejeita se o disco falhar. */
  remover(): Promise<void>;
}

/** Nome de arquivo de segredo: fixo no código, nunca vindo de fora; outro nome é erro de programação. */
const NOME_DE_SEGREDO = /^[a-z0-9-]{1,40}\.bin$/;

export function arquivoDeSegredo(pastaDados: string, nome: string): ArquivoDeSegredo {
  if (!NOME_DE_SEGREDO.test(nome)) throw new Error('nome de arquivo de segredo inválido');
  const pasta = join(pastaDados, 'segredos');
  const arquivo = join(pasta, nome);
  const temporario = `${arquivo}.tmp`;
  return {
    async ler() {
      try {
        const bytes = await readFile(arquivo);
        return bytes.length > 0 && bytes.length <= TAMANHO_MAXIMO ? bytes : null;
      } catch {
        return null;
      }
    },
    async gravar(bytes) {
      await mkdir(pasta, { recursive: true });
      await writeFile(temporario, bytes, { flag: 'w' });
      await rename(temporario, arquivo);
    },
    async remover() {
      await rm(temporario, { force: true });
      await rm(arquivo, { force: true });
    },
  };
}

export function arquivoDeSegredoDoClickUp(pastaDados: string): ArquivoDeSegredo {
  return arquivoDeSegredo(pastaDados, 'clickup.bin');
}
