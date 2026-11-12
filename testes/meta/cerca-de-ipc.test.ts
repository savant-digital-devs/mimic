import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Linter } from 'eslint';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error o arquivo de configuração do ESLint é JavaScript sem declaração de tipos
import configuracao from '../../eslint.config.js';
import { ARQUIVOS_DO_CONTRATO, LIBERACOES, MARCAS_DE_IPC, usosDeIpcEm, usosDeIpcNoTexto, varrerUsosDeIpc } from '../../scripts/apoio/cerca-de-ipc.mjs';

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

const linter = new Linter({ configType: 'flat', cwd: resolve('.') });
/** As marcas que a REGRA DE LINT acusa num texto, como se estivesse no arquivo `arquivo` (as mensagens citam a marca). */
function marcasDoLint(texto: string, arquivo = 'src/principal/intruso.ts'): string[] {
  const mensagens = linter.verify(texto, configuracao, { filename: resolve(arquivo) }).filter((m) => m.ruleId === 'no-restricted-syntax' || m.fatal);
  expect(mensagens.filter((m) => m.fatal), 'o texto de amostra não compila').toEqual([]);
  return [...new Set(mensagens.map((m) => /"([^"]+)" fora dos módulos/.exec(m.message)?.[1] ?? '?'))].sort();
}

// As formas de abrir canal (a tabela do revisor): [nome, código, marcas que a cerca deve acusar]. Vazio = não deve acusar.
const FORMAS: [string, string, string[]][] = [
  ['import { ipcMain }', "import { ipcMain } from 'electron'; ipcMain.handle('x', () => 1);", ['ipcMain']],
  ['import { ipcMain as m }', "import { ipcMain as m } from 'electron'; m.handle('x', () => 1);", ['ipcMain']],
  ['import electron default', "import electron from 'electron'; electron.ipcMain.handle('x', () => 1);", ['ipcMain']],
  ['import * as e', "import * as e from 'electron'; e.ipcMain.handle('x', () => 1);", ['ipcMain']],
  ["require('electron').ipcMain", "const m = require('electron').ipcMain; m.handle('x', () => 1);", ['ipcMain']],
  ['const { ipcMain: x } = require', "const { ipcMain: x } = require('electron'); x.handle('x', () => 1);", ['ipcMain']],
  ['await import', "const { ipcMain } = await import('electron'); ipcMain.handle('x', () => 1);", ['ipcMain']],
  ["e['ipcMain'] (acesso por texto)", "import * as e from 'electron'; (e as any)['ipcMain'].handle('x', () => 1);", ['ipcMain']],
  ["nome montado em tempo de execução ('ipc' + 'Main')", "import * as e from 'electron'; const k = 'ipc' + 'Main'; (e as any)[k].handle('x', () => 1);", []],
  ['win.webContents.ipc.handle', "declare const win: any; win.webContents.ipc.handle('x', () => 1);", ['ipc']],
  ['const wc = win.webContents; wc.ipc.handle', "declare const win: any; const wc = win.webContents; wc.ipc.handle('x', () => 1);", ['ipc']],
  ['conteudo.ipc.handle (o nome que o projeto usa)', "declare const conteudo: any; conteudo.ipc.handle('x', () => 1);", ['ipc']],
  ['evento.sender.ipc.handle', "declare const evento: any; evento.sender.ipc.handle('x', () => 1);", ['ipc']],
  ['mainFrame.ipc.handle', "declare const win: any; win.webContents.mainFrame.ipc.handle('x', () => 1);", ['ipc']],
  ['frame.ipc.handle (WebFrameMain)', "declare const frame: any; frame.ipc.handle('x', () => 1);", ['ipc']],
  ["wc['ipc'].handle", "declare const wc: any; wc['ipc'].handle('x', () => 1);", ['ipc']],
  ['const { ipc } = wc', "declare const wc: any; const { ipc } = wc; ipc.handle('x', () => 1);", ['ipc']],
  ['webContents.send', "declare const win: any; win.webContents.send('x', 1);", ['webContents.send']],
  ["webContents['send']", "declare const win: any; win.webContents['send']('x', 1);", ['webContents.send']],
  ['evento.sender.send', "declare const evento: any; evento.sender.send('x', 1);", ['webContents.send']],
  ['webContents.mainFrame.postMessage', "declare const win: any; win.webContents.mainFrame.postMessage('x', 1, []);", ['webContents.postMessage']],
  ['wc.send por apelido (limite conhecido da cerca)', "declare const win: any; const wc = win.webContents; wc.send('x', 1);", []],
  ['new MessageChannelMain', "import { MessageChannelMain } from 'electron'; new MessageChannelMain();", ['MessageChannelMain']],
  ['contextBridge via import *', "import * as e from 'electron'; e.contextBridge.exposeInMainWorld('x', {});", ['contextBridge']],
  ['ipcRenderer via import *', "import * as e from 'electron'; e.ipcRenderer.invoke('x');", ['ipcRenderer']],
  ['a palavra dentro de um texto', "export const ajuda = 'nunca use ipcMain direto';", []],
  ['comentário no fim de linha', 'export const a = 1; // ipcMain aqui', []],
  ['comentário de bloco', 'export const a = 1; /* ipcRenderer.invoke */', []],
  ["' // ' dentro de texto, depois código real", "const u = 'a // b'; import('electron').then((e) => e.ipcMain.handle('x', () => 1));", ['ipcMain']],
  ["'/*' dentro de texto apagaria o código até o próximo comentário", "const g = 'pasta/*'; electron.ipcMain.handle('x', () => 1); /* fim */", ['ipcMain']],
  ['uso e comentário na mesma linha', "ipcMain.handle('x', () => 1); // registra", ['ipcMain']],
];

describe('cerca de IPC: só os módulos do contrato falam com o Electron por canal', () => {
  it('nenhum arquivo de src/ usa uma marca de IPC sem estar liberado para ela', () => {
    const dentroDeSrc = Object.fromEntries(Object.entries(LIBERACOES as Record<string, string[]>).map(([arquivo, marcas]) => [arquivo.replace(/^src\//, ''), marcas]));
    expect(varrerUsosDeIpc(resolve('src'), dentroDeSrc)).toEqual([]);
  });

  it('a liberação é mínima: cada arquivo liberado usa de fato cada marca liberada (a lista não apodrece)', () => {
    for (const [arquivo, marcas] of Object.entries(LIBERACOES as Record<string, string[]>)) {
      const usadas = usosDeIpcEm(resolve(arquivo));
      expect(usadas.sort(), `${arquivo}: as marcas usadas são diferentes das liberadas`).toEqual([...marcas].sort());
    }
    expect(ARQUIVOS_DO_CONTRATO).toEqual(Object.keys(LIBERACOES));
  });

  it('toda marca liberada existe na tabela de marcas', () => {
    for (const marcas of Object.values(LIBERACOES as Record<string, string[]>)) for (const marca of marcas) expect(MARCAS_DE_IPC).toHaveProperty(marca);
  });

  describe.each(FORMAS)('forma: %s', (_nome, codigo, esperadas) => {
    it('a varredura (árvore sintática) acusa exatamente as marcas esperadas', () => {
      expect(usosDeIpcNoTexto(codigo)).toEqual([...esperadas].sort());
    });

    it('a regra de lint acusa exatamente as marcas esperadas', () => {
      expect(marcasDoLint(codigo)).toEqual([...esperadas].sort());
    });
  });

  describe('controle positivo: a varredura de arquivos acusa o que deve', () => {
    it.each(FORMAS.filter(([, , esperadas]) => esperadas.length > 0))('arquivo plantado em pasta temporária: %s', (_nome, codigo, esperadas) => {
      const raiz = pastaComArquivo('intruso.ts', codigo);
      const achados = varrerUsosDeIpc(raiz, {});
      expect(achados).toEqual([{ arquivo: 'principal/intruso.ts', usos: [...esperadas].sort() }]);
    });

    it('a liberação é por arquivo E por marca', () => {
      const raiz = pastaComArquivo('misto.ts', "ipcMain.handle('x', () => 1); declare const w: any; w.webContents.ipc.handle('y', () => 1);");
      expect(varrerUsosDeIpc(raiz, { 'principal/misto.ts': ['ipcMain'] })).toEqual([{ arquivo: 'principal/misto.ts', usos: ['ipc'] }]);
      expect(varrerUsosDeIpc(raiz, { 'principal/misto.ts': ['ipcMain', 'ipc'] })).toEqual([]);
      expect(varrerUsosDeIpc(raiz, { 'principal/outro.ts': ['ipcMain', 'ipc'] })).toHaveLength(1);
    });

    it('arquivos de teste não entram na varredura', () => {
      const raiz = pastaComArquivo('algo.test.ts', "ipcMain.handle('x', () => 1);");
      expect(varrerUsosDeIpc(raiz, {})).toEqual([]);
    });
  });

  describe('a regra de lint respeita a liberação por arquivo e por marca', () => {
    it('o registrar pode chamar .ipc.handle, mas não usar ipcMain', () => {
      expect(marcasDoLint("dependencias.ipc.handle('x', () => 1);", 'src/principal/canais/registrar.ts')).toEqual([]);
      expect(marcasDoLint("dependencias.ipc.handle('x', () => 1);", 'src/principal/canais/outro.ts')).toEqual(['ipc']);
      expect(marcasDoLint("import { ipcMain } from 'electron'; ipcMain.handle('x', () => 1);", 'src/principal/canais/registrar.ts')).toEqual(['ipcMain']);
    });

    it('o supervisor só pode MessageChannelMain; o preload só ipcRenderer e contextBridge', () => {
      expect(marcasDoLint('const c = new MessageChannelMain();', 'src/principal/terminais/supervisor.ts')).toEqual([]);
      expect(marcasDoLint("ipcMain.handle('x', () => 1);", 'src/principal/terminais/supervisor.ts')).toEqual(['ipcMain']);
      expect(marcasDoLint("ipcRenderer.invoke('x'); contextBridge.exposeInMainWorld('a', {});", 'src/preload/index.ts')).toEqual([]);
      expect(marcasDoLint('const c = new MessageChannelMain();', 'src/preload/index.ts')).toEqual(['MessageChannelMain']);
      expect(marcasDoLint("ipcRenderer.invoke('x');", 'src/preload/ponte-teste.ts')).toEqual(['ipcRenderer']);
    });

    it('arquivo de teste fica fora da regra', () => {
      expect(marcasDoLint("ipcMain.handle('x', () => 1);", 'src/principal/canais/algo.test.ts')).toEqual([]);
    });
  });
});
