// D-278: instala uma versão baixada do Mimic no mesmo lugar do `npm run instalar` (D-054): `<raiz>\versoes\<versão>`, com o
// atalho "Mimic" do Menu Iniciar apontando para ela. O zip só é aberto depois de o SHA-256 bater com o que o GitHub publicou.
// A versão em uso nunca é apagada; das antigas ficam as duas mais recentes.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const VERSOES_ANTIGAS_MANTIDAS = 2;
const LIMITE_DA_EXTRACAO_MS = 5 * 60_000;

export interface LugaresDaInstalacao {
  /** `%LOCALAPPDATA%\Programs\Mimic`. */
  raiz: string;
  /** A pasta do atalho: o Menu Iniciar do usuário. */
  pastaDoAtalho: string;
  /** `C:\Windows`, para achar o tar.exe e o powershell.exe do próprio Windows (nunca um do PATH). */
  pastaDoWindows: string;
}

export async function sha256DoArquivo(arquivo: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const pedaco of createReadStream(arquivo)) hash.update(pedaco as Buffer);
  return hash.digest('hex');
}

function rodar(programa: string, args: string[], limiteMs: number): Promise<void> {
  return new Promise((resolver, rejeitar) => {
    execFile(programa, args, { shell: false, windowsHide: true, timeout: limiteMs, maxBuffer: 1_048_576 }, (erro) => (erro ? rejeitar(erro) : resolver()));
  });
}

/**
 * Abre o zip (a pasta `diario\` dentro dele) em `<raiz>\versoes\<nome>` e devolve o caminho do Mimic.exe novo. Extrai numa
 * pasta provisória e só a renomeia no fim: uma extração interrompida nunca vira versão.
 */
export async function extrairVersao(zip: string, nome: string, lugares: LugaresDaInstalacao): Promise<string> {
  const versoes = join(lugares.raiz, 'versoes');
  const destino = join(versoes, nome);
  const provisoria = `${destino}.baixando`;
  await rm(provisoria, { recursive: true, force: true });
  await mkdir(provisoria, { recursive: true });
  // O tar do Windows (bsdtar) abre zip e recusa caminho absoluto e "..".
  await rodar(join(lugares.pastaDoWindows, 'System32', 'tar.exe'), ['-x', '-f', zip, '-C', provisoria], LIMITE_DA_EXTRACAO_MS);
  const executavel = join(provisoria, 'diario', 'Mimic.exe');
  if (!(await stat(executavel).catch(() => null))?.isFile()) {
    await rm(provisoria, { recursive: true, force: true });
    throw new Error('o zip não tem diario\\Mimic.exe');
  }
  await rm(destino, { recursive: true, force: true });
  await rename(join(provisoria, 'diario'), destino);
  await rm(provisoria, { recursive: true, force: true });
  return join(destino, 'Mimic.exe');
}

/** Cria (ou troca) o atalho "Mimic" do Menu Iniciar para o executável, com o ícone do Mimic copiado para a raiz. */
export async function apontarAtalho(executavel: string, pastaDaVersao: string, iconeNoAplicativo: string, lugares: LugaresDaInstalacao): Promise<void> {
  const icone = join(lugares.raiz, 'mimic.ico');
  await writeFile(icone, await readFile(iconeNoAplicativo));
  await mkdir(lugares.pastaDoAtalho, { recursive: true });
  const texto = (valor: string) => `'${valor.replaceAll("'", "''")}'`;
  const comando =
    `$s=(New-Object -ComObject WScript.Shell).CreateShortcut(${texto(join(lugares.pastaDoAtalho, 'Mimic.lnk'))}); ` +
    `$s.TargetPath=${texto(executavel)}; $s.Arguments=''; $s.WorkingDirectory=${texto(pastaDaVersao)}; ` +
    `$s.IconLocation=${texto(icone)}; $s.Description='Mimic'; $s.Save()`;
  const powershell = join(lugares.pastaDoWindows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  await rodar(powershell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', comando], 30_000);
}

/** Apaga as versões além das mais recentes, nunca as de `emUso`. Pasta presa (aberta) fica para a próxima vez. */
export async function limparVersoesAntigas(raiz: string, emUso: readonly string[]): Promise<string[]> {
  const versoes = join(raiz, 'versoes');
  const nomes = await readdir(versoes).catch(() => [] as string[]);
  const comData = await Promise.all(
    nomes.filter((n) => !n.endsWith('.baixando') && !n.endsWith('.removendo')).map(async (nome) => ({ nome, quando: (await stat(join(versoes, nome)).catch(() => null))?.mtimeMs ?? 0 })),
  );
  const ordem = comData.sort((a, b) => b.quando - a.quando).map((v) => v.nome);
  const apagadas: string[] = [];
  for (const nome of ordem.slice(1 + VERSOES_ANTIGAS_MANTIDAS)) {
    if (emUso.includes(nome)) continue;
    try {
      await rename(join(versoes, nome), join(versoes, `${nome}.removendo`));
      await rm(join(versoes, `${nome}.removendo`), { recursive: true, force: true });
      apagadas.push(nome);
    } catch {
      // Aberta por outra janela do Mimic: sai na próxima atualização.
    }
  }
  return apagadas;
}

/** A pasta dos downloads da atualização, vazia: um zip que sobrou de uma tentativa anterior sai antes. */
export async function prepararPastaDeDownload(pasta: string): Promise<void> {
  await rm(pasta, { recursive: true, force: true });
  await mkdir(pasta, { recursive: true });
}

export async function executavelDaVersao(raiz: string, nome: string): Promise<string | null> {
  const executavel = join(raiz, 'versoes', nome, 'Mimic.exe');
  return (await stat(executavel).catch(() => null))?.isFile() ? executavel : null;
}

export const apagarArquivo = (arquivo: string): Promise<void> => rm(arquivo, { force: true });
