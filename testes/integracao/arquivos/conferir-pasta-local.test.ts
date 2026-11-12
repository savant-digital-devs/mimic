import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import * as fsp from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { conferirPastaLocal } from '../../../src/principal/arquivos/conferir-pasta-local';
import { pastaTemporaria } from '../../apoio/temporaria';

const lstat = vi.hoisted(() => vi.fn());
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>();
  lstat.mockImplementation(real.lstat);
  return { ...real, lstat };
});

const area = pastaTemporaria('mimic-conferir-pasta-');
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

describe('conferirPastaLocal', () => {
  it('pasta: ok, com barra final (inclusive com vírgula, espaço e &)', async () => {
    const pasta = join(area, 'a, b & c');
    mkdirSync(pasta);
    expect(await conferirPastaLocal(pasta)).toEqual({ ok: true, valor: `${pasta}\\` });
    expect(await conferirPastaLocal(`${pasta}\\`)).toEqual({ ok: true, valor: `${pasta}\\` });
  });

  it('arquivo sem extensão, mesmo com um irmão nome.cmd: NAO_ENCONTRADO', async () => {
    const arquivo = join(area, 'loja');
    writeFileSync(arquivo, 'conteudo');
    writeFileSync(`${arquivo}.cmd`, '@echo off');
    const r = await conferirPastaLocal(arquivo);
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('caminho que não existe: NAO_ENCONTRADO', async () => {
    expect(await conferirPastaLocal(join(area, 'nao-existe'))).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('junção: NAO_ENCONTRADO', async () => {
    const alvo = join(area, 'alvo');
    mkdirSync(alvo);
    const juncao = join(area, 'juncao');
    symlinkSync(alvo, juncao, 'junction');
    expect(await conferirPastaLocal(juncao)).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it.each(['\\\\servidor\\x', '\\\\servidor\\x\\', '//servidor/x', '\\\\?\\C:\\Windows', '\\\\.\\C:\\', 'relativo\\pasta', ''])('%j: recusado sem tocar o disco', async (caminho) => {
    lstat.mockClear();
    const r = await conferirPastaLocal(caminho);
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    expect(lstat).not.toHaveBeenCalled();
  });

  it('o disco é tocado nos casos válidos (controle positivo do espião)', async () => {
    lstat.mockClear();
    await conferirPastaLocal(area);
    expect(lstat).toHaveBeenCalled();
    expect(fsp).toBeDefined();
  });
});
