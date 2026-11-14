// A pasta `loja` é trocada por um arquivo `loja` (conteúdo de script) com um `loja.cmd` ao lado: nem o Sistema nem o
// `shell.openPath` com a barra final podem executar um dos dois.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { comElectron } from '../../apoio/electron-arnes';
import { aindaExistem, dormir, fotografar, matarConferidos, type ProcessoConferido } from '../../apoio/processos';
import { pastaTemporaria } from '../../apoio/temporaria';

const CENARIO = 'testes/apoio/cenario-sistema.ts';
const area = pastaTemporaria('mimic-explorer-cmd-');
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

function armadilha(comArquivoLoja = true): { pasta: string; marcador: string } {
  const pasta = join(area, 'caso');
  const marcador = join(area, 'marcador.txt');
  rmSync(pasta, { recursive: true, force: true });
  rmSync(marcador, { force: true });
  mkdirSync(pasta, { recursive: true });
  const script = `@echo off\r\necho rodou> "${marcador}"\r\n`;
  if (comArquivoLoja) writeFileSync(join(pasta, 'loja'), script);
  writeFileSync(join(pasta, 'loja.cmd'), script);
  return { pasta: join(pasta, 'loja'), marcador };
}

describe('Explorer com arquivo no lugar da pasta', () => {
  it('mostrarNoExplorer devolve erro e nada roda', async () => {
    const { pasta, marcador } = armadilha();
    const r = await comElectron(CENARIO, (ponte) => ponte.chamar('mostrarNoExplorer', pasta));
    expect(r).toEqual({ ok: false, codigo: 'NAO_ENCONTRADO' });
    await dormir(2000);
    expect(existsSync(marcador)).toBe(false);
  }, 180_000);

  it('controle positivo: shell.openPath no loja.cmd, sem barra, roda o script e grava o marcador', async () => {
    const { pasta, marcador } = armadilha();
    await comElectron(CENARIO, (ponte) => ponte.chamar('abrirDireto', `${pasta}.cmd`));
    const limite = Date.now() + 15_000;
    while (!existsSync(marcador) && Date.now() < limite) await dormir(200);
    expect(existsSync(marcador)).toBe(true);
  }, 180_000);

  it('shell.openPath com a barra final não roda nada', async () => {
    const { pasta, marcador } = armadilha();
    // `loja\` com `loja` arquivo sem extensão: o Windows pode abrir o diálogo "Abrir com" (OpenWith.exe, por COM) em vez de
    // rodar algo, e o `shell.openPath` às vezes só volta quando o diálogo fecha. O diálogo não é execução: a prova é o
    // marcador ausente com o diálogo aberto e depois de fechado. O teste fecha só os diálogos que nasceram durante ele.
    const inicio = Date.now() - 1_000;
    let dialogos: ProcessoConferido[] = [];
    await comElectron(CENARIO, async (ponte) => {
      const chamada = ponte.chamar('abrirDireto', `${pasta}\\`);
      await Promise.race([chamada, dormir(2000)]);
      await dormir(2000);
      expect(existsSync(marcador)).toBe(false);
      dialogos = abrirComDesde(inicio);
      matarConferidos(dialogos);
      expect(typeof (await chamada)).toBe('string');
    });
    await dormir(2000);
    expect(existsSync(marcador)).toBe(false);
    expect(aindaExistem(dialogos)).toEqual([]);
  }, 180_000);
});

/** Os diálogos "Abrir com" do Windows (OpenWith.exe) criados a partir de `desde` (ms desde 1970). */
function abrirComDesde(desde: number): ProcessoConferido[] {
  return fotografar()
    .filter((p) => p.nome.toLowerCase() === 'openwith.exe' && p.criado >= desde)
    .map(({ pid, criado }) => ({ pid, criado }));
}

// O caso literal da CA-07.4: a pasta loja sumiu e só o loja.cmd ficou ao lado.
describe('Explorer com só loja.cmd ao lado (a pasta loja não existe)', () => {
  it('mostrarNoExplorer devolve erro e nada roda', async () => {
    const { pasta, marcador } = armadilha(false);
    const r = await comElectron(CENARIO, (ponte) => ponte.chamar('mostrarNoExplorer', pasta));
    expect(r).toEqual({ ok: false, codigo: 'NAO_ENCONTRADO' });
    await dormir(2000);
    expect(existsSync(marcador)).toBe(false);
  }, 180_000);

  // O `shell.openPath` do Electron já recusa o nome sem extensão por conta própria; a primitiva do Windows (ShellExecuteEx, que
  // o Start-Process usa) executa o loja.cmd. O controle abaixo prova que o perigo existe e que é a barra final que o impede.
  it('controle positivo: ShellExecute no caminho loja SEM a barra final executa o loja.cmd; COM a barra, não', async () => {
    const { pasta, marcador } = armadilha(false);
    const abrir = (caminho: string): void => void spawnSync('pwsh', ['-NoProfile', '-Command', `Start-Process -FilePath '${caminho}'`], { stdio: 'ignore' });
    abrir(`${pasta}\\`);
    await dormir(2000);
    expect(existsSync(marcador)).toBe(false);
    abrir(pasta);
    const limite = Date.now() + 15_000;
    while (!existsSync(marcador) && Date.now() < limite) await dormir(200);
    expect(existsSync(marcador)).toBe(true);
  }, 60_000);

  it('shell.openPath com a barra final não roda nada', async () => {
    const { pasta, marcador } = armadilha(false);
    await comElectron(CENARIO, (ponte) => ponte.chamar('abrirDireto', `${pasta}\\`));
    await dormir(2000);
    expect(existsSync(marcador)).toBe(false);
  }, 180_000);
});
