import { beforeEach, describe, expect, it } from 'vitest';
import { SessoesDasAbas } from './sessoes-das-abas';

type Leitura = { sessionId: string } | 'ausente' | 'ilegivel';
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

describe('SessoesDasAbas', () => {
  let arquivos: Map<number, Leitura>;
  let instante: number;
  let mudancas: [string, string | null][];
  let sessoes: SessoesDasAbas;

  beforeEach(() => {
    arquivos = new Map();
    instante = 1000;
    mudancas = [];
    sessoes = new SessoesDasAbas({
      ler: async (pid) => arquivos.get(pid) ?? 'ausente',
      agora: () => instante,
      relogio: () => () => undefined,
    });
    sessoes.aoMudar((id, sessao) => mudancas.push([id, sessao]));
  });

  it('guarda a sessão do pid do console e avisa a mudança', async () => {
    arquivos.set(10, { sessionId: A });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    await sessoes.tique();
    expect(sessoes.sessao('t1')).toBe(A);
    expect(mudancas).toEqual([['t1', A]]);
    await sessoes.tique();
    expect(mudancas).toHaveLength(1);
  });

  it('CA-19.4: troca de sessionId no mesmo pid é vista no próximo tique', async () => {
    arquivos.set(10, { sessionId: A });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    await sessoes.tique();
    arquivos.set(10, { sessionId: B });
    await sessoes.tique();
    expect(sessoes.sessao('t1')).toBe(B);
  });

  it('arquivo ausente ou ilegível não muda nem limpa o guardado', async () => {
    arquivos.set(10, { sessionId: A });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    await sessoes.tique();
    arquivos.set(10, 'ilegivel');
    await sessoes.tique();
    arquivos.delete(10);
    instante += 60_000;
    await sessoes.tique();
    expect(sessoes.sessao('t1')).toBe(A);
  });

  it('com vários pids válidos vale o de criação mais recente', async () => {
    arquivos.set(10, { sessionId: A });
    arquivos.set(11, { sessionId: B });
    sessoes.console('t1', [
      { pid: 10, criado: 5 },
      { pid: 11, criado: 9 },
    ]);
    await sessoes.tique();
    expect(sessoes.sessao('t1')).toBe(B);
  });

  it('cada aba tem a sua sessão', async () => {
    arquivos.set(10, { sessionId: A });
    arquivos.set(20, { sessionId: B });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    sessoes.console('t2', [{ pid: 20, criado: 6 }]);
    await sessoes.tique();
    expect([sessoes.sessao('t1'), sessoes.sessao('t2')]).toEqual([A, B]);
  });

  it('CA-19.4: dono saiu do console: limpa só 3 s depois, e volta atrás se o dono reaparece antes', async () => {
    arquivos.set(10, { sessionId: A });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    await sessoes.tique();
    sessoes.console('t1', []);
    instante += 2999;
    await sessoes.tique();
    expect(sessoes.sessao('t1')).toBe(A);
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    instante += 10_000;
    await sessoes.tique();
    expect(sessoes.sessao('t1')).toBe(A);
    sessoes.console('t1', []);
    instante += 3000;
    await sessoes.tique();
    expect(sessoes.sessao('t1')).toBeNull();
    expect(mudancas.at(-1)).toEqual(['t1', null]);
  });

  it('depois de congelar, nada limpa nem muda', async () => {
    arquivos.set(10, { sessionId: A });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    await sessoes.tique();
    sessoes.console('t1', []);
    sessoes.congelar();
    instante += 60_000;
    arquivos.set(10, { sessionId: B });
    await sessoes.tique();
    expect(sessoes.sessao('t1')).toBe(A);
  });

  it('aba que caiu sem pedido (queda do processo de terminais, shell que saiu) mantém a sessão depois de 3 s', async () => {
    arquivos.set(10, { sessionId: A });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    await sessoes.tique();
    sessoes.console('t1', []);
    sessoes.congelarAba('t1');
    instante += 60_000;
    await sessoes.tique();
    expect(sessoes.sessao('t1')).toBe(A);
  });

  it('esquecer a aba tira a sessão', async () => {
    arquivos.set(10, { sessionId: A });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    await sessoes.tique();
    sessoes.esquecer('t1');
    expect(sessoes.sessao('t1')).toBeNull();
  });
});
