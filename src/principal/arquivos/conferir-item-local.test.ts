import { beforeEach, describe, expect, it, vi } from 'vitest';

// Só o que não precisa de disco real: a recusa pelo texto (rede, dispositivo, relativo inválido, raiz) sem tocar o disco, e a
// ordem das conferências com `lstat` e o caminho real da pasta-mãe trocados por espiões. Arquivo, pasta e junção de verdade são
// da integração (testes/integracao/arquivos/conferir-item-local.test.ts).

const lstat = vi.hoisted(() => vi.fn<(caminho: string) => Promise<unknown>>());
const caminhoRealNativo = vi.hoisted(() => vi.fn<(caminho: string) => Promise<string>>());
vi.mock('node:fs/promises', () => ({ lstat }));
vi.mock('./canonico', async (original) => ({ ...(await original<typeof import('./canonico')>()), caminhoRealNativo }));
vi.mock('../log/log', () => ({ registrar: vi.fn(), registrarErro: vi.fn() }));

import { conferirItemLocal } from './conferir-item-local';

const codigo = (r: { ok: boolean; erro?: { codigo: string } }): string => (r.ok ? 'ok' : r.erro!.codigo);

beforeEach(() => {
  lstat.mockReset();
  caminhoRealNativo.mockReset();
});

describe('conferirItemLocal sem disco', () => {
  it('raiz de rede, de dispositivo ou sem unidade é recusada sem tocar o disco', async () => {
    for (const raiz of ['\\\\servidor\\x', '//servidor/x', '\\\\?\\C:\\p', '\\\\.\\C:\\p', 'p', 'C:p', '']) {
      expect(codigo(await conferirItemLocal(raiz, 'a.ts')), raiz).toBe('UNIDADE_INDISPONIVEL');
    }
    expect(lstat).not.toHaveBeenCalled();
    expect(caminhoRealNativo).not.toHaveBeenCalled();
  });

  it('relativo inválido e a própria raiz dão ENTRADA_INVALIDA sem tocar o disco', async () => {
    for (const relativo of ['..\\x', 'a\\..\\..\\x', '\\a', 'C:\\x', 'a:b', 'CON', 'a.', '', '.']) {
      expect(codigo(await conferirItemLocal('C:\\p', relativo)), relativo).toBe('ENTRADA_INVALIDA');
    }
    expect(lstat).not.toHaveBeenCalled();
    expect(caminhoRealNativo).not.toHaveBeenCalled();
  });

  it('item cuja pasta-mãe resolve para fora da raiz é FORA_DO_PROJETO sem lstat; dentro, devolve o caminho do próprio item', async () => {
    caminhoRealNativo.mockResolvedValueOnce('D:\\fora');
    expect(codigo(await conferirItemLocal('C:\\p', 'junção\\a.ts'))).toBe('FORA_DO_PROJETO');
    expect(caminhoRealNativo).toHaveBeenCalledExactlyOnceWith('C:\\p\\junção');
    expect(lstat).not.toHaveBeenCalled();

    caminhoRealNativo.mockResolvedValueOnce('C:\\p\\src');
    lstat.mockResolvedValueOnce({});
    expect(await conferirItemLocal('C:\\p', 'src/link')).toEqual({ ok: true, valor: 'C:\\p\\src\\link' });
    expect(lstat).toHaveBeenCalledExactlyOnceWith('C:\\p\\src\\link');

    // Item direto na raiz: a mãe é a própria raiz.
    caminhoRealNativo.mockResolvedValueOnce('C:\\p');
    lstat.mockResolvedValueOnce({});
    expect(await conferirItemLocal('C:\\p', 'a.ts')).toEqual({ ok: true, valor: 'C:\\p\\a.ts' });
    expect(caminhoRealNativo).toHaveBeenLastCalledWith('C:\\p');
  });

  it('o erro do disco vira o código do contrato (acesso negado, caminho longo, não encontrado)', async () => {
    caminhoRealNativo.mockResolvedValue('C:\\p');
    lstat.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'EACCES' }));
    expect(codigo(await conferirItemLocal('C:\\p', 'a'))).toBe('ACESSO_NEGADO');
    lstat.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'ENAMETOOLONG' }));
    expect(codigo(await conferirItemLocal('C:\\p', 'a'))).toBe('CAMINHO_LONGO');
    lstat.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'ENOTDIR' }));
    expect(codigo(await conferirItemLocal('C:\\p', 'a'))).toBe('NAO_ENCONTRADO');
    caminhoRealNativo.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'EPERM' }));
    expect(codigo(await conferirItemLocal('C:\\p', 'a\\b'))).toBe('ACESSO_NEGADO');
  });

  it('o disco preso estoura o prazo de 2 s com TEMPO_ESGOTADO', async () => {
    vi.useFakeTimers();
    try {
      caminhoRealNativo.mockReturnValueOnce(new Promise(() => undefined));
      let resposta: unknown;
      void conferirItemLocal('C:\\p', 'a').then((r) => (resposta = r));
      await vi.advanceTimersByTimeAsync(1999);
      expect(resposta).toBeUndefined();
      await vi.advanceTimersByTimeAsync(1);
      expect(resposta).toEqual(expect.objectContaining({ ok: false, erro: expect.objectContaining({ codigo: 'TEMPO_ESGOTADO' }) }));
    } finally {
      vi.useRealTimers();
    }
  });
});
