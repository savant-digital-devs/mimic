import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { aoFalharDeDisco, sondarUnidade, codigoDeErroDeDisco, resultadoDeErroDeDisco } from './erro-de-disco';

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
  ])('%s vira %s', async (code, esperado) => {
    expect(await codigoDeErroDeDisco(comCodigo(code, join(tmpdir(), 'qualquer')))).toBe(esperado);
  });

  it('ENOENT numa unidade que não existe vira UNIDADE_INDISPONIVEL', async () => {
    expect(await codigoDeErroDeDisco(comCodigo('ENOENT', join(unidadeAusente(), 'pasta', 'a.txt')))).toBe('UNIDADE_INDISPONIVEL');
  });

  it('ENOENT numa unidade que existe, mesmo com a pasta ausente, continua NAO_ENCONTRADO', async () => {
    const base = mkdtempSync(join(tmpdir(), 'mimic-erro-disco-'));
    try {
      expect(await codigoDeErroDeDisco(comCodigo('ENOENT', join(base, 'nao-existe', 'a.txt')))).toBe('NAO_ENCONTRADO');
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it.each(['ENODEV', 'ENXIO', 'ENETUNREACH', 'EHOSTUNREACH', 'ENETDOWN'])('%s vira UNIDADE_INDISPONIVEL', async (code) => {
    expect(await codigoDeErroDeDisco(comCodigo(code))).toBe('UNIDADE_INDISPONIVEL');
  });

  it('o que não é erro de sistema, ou não tem código, vira INESPERADO', async () => {
    expect(await codigoDeErroDeDisco(new Error('x'))).toBe('INESPERADO');
    expect(await codigoDeErroDeDisco('texto')).toBe('INESPERADO');
    expect(await codigoDeErroDeDisco(undefined)).toBe('INESPERADO');
  });
});

describe('resultadoDeErroDeDisco', () => {
  it('devolve o código e a mensagem padrão, sem caminho nem texto da exceção, e entrega o detalhe ao registro de falhas', async () => {
    const vistos: { codigo: string; errno: string }[] = [];
    aoFalharDeDisco((falhou) => vistos.push(falhou));
    try {
      const r = await resultadoDeErroDeDisco(comCodigo('EBUSY', 'C:\\Users\\alguem\\segredo.txt'));
      expect(r).toEqual({ ok: false, erro: { codigo: 'EM_USO', mensagem: 'Arquivo em uso por outro programa.' } });
      expect(JSON.stringify(r)).not.toContain('segredo');
      expect(vistos).toEqual([{ codigo: 'EM_USO', errno: 'EBUSY' }]);
    } finally {
      aoFalharDeDisco(undefined);
    }
  });

  it('sem código de sistema, o registro recebe "desconhecido" e o resultado é INESPERADO', async () => {
    const vistos: { codigo: string; errno: string }[] = [];
    aoFalharDeDisco((falhou) => vistos.push(falhou));
    try {
      expect(await resultadoDeErroDeDisco(new Error('x'))).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
      expect(vistos).toEqual([{ codigo: 'INESPERADO', errno: 'desconhecido' }]);
    } finally {
      aoFalharDeDisco(undefined);
    }
  });
});

describe('sondagem da unidade (assíncrona, com prazo)', () => {
  const ausente = comCodigo('ENOENT', 'Q:\\pasta\\a.txt');

  it('unidade presente (a sondagem responde): NAO_ENCONTRADO', async () => {
    expect(await codigoDeErroDeDisco(ausente, () => Promise.resolve(true))).toBe('NAO_ENCONTRADO');
  });

  it('unidade ausente (a sondagem diz que não existe): UNIDADE_INDISPONIVEL', async () => {
    expect(await codigoDeErroDeDisco(ausente, () => Promise.resolve(false))).toBe('UNIDADE_INDISPONIVEL');
  });

  it('a sondagem recebe a raiz da unidade, não o caminho inteiro', async () => {
    const vistas: string[] = [];
    await codigoDeErroDeDisco(ausente, (raiz) => (vistas.push(raiz), Promise.resolve(true)));
    expect(vistas).toEqual(['Q:\\']);
  });

  it('sondagem que falha (rejeita) conta como unidade indisponível', async () => {
    expect(await codigoDeErroDeDisco(ausente, () => Promise.reject(new Error('x')))).toBe('UNIDADE_INDISPONIVEL');
  });

  it('sondagem lenta: o prazo estoura e a resposta é UNIDADE_INDISPONIVEL, sem esperar a sondagem', async () => {
    const inicio = performance.now();
    const codigo = await codigoDeErroDeDisco(ausente, () => new Promise<boolean>(() => undefined), 50);
    expect(codigo).toBe('UNIDADE_INDISPONIVEL');
    expect(performance.now() - inicio).toBeLessThan(1000);
  });

  it('sem caminho no erro, não há o que sondar', async () => {
    const vistas: string[] = [];
    expect(await codigoDeErroDeDisco(comCodigo('ENOENT'), (raiz) => (vistas.push(raiz), Promise.resolve(false)))).toBe('NAO_ENCONTRADO');
    expect(vistas).toEqual([]);
  });

  it('a sondagem real: unidade que existe responde verdadeiro, letra ausente responde falso', async () => {
    expect(await sondarUnidade(tmpdir().slice(0, 3))).toBe(true);
    expect(await sondarUnidade(unidadeAusente())).toBe(false);
  });
});
