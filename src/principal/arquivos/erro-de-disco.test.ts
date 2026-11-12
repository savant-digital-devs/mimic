import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { aoFalharDeDisco, codigoDeErroDeDisco, resultadoDeErroDeDisco } from './erro-de-disco';

const comCodigo = (code: string, path?: string): NodeJS.ErrnoException => Object.assign(new Error(`${code}: texto com C:\\segredo`), { code, ...(path ? { path } : {}) });

/** Uma letra de unidade que não existe nesta máquina. */
function unidadeAusente(): string {
  for (const letra of 'ZYXWVUTSRQPONMLKJIHGFED') if (!existsSync(`${letra}:\\`)) return `${letra}:\\`;
  throw new Error('todas as unidades existem');
}

describe('codigoDeErroDeDisco: código de erro do sistema vira código do contrato', () => {
  it.each([
    ['EACCES', 'ACESSO_NEGADO'],
    ['EPERM', 'ACESSO_NEGADO'],
    ['EBUSY', 'EM_USO'],
    ['ENOSPC', 'DISCO_CHEIO'],
    ['ENAMETOOLONG', 'CAMINHO_LONGO'],
    ['ENOENT', 'NAO_ENCONTRADO'],
    ['ENOTDIR', 'NAO_ENCONTRADO'],
    ['ETIMEDOUT', 'TEMPO_ESGOTADO'],
    ['EMFILE', 'INESPERADO'],
    ['EIO', 'INESPERADO'],
  ])('%s vira %s', (code, esperado) => {
    expect(codigoDeErroDeDisco(comCodigo(code, join(tmpdir(), 'qualquer')))).toBe(esperado);
  });

  it('ENOENT numa unidade que não existe vira UNIDADE_INDISPONIVEL', () => {
    expect(codigoDeErroDeDisco(comCodigo('ENOENT', join(unidadeAusente(), 'pasta', 'a.txt')))).toBe('UNIDADE_INDISPONIVEL');
  });

  it('ENOENT numa unidade que existe, mesmo com a pasta ausente, continua NAO_ENCONTRADO', () => {
    const base = mkdtempSync(join(tmpdir(), 'mimic-erro-disco-'));
    try {
      expect(codigoDeErroDeDisco(comCodigo('ENOENT', join(base, 'nao-existe', 'a.txt')))).toBe('NAO_ENCONTRADO');
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it.each(['ENODEV', 'ENXIO', 'ENETUNREACH', 'EHOSTUNREACH', 'ENETDOWN'])('%s vira UNIDADE_INDISPONIVEL', (code) => {
    expect(codigoDeErroDeDisco(comCodigo(code))).toBe('UNIDADE_INDISPONIVEL');
  });

  it('o que não é erro de sistema, ou não tem código, vira INESPERADO', () => {
    expect(codigoDeErroDeDisco(new Error('x'))).toBe('INESPERADO');
    expect(codigoDeErroDeDisco('texto')).toBe('INESPERADO');
    expect(codigoDeErroDeDisco(undefined)).toBe('INESPERADO');
  });
});

describe('resultadoDeErroDeDisco', () => {
  it('devolve o código e a mensagem padrão, sem caminho nem texto da exceção, e entrega o detalhe ao registro de falhas', () => {
    const vistos: { codigo: string; errno: string }[] = [];
    aoFalharDeDisco((falhou) => vistos.push(falhou));
    try {
      const r = resultadoDeErroDeDisco(comCodigo('EBUSY', 'C:\\Users\\alguem\\segredo.txt'));
      expect(r).toEqual({ ok: false, erro: { codigo: 'EM_USO', mensagem: 'Arquivo em uso por outro programa.' } });
      expect(JSON.stringify(r)).not.toContain('segredo');
      expect(vistos).toEqual([{ codigo: 'EM_USO', errno: 'EBUSY' }]);
    } finally {
      aoFalharDeDisco(undefined);
    }
  });

  it('sem código de sistema, o registro recebe "desconhecido" e o resultado é INESPERADO', () => {
    const vistos: { codigo: string; errno: string }[] = [];
    aoFalharDeDisco((falhou) => vistos.push(falhou));
    try {
      expect(resultadoDeErroDeDisco(new Error('x'))).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
      expect(vistos).toEqual([{ codigo: 'INESPERADO', errno: 'desconhecido' }]);
    } finally {
      aoFalharDeDisco(undefined);
    }
  });
});
