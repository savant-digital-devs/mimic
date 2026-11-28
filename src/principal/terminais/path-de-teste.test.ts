import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { pastaTemClaude } from '../arquivos/existe-executavel';
import { pastaDosProgramasDeTeste, pathDeTeste } from './path-de-teste';

// Os "Claude" aqui são arquivos vazios: nada é executado.
const area = mkdtempSync(join(tmpdir(), 'mimic-path-de-teste-'));
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

function pasta(nome: string, ...arquivos: string[]): string {
  const caminho = join(area, nome);
  mkdirSync(caminho, { recursive: true });
  for (const arquivo of arquivos) writeFileSync(join(caminho, arquivo), '');
  return caminho;
}

describe('pathDeTeste', () => {
  it('põe as pastas extras à frente e tira do PATH toda pasta com claude.exe, claude.cmd ou claude', () => {
    const substituto = pasta('substituto', 'claude.cmd');
    const comExe = pasta('com-exe', 'claude.exe', 'node.exe');
    const comCmd = pasta('com-cmd', 'claude.cmd');
    const semExtensao = pasta('sem-extensao', 'claude');
    const limpa = pasta('limpa', 'git.exe');
    const path = [comExe, limpa, comCmd, `"${semExtensao}"`, '', '%NVM_HOME%'].join(';');
    expect(pathDeTeste(path, substituto, pastaTemClaude)).toBe([substituto, limpa, '%NVM_HOME%'].join(';'));
  });

  it('as extras ficam mesmo com Claude dentro (é o substituto), na ordem dada; sem extra, só a filtragem', () => {
    const substituto = pasta('substituto-2', 'claude.cmd');
    const node = pasta('node-2', 'node.exe');
    const real = pasta('real-2', 'claude.exe');
    expect(pathDeTeste(real, `${substituto};${node}`, pastaTemClaude)).toBe(`${substituto};${node}`);
    expect(pathDeTeste(`${real};${node}`, '', pastaTemClaude)).toBe(node);
  });

  it('uma pasta chamada claude dentro da entrada não conta como Claude', () => {
    const comPasta = pasta('com-pasta');
    mkdirSync(join(comPasta, 'claude'));
    expect(pastaTemClaude(comPasta)).toBe(false);
    expect(pastaTemClaude(join(area, 'nao-existe'))).toBe(false);
  });
});

describe('pastaDosProgramasDeTeste', () => {
  it('acha a pasta testes\\programas entre as extras e nada sem ela', () => {
    const programas = 'C:\\repo\\testes\\programas';
    expect(pastaDosProgramasDeTeste(`${programas}\\bin-claude;${programas};D:\\node`)).toBe(programas);
    expect(pastaDosProgramasDeTeste(`${programas}\\bin-claude;D:\\node`)).toBeNull();
    expect(pastaDosProgramasDeTeste('')).toBeNull();
  });
});
