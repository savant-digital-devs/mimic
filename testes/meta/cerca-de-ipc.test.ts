import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ARQUIVOS_DO_CONTRATO, usosDeIpcEm, varrerUsosDeIpc } from '../../scripts/apoio/cerca-de-ipc.mjs';

const pastas: string[] = [];
afterEach(() => {
  while (pastas.length > 0) rmSync(pastas.pop() as string, { recursive: true, force: true });
});
function pastaComArquivo(nome: string, texto: string): string {
  const raiz = mkdtempSync(join(tmpdir(), 'mimic-cerca-'));
  pastas.push(raiz);
  mkdirSync(join(raiz, 'principal'), { recursive: true });
  writeFileSync(join(raiz, 'principal', nome), texto);
  return raiz;
}

describe('cerca de IPC: só os módulos do contrato falam com o Electron por canal', () => {
  it('nenhum arquivo de src/ fora da lista usa ipcMain, ipcRenderer, contextBridge, MessageChannelMain ou webContents.ipc/send/postMessage', () => {
    const dentroDeSrc = ARQUIVOS_DO_CONTRATO.map((arquivo) => arquivo.replace(/^src\//, ''));
    expect(varrerUsosDeIpc(resolve('src'), dentroDeSrc)).toEqual([]);
  });

  it('a lista de permitidos só tem arquivos que existem e que de fato usam IPC (lista não apodrece)', () => {
    for (const arquivo of ARQUIVOS_DO_CONTRATO) {
      expect(usosDeIpcEm(resolve(arquivo)), `${arquivo} não usa mais IPC: tire-o da lista`).not.toEqual([]);
    }
  });

  describe('controle positivo: a varredura acusa o que deve', () => {
    it.each([
      ["import { ipcMain } from 'electron'; ipcMain.handle('x', () => 1);", 'ipcMain'],
      ["import { ipcRenderer } from 'electron';", 'ipcRenderer'],
      ["contextBridge.exposeInMainWorld('x', {});", 'contextBridge'],
      ['const c = new MessageChannelMain();', 'MessageChannelMain'],
      ["janela.webContents.ipc.handle('x', () => 1);", 'webContents.ipc'],
      ["janela.webContents.send('x', 1);", 'webContents.send'],
      ["janela.webContents.postMessage('x', 1, []);", 'webContents.postMessage'],
    ])('arquivo plantado em pasta temporária com %s é acusado', (texto, marca) => {
      const raiz = pastaComArquivo('intruso.ts', texto);
      const achados = varrerUsosDeIpc(raiz, []);
      expect(achados).toHaveLength(1);
      expect(achados[0]).toMatchObject({ arquivo: join('principal', 'intruso.ts').replaceAll('\\', '/') });
      expect(achados[0]?.usos).toContain(marca);
    });

    it('o mesmo arquivo, se estiver na lista de permitidos, não é acusado', () => {
      const raiz = pastaComArquivo('liberado.ts', "ipcMain.handle('x', () => 1);");
      expect(varrerUsosDeIpc(raiz, ['principal/liberado.ts'])).toEqual([]);
    });

    it('menção só em comentário não conta', () => {
      const raiz = pastaComArquivo('comentario.ts', "// o ipcMain não é usado aqui\n/* ipcRenderer.invoke */\nexport const a = 1;\n");
      expect(varrerUsosDeIpc(raiz, [])).toEqual([]);
    });

    it('arquivos de teste não entram na varredura', () => {
      const raiz = pastaComArquivo('algo.test.ts', "ipcMain.handle('x', () => 1);");
      expect(varrerUsosDeIpc(raiz, [])).toEqual([]);
    });
  });
});
