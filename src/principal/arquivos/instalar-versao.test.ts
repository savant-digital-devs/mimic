import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { executavelDaVersao, extrairVersao, limparVersoesAntigas, sha256DoArquivo } from './instalar-versao';

const WINDOWS = process.env.SystemRoot ?? 'C:\\Windows';

describe('instalar uma versão baixada', () => {
  it('confere o SHA-256 do arquivo', async () => {
    const pasta = mkdtempSync(join(tmpdir(), 'mimic-versao-'));
    writeFileSync(join(pasta, 'a.bin'), 'conteudo');
    expect(await sha256DoArquivo(join(pasta, 'a.bin'))).toBe(createHash('sha256').update('conteudo').digest('hex'));
  });

  it('extrai a pasta diario do zip para versoes\\<nome> e devolve o Mimic.exe', async () => {
    const base = mkdtempSync(join(tmpdir(), 'mimic-versao-'));
    mkdirSync(join(base, 'origem', 'diario'), { recursive: true });
    writeFileSync(join(base, 'origem', 'diario', 'Mimic.exe'), 'exe');
    execFileSync(join(WINDOWS, 'System32', 'tar.exe'), ['-a', '-c', '-f', join(base, 'v.zip'), '-C', join(base, 'origem'), 'diario']);
    const raiz = join(base, 'Programs', 'Mimic');
    const exe = await extrairVersao(join(base, 'v.zip'), '0.18.0-bbbbbbb', { raiz, pastaDoAtalho: join(base, 'atalhos'), pastaDoWindows: WINDOWS });
    expect(exe).toBe(join(raiz, 'versoes', '0.18.0-bbbbbbb', 'Mimic.exe'));
    expect(await executavelDaVersao(raiz, '0.18.0-bbbbbbb')).toBe(exe);
    expect(readdirSync(join(raiz, 'versoes'))).toEqual(['0.18.0-bbbbbbb']);
  });

  it('zip sem diario\\Mimic.exe é recusado e não vira versão', async () => {
    const base = mkdtempSync(join(tmpdir(), 'mimic-versao-'));
    mkdirSync(join(base, 'origem', 'outra'), { recursive: true });
    writeFileSync(join(base, 'origem', 'outra', 'x.txt'), 'x');
    execFileSync(join(WINDOWS, 'System32', 'tar.exe'), ['-a', '-c', '-f', join(base, 'v.zip'), '-C', join(base, 'origem'), 'outra']);
    const raiz = join(base, 'Programs', 'Mimic');
    await expect(extrairVersao(join(base, 'v.zip'), 'ruim', { raiz, pastaDoAtalho: base, pastaDoWindows: WINDOWS })).rejects.toThrow();
    expect(readdirSync(join(raiz, 'versoes'))).toEqual([]);
  });

  it('mantém a mais nova e as duas anteriores, e nunca apaga a que está em uso', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'mimic-versao-'));
    const nomes = ['v1', 'v2', 'v3', 'v4', 'v5'];
    nomes.forEach((nome, i) => {
      mkdirSync(join(raiz, 'versoes', nome), { recursive: true });
      const quando = new Date(2026, 0, i + 1);
      utimesSync(join(raiz, 'versoes', nome), quando, quando);
    });
    expect(await limparVersoesAntigas(raiz, ['v1'])).toEqual(['v2']);
    expect(['v1', 'v3', 'v4', 'v5'].every((n) => existsSync(join(raiz, 'versoes', n)))).toBe(true);
  });
});
