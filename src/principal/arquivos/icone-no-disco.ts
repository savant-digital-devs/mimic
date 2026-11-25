// D-282: o ícone do Mimic num arquivo de verdade no disco. O que está dentro do app.asar o Windows não lê, e a barra de
// tarefas (e o atalho fixado nela) só usa o ícone do Mimic se a janela apontar para um .ico no disco; sem isso aparece o do
// executável, que é o do Electron (o Mimic.exe não é alterado, D-098).
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/** Copia o ícone se ele falta ou mudou de tamanho; devolve o caminho no disco, ou `null` se não deu. Nunca rejeita. */
export async function garantirIconeNoDisco(origem: string, destino: string): Promise<string | null> {
  try {
    const conteudo = await readFile(origem);
    const atual = await stat(destino).catch(() => null);
    if (atual?.size !== conteudo.length) {
      await mkdir(dirname(destino), { recursive: true });
      await writeFile(destino, conteudo);
    }
    return destino;
  } catch {
    return null;
  }
}
