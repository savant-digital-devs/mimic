import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { lerSessaoDoClaude } from './sessoes-do-claude';

const UUID = '3f2a9c1e-5b7d-4e8a-9c01-aa11bb22cc33';
const CRIADO = Date.UTC(2026, 10, 27, 12, 30, 15, 123);
/** Criação em FILETIME UTC (100 ns desde 1601), como o Claude Code grava em `procStart`. */
const filetime = (ms: number, sobra = 0): string => String((BigInt(ms) + 11644473600000n) * 10000n + BigInt(sobra));

const raiz = mkdtempSync(join(tmpdir(), 'mimic-sessoes-claude-'));
let casa: string;
let contador = 0;
afterAll(() => rmSync(raiz, { recursive: true, force: true }));

function gravar(pid: number, conteudo: unknown): void {
  writeFileSync(join(casa, '.claude', 'sessions', `${pid}.json`), typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo));
}

beforeEach(() => {
  casa = join(raiz, `casa-${++contador}`);
  mkdirSync(join(casa, '.claude', 'sessions'), { recursive: true });
});

describe('lerSessaoDoClaude', () => {
  it('sessão lida do pid certo (campos a mais são ignorados; criação com ms igual vale, mesmo com sobra de 100 ns)', async () => {
    gravar(40, { pid: 40, sessionId: UUID, procStart: filetime(CRIADO, 9999), cwd: 'C:/x', status: 'idle' });
    expect(await lerSessaoDoClaude(casa, 40, CRIADO)).toEqual({ sessionId: UUID, status: 'idle' });
  });

  it('sem arquivo: ausente', async () => {
    expect(await lerSessaoDoClaude(casa, 41, CRIADO)).toBe('ausente');
  });

  it('pid diferente, uuid inválido, 70 KiB e JSON quebrado: ilegivel', async () => {
    gravar(50, { pid: 51, sessionId: UUID, procStart: filetime(CRIADO) });
    gravar(52, { pid: 52, sessionId: 'nao-e-uuid', procStart: filetime(CRIADO) });
    gravar(53, { pid: 53, sessionId: UUID.toUpperCase(), procStart: filetime(CRIADO) });
    gravar(54, JSON.stringify({ pid: 54, sessionId: UUID, procStart: filetime(CRIADO), enchimento: 'x'.repeat(70 * 1024) }));
    gravar(55, '{ quebrado');
    for (const pid of [50, 52, 53, 54, 55]) expect(await lerSessaoDoClaude(casa, pid, CRIADO), `pid ${pid}`).toBe('ilegivel');
  });

  it('procStart diferente da criação do pid (pid reaproveitado) ou fora do formato: ilegivel', async () => {
    gravar(60, { pid: 60, sessionId: UUID, procStart: filetime(CRIADO + 1) });
    gravar(61, { pid: 61, sessionId: UUID, procStart: filetime(CRIADO - 5000) });
    gravar(62, { pid: 62, sessionId: UUID, procStart: 'abc' });
    gravar(63, { pid: 63, sessionId: UUID });
    for (const pid of [60, 61, 62, 63]) expect(await lerSessaoDoClaude(casa, pid, CRIADO), `pid ${pid}`).toBe('ilegivel');
  });

  it('status waiting, idle e busy lidos; outro valor dá null com a sessão válida; waitingFor nunca entra no resultado', async () => {
    const canario = 'CANARIO-WAITING-FOR-7f3e';
    const casos: [number, unknown, string | null][] = [
      [70, 'waiting', 'waiting'],
      [71, 'idle', 'idle'],
      [72, 'busy', 'busy'],
      [73, 'Waiting', null],
      [74, 'dormindo', null],
      [75, 3, null],
      [76, undefined, null],
    ];
    for (const [pid, status, esperado] of casos) {
      gravar(pid, { pid, sessionId: UUID, procStart: filetime(CRIADO), status, waitingFor: canario });
      const lida = await lerSessaoDoClaude(casa, pid, CRIADO);
      expect(lida, `pid ${pid}`).toEqual({ sessionId: UUID, status: esperado });
      expect(JSON.stringify(lida)).not.toContain(canario);
    }
  });

  it('PID reaproveitado com status waiting continua ilegivel', async () => {
    gravar(80, { pid: 80, sessionId: UUID, procStart: filetime(CRIADO - 60_000), status: 'waiting', waitingFor: 'input needed' });
    expect(await lerSessaoDoClaude(casa, 80, CRIADO)).toBe('ilegivel');
  });
});
