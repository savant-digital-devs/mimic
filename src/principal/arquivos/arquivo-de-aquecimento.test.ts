import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { arquivoDeAquecimento, escolherNaPasta } from './arquivo-de-aquecimento';

// D-275: o arquivo aberto por baixo para o TypeScript indexar ao abrir o projeto.

let base: string;
beforeEach(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), 'mimic-aquecer-')));
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

const criar = (relativo: string, texto = 'export const x = 1;\n'): void => {
  const caminho = join(base, relativo);
  mkdirSync(join(caminho, '..'), { recursive: true });
  writeFileSync(caminho, texto);
};

describe('escolherNaPasta', () => {
  it('prefere main/index/app, ignora declaração e não-TS', () => {
    expect(escolherNaPasta(['b.ts', 'tipos.d.ts', 'index.ts', 'leia.md'])).toBe('index.ts');
    expect(escolherNaPasta(['z.tsx', 'a.ts'])).toBe('a.ts');
    expect(escolherNaPasta(['x.d.ts', 'y.js'])).toBeNull();
  });
});

describe('arquivoDeAquecimento', () => {
  it('sem tsconfig: não é projeto TypeScript', async () => {
    criar('src\\main.ts');
    expect(await arquivoDeAquecimento(base)).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('acha o arquivo em src, mais raso primeiro, pulando node_modules', async () => {
    criar('tsconfig.json', '{}');
    criar('node_modules\\pacote\\index.ts');
    criar('src\\modulos\\usuarios\\servico.ts');
    criar('src\\app\\app.tsx', 'export const A = 1;');
    const achado = await arquivoDeAquecimento(base);
    expect(achado).toEqual({ ok: true, valor: { relativo: 'src\\app\\app.tsx', texto: 'export const A = 1;', linguagem: 'typescriptreact' } });
  });

  it('sem src: usa o da raiz', async () => {
    criar('tsconfig.json', '{}');
    criar('index.ts', 'oi');
    expect(await arquivoDeAquecimento(base)).toMatchObject({ ok: true, valor: { relativo: 'index.ts', linguagem: 'typescript' } });
  });
});
