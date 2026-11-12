import { afterEach, describe, expect, it, vi } from 'vitest';
import { criarTipoDeUnidade, type Executor } from './tipo-de-unidade';

// Regras da consulta do tipo de unidade (D-110) com executor falso: nenhum processo é criado aqui. O `powershell.exe` de
// verdade fica em testes/integracao/projetos/tipo-de-unidade.test.ts.

const POWERSHELL = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';

function executorQueResponde(saida: string) {
  return vi.fn<Executor>(() => Promise.resolve(saida));
}

afterEach(() => vi.useRealTimers());

describe('tipo de unidade (D-110)', () => {
  it('chave UNC é rede, sem executor', async () => {
    const executar = executorQueResponde('Fixed');
    const tipo = criarTipoDeUnidade({ executar, powershell: POWERSHELL });
    expect(await tipo('\\\\servidor\\pasta\\proj')).toBe('rede');
    expect(executar).not.toHaveBeenCalled();
  });

  it('letra de unidade: powershell.exe pelo caminho absoluto, sem shell, com a letra no comando', async () => {
    const executar = executorQueResponde('Fixed\r\n');
    const tipo = criarTipoDeUnidade({ executar, powershell: POWERSHELL });
    expect(await tipo('c:\\codigo\\proj')).toBe('fixa');
    expect(executar).toHaveBeenCalledWith(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', "[System.IO.DriveInfo]::new('C:').DriveType"], expect.any(AbortSignal));
  });

  it('a segunda consulta da mesma letra (e as simultâneas) não cria processo', async () => {
    const executar = executorQueResponde('Removable');
    const tipo = criarTipoDeUnidade({ executar, powershell: POWERSHELL });
    expect(await Promise.all([tipo('e:\\a'), tipo('E:\\b')])).toEqual(['removivel', 'removivel']);
    expect(await tipo('e:\\c')).toBe('removivel');
    expect(executar).toHaveBeenCalledTimes(1);
    await tipo('d:\\x');
    expect(executar).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['Fixed', 'fixa'],
    ['Ram', 'fixa'],
    ['Removable', 'removivel'],
    ['CDRom', 'removivel'],
    ['Network', 'rede'],
    ['NoRootDirectory', 'desconhecida'],
    ['Unknown', 'desconhecida'],
    ['lixo qualquer', 'desconhecida'],
  ])('DriveType %s → %s', async (saida, esperado) => {
    const tipo = criarTipoDeUnidade({ executar: executorQueResponde(saida), powershell: POWERSHELL });
    expect(await tipo('c:\\x')).toBe(esperado);
  });

  it('executor de 3 s, com relógio falso: desconhecida aos 2 s, o processo é abortado, e não fica em cache', async () => {
    vi.useFakeTimers();
    let sinalRecebido: AbortSignal | undefined;
    const executar = vi.fn<Executor>((_a, _b, sinal) => {
      sinalRecebido = sinal;
      return new Promise((resolver) => setTimeout(() => resolver('Fixed'), 3000));
    });
    const tipo = criarTipoDeUnidade({ executar, powershell: POWERSHELL });
    let resultado: string | undefined;
    void tipo('c:\\x').then((r) => (resultado = r));
    await vi.advanceTimersByTimeAsync(1999);
    expect(resultado).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(resultado).toBe('desconhecida');
    expect(sinalRecebido?.aborted).toBe(true);
    void tipo('c:\\x');
    expect(executar).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(3000);
  });

  it('executor que falha dá desconhecida', async () => {
    const tipo = criarTipoDeUnidade({ executar: vi.fn<Executor>(() => Promise.reject(new Error('ENOENT'))), powershell: POWERSHELL });
    expect(await tipo('c:\\x')).toBe('desconhecida');
  });

  it('caminho sem letra nem UNC dá desconhecida sem executor', async () => {
    const executar = executorQueResponde('Fixed');
    const tipo = criarTipoDeUnidade({ executar, powershell: POWERSHELL });
    expect(await tipo('relativo\\x')).toBe('desconhecida');
    expect(await tipo("1:\\'; calc; '")).toBe('desconhecida');
    expect(executar).not.toHaveBeenCalled();
  });
});
