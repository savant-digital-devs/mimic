import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ehAdministrador, GRUPO_DE_ADMINISTRADOR, LIMITE_DA_CONSULTA_MS, type ExecutorDoWhoami } from './administrador';

// RG-5: iniciado como administrador, o Mimic mostra "Administrador". A detecção é `whoami.exe /groups` com o nível de
// integridade alto (S-1-16-12288); 2 s de limite; qualquer falha é `false`.

const SAIDA_COMUM = [
  'INFORMAÇÕES DE GRUPO',
  'Todos                                  Grupo conhecido S-1-1-0      Obrigatório',
  'Rótulo Obrigatório\\Nível Obrigatório Médio Rótulo   S-1-16-8192',
].join('\r\n');
const SAIDA_ELEVADA = [
  'INFORMAÇÕES DE GRUPO',
  'BUILTIN\\Administradores               Alias           S-1-5-32-544 Obrigatório, Habilitado por padrão, Habilitado, Proprietário do grupo',
  'Rótulo Obrigatório\\Nível Obrigatório Alto Rótulo     S-1-16-12288',
].join('\r\n');

describe('ehAdministrador', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('saída com S-1-16-12288 → true; chama o whoami.exe do System32 com /groups', async () => {
    const chamadas: Array<{ arquivo: string; args: string[] }> = [];
    const executar: ExecutorDoWhoami = (arquivo, args) => {
      chamadas.push({ arquivo, args });
      return Promise.resolve(SAIDA_ELEVADA);
    };
    expect(await ehAdministrador(executar)).toBe(true);
    expect(GRUPO_DE_ADMINISTRADOR).toBe('S-1-16-12288');
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]!.arquivo.toLowerCase()).toMatch(/\\system32\\whoami\.exe$/);
    expect(chamadas[0]!.args).toEqual(['/groups']);
  });

  it('saída sem S-1-16-12288 → false (o grupo Administradores sem elevação não conta)', async () => {
    expect(await ehAdministrador(() => Promise.resolve(SAIDA_COMUM))).toBe(false);
    expect(await ehAdministrador(() => Promise.resolve('S-1-5-32-544 S-1-16-122880'))).toBe(false);
  });

  it('executor que falha → false', async () => {
    expect(await ehAdministrador(() => Promise.reject(new Error('ENOENT')))).toBe(false);
  });

  it('executor que não responde em 2 s → false, e o sinal é abortado', async () => {
    let sinalRecebido: AbortSignal | undefined;
    const pendente = ehAdministrador((_arquivo, _args, sinal) => {
      sinalRecebido = sinal;
      return new Promise<string>(() => undefined);
    });
    expect(LIMITE_DA_CONSULTA_MS).toBe(2_000);
    await vi.advanceTimersByTimeAsync(1_999);
    let resolvido: boolean | undefined;
    void pendente.then((valor) => (resolvido = valor));
    await vi.advanceTimersByTimeAsync(0);
    expect(resolvido).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(await pendente).toBe(false);
    expect(sinalRecebido?.aborted).toBe(true);
  });
});
