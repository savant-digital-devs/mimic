import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validarRelativo } from '../../../src/principal/arquivos/confinar';
import { abrirParaGravarNoProjeto, lerNoProjeto, listarNoProjeto } from '../../../src/principal/arquivos/operacoes';

// Espião nos módulos de disco: cada função de node:fs e node:fs/promises passa a contar chamadas e continua funcionando.
function embrulhar<T extends object>(m: T): T {
  const copia: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(m)) {
    if (typeof v !== 'function') {
      copia[k] = v;
      continue;
    }
    const espiao = vi.fn(v as (...a: unknown[]) => unknown) as unknown as Record<string, unknown>;
    const nativo = (v as unknown as Record<string, unknown>)['native'];
    if (typeof nativo === 'function') espiao['native'] = vi.fn(nativo as (...a: unknown[]) => unknown);
    copia[k] = espiao;
  }
  return copia as T;
}
vi.mock('node:fs/promises', async (importarOriginal) => {
  const embrulhado = embrulhar(await importarOriginal<typeof import('node:fs/promises')>());
  return { ...embrulhado, default: embrulhado };
});
vi.mock('node:fs', async (importarOriginal) => {
  const embrulhado = embrulhar(await importarOriginal<typeof import('node:fs')>());
  return { ...embrulhado, default: embrulhado };
});

function chamadasAoDisco(): number {
  return [fsp, fs].flatMap((m) => Object.values(m)).reduce((soma: number, v) => {
    if (typeof v !== 'function') return soma;
    const nativo = (v as unknown as { native?: unknown }).native;
    return soma + (vi.isMockFunction(v) ? v.mock.calls.length : 0) + (vi.isMockFunction(nativo) ? nativo.mock.calls.length : 0);
  }, 0);
}

const raiz = process.env['SystemRoot'] ?? 'C:\\Windows';

describe('validarRelativo', () => {
  it.each([
    '..\\x',
    '../x',
    'a\\..\\..\\x',
    'C:\\x',
    'c:x',
    '\\\\servidor\\x',
    '//servidor/x',
    '\\\\?\\C:\\x',
    '\\\\.\\C:',
    '\\x',
    'a:fluxo',
    'arquivo.txt::$DATA',
    'pasta\\arquivo.txt:fluxo',
    'CON',
    'con.txt',
    'aux.ts',
    'pasta\\NUL',
    'COM1',
    'lpt9.log',
    'nome.',
    'nome ',
    'pasta.\\x',
    'a\u0000b',
    'a\u001fb',
    'a\nb',
    'a<b',
    'a|b',
    'a?b',
    'a*b',
  ])('recusa %j', (relativo) => {
    const r = validarRelativo(relativo);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro.codigo).toBe('CAMINHO_INVALIDO');
  });

  it.each([
    ['src\\app.ts', 'src\\app.ts'],
    ['src/app.ts', 'src\\app.ts'],
    ['./src//app.ts', 'src\\app.ts'],
    ['', ''],
    ['console.txt', 'console.txt'],
    ['com10', 'com10'],
    ['.gitignore', '.gitignore'],
    ['a b\\c.d.e', 'a b\\c.d.e'],
  ])('aceita %j como %j', (relativo, esperado) => {
    expect(validarRelativo(relativo)).toEqual({ ok: true, valor: esperado });
  });
});

describe('caminhos de rede e especiais não chegam ao disco', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const perigosos = ['\\\\servidor\\compartilhado\\x', '//servidor/x', '\\\\?\\C:\\x', '\\\\?\\UNC\\srv\\x', '\\\\.\\C:', 'C:\\x', 'a:fluxo', 'arquivo.txt::$DATA'];

  it.each(perigosos)('ler %j: CAMINHO_INVALIDO e zero chamadas ao disco', async (relativo) => {
    const r = await lerNoProjeto(raiz, relativo);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro.codigo).toBe('CAMINHO_INVALIDO');
    expect(chamadasAoDisco()).toBe(0);
  });

  it.each(perigosos)('gravar %j: CAMINHO_INVALIDO e zero chamadas ao disco', async (relativo) => {
    const r = await abrirParaGravarNoProjeto(raiz, relativo);
    expect(r.ok).toBe(false);
    expect(chamadasAoDisco()).toBe(0);
  });

  it.each(perigosos)('listar %j: CAMINHO_INVALIDO e zero chamadas ao disco', async (relativo) => {
    const r = await listarNoProjeto(raiz, relativo);
    expect(r.ok).toBe(false);
    expect(chamadasAoDisco()).toBe(0);
  });

  it('controle: um caminho válido conta chamadas, então o espião enxerga o módulo', async () => {
    await lerNoProjeto(raiz, 'win.ini');
    expect(chamadasAoDisco()).toBeGreaterThan(0);
  });
});
