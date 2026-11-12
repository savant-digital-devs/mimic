import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { resolverShell } from './resolver-shell';

// Os executáveis aqui são arquivos vazios: o resolvedor só procura, nunca executa.
const area = mkdtempSync(join(tmpdir(), 'mimic-shell-'));
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

function pasta(nome: string, ...arquivos: string[]): string {
  const caminho = join(area, nome);
  mkdirSync(caminho, { recursive: true });
  for (const arquivo of arquivos) writeFileSync(join(caminho, arquivo), '');
  return caminho;
}

describe('resolverShell', () => {
  const sistema = pasta(join('sistema', 'System32', 'WindowsPowerShell', 'v1.0'), 'powershell.exe');
  const raizDoSistema = join(area, 'sistema');

  it('prefere o pwsh a um powershell que vem antes no PATH', async () => {
    const a = pasta('a', 'powershell.exe');
    const b = pasta('b', 'pwsh.exe');
    const achado = await resolverShell([a, b].join(';'), []);
    expect(achado).toEqual({ caminho: join(b, 'pwsh.exe'), nome: 'pwsh' });
  });

  it('ignora entrada relativa do PATH, mesmo com um pwsh.exe falso dentro', async () => {
    const falso = pasta('relativa', 'pwsh.exe');
    const real = pasta('real', 'pwsh.exe');
    const relativa = relative(process.cwd(), falso);
    expect(relativa).not.toMatch(/^[a-z]:/i);
    const achado = await resolverShell([relativa, '.', '', real].join(';'), []);
    expect(achado.caminho).toBe(join(real, 'pwsh.exe'));
  });

  it('ignora entrada dentro de pasta de projeto, mesmo em subpasta e com maiúsculas diferentes', async () => {
    const projeto = pasta('meu projeto');
    const dentro = pasta(join('meu projeto', 'node_modules', '.bin'), 'pwsh.exe');
    const real = pasta('real2', 'pwsh.exe');
    const achado = await resolverShell([dentro, real].join(';'), [projeto.toUpperCase()]);
    expect(achado.caminho).toBe(join(real, 'pwsh.exe'));
  });

  it('aceita entradas do PATH entre aspas', async () => {
    const real = pasta('com aspas', 'pwsh.exe');
    const achado = await resolverShell(`"${real}"`, []);
    expect(achado.caminho).toBe(join(real, 'pwsh.exe'));
  });

  it('cai para o powershell quando não há pwsh no PATH', async () => {
    const so = pasta('so-powershell', 'powershell.exe');
    const achado = await resolverShell(so, []);
    expect(achado).toEqual({ caminho: join(so, 'powershell.exe'), nome: 'powershell' });
  });

  it('cai para o powershell do sistema quando o PATH só tem pwsh dentro de projeto', async () => {
    const projeto = pasta('projeto-armadilha', 'pwsh.exe');
    const achado = await resolverShell(projeto, [projeto], { raizDoSistema });
    expect(achado).toEqual({ caminho: join(sistema, 'powershell.exe'), nome: 'powershell' });
  });

  it('lança quando não há shell nenhum', async () => {
    await expect(resolverShell('', [], { raizDoSistema: join(area, 'inexistente') })).rejects.toThrow(/shell/i);
  });
});
