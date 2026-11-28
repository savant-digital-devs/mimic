import { beforeEach, describe, expect, it } from 'vitest';
import type { EstadoDoAgente, SessaoLida } from '../arquivos/sessoes-do-claude';
import { SessoesDasAbas } from './sessoes-das-abas';

type Leitura = { sessionId: string; status?: EstadoDoAgente | null } | 'ausente' | 'ilegivel';
/** Os testes antigos (fatia 20) não dão `status`: vale `null`. */
const completar = (lida: Leitura | undefined): SessaoLida => (lida === undefined ? 'ausente' : typeof lida === 'string' ? lida : { status: null, ...lida });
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
      ler: async (pid) => completar(arquivos.get(pid)),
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

  it('D-314: descongelar volta a ler e a limpar, com o console visto durante o congelamento, e religa o tique', async () => {
    let ligados = 0;
    const comRelogio = new SessoesDasAbas({
      ler: async (pid) => completar(arquivos.get(pid)),
      agora: () => instante,
      relogio: () => {
        ligados++;
        return () => undefined;
      },
    });
    arquivos.set(10, { sessionId: A });
    comRelogio.console('t1', [{ pid: 10, criado: 5 }]);
    await comRelogio.tique();
    comRelogio.congelar();
    // Durante o congelamento o Claude da aba sai e outro começa noutra aba: nada muda até descongelar.
    comRelogio.console('t1', []);
    arquivos.set(20, { sessionId: B });
    comRelogio.console('t2', [{ pid: 20, criado: 6 }]);
    await comRelogio.tique();
    expect([comRelogio.sessao('t1'), comRelogio.sessao('t2')]).toEqual([A, null]);
    comRelogio.descongelar();
    expect(ligados).toBe(2);
    await comRelogio.tique();
    expect(comRelogio.sessao('t2')).toBe(B);
    instante += 3000;
    await comRelogio.tique();
    expect(comRelogio.sessao('t1')).toBeNull();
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

  it('R-19.10: arquivos ilegíveis viram só a contagem, avisada quando ela muda (nunca o uuid nem o pid)', async () => {
    const contagens: unknown[][] = [];
    const comLog = new SessoesDasAbas({
      ler: async (pid) => completar(arquivos.get(pid)),
      agora: () => instante,
      relogio: () => () => undefined,
      ilegiveis: (...args) => contagens.push(args),
    });
    arquivos.set(10, 'ilegivel');
    arquivos.set(11, 'ilegivel');
    arquivos.set(20, { sessionId: A });
    comLog.console('t1', [
      { pid: 10, criado: 5 },
      { pid: 11, criado: 6 },
    ]);
    comLog.console('t2', [{ pid: 20, criado: 7 }]);
    await comLog.tique();
    await comLog.tique();
    expect(contagens).toEqual([[2]]);
    arquivos.set(11, { sessionId: B });
    await comLog.tique();
    expect(contagens).toEqual([[2], [1]]);
    arquivos.set(10, { sessionId: B });
    await comLog.tique();
    arquivos.set(10, 'ilegivel');
    await comLog.tique();
    expect(contagens).toEqual([[2], [1], [1]]);
  });

  describe('I-1: retomada que não registra sessão', () => {
    it('o Claude retomado sai sem nunca gravar o arquivo: a sessão semeada é limpa 3 s depois de o console esvaziar', async () => {
      sessoes.semear('t1', A, true);
      sessoes.observado('t1');
      sessoes.console('t1', [{ pid: 10, criado: 5 }]);
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBe(A);
      sessoes.console('t1', []);
      instante += 2999;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBe(A);
      instante += 1;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBeNull();
      expect(mudancas).toEqual([['t1', null]]);
    });

    it('o Claude retomado cai antes de ser visto no console: a sessão é limpa 15 s depois de a observação começar', async () => {
      sessoes.semear('t1', A, true);
      sessoes.observado('t1');
      instante += 14_999;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBe(A);
      instante += 1;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBeNull();
    });

    it('sem observação confirmada (vigia desligado), nada limpa a sessão semeada', async () => {
      sessoes.semear('t1', A, true);
      instante += 60_000;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBe(A);
    });

    it('um processo de volta no console antes do prazo adia a limpeza', async () => {
      sessoes.semear('t1', A, true);
      sessoes.observado('t1');
      sessoes.console('t1', [{ pid: 10, criado: 5 }]);
      await sessoes.tique();
      sessoes.console('t1', []);
      instante += 2000;
      await sessoes.tique();
      sessoes.console('t1', [{ pid: 11, criado: 6 }]);
      instante += 10_000;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBe(A);
    });

    it('o dono confirmado pelo arquivo volta à regra de sempre (e o Claude que segue rodando não perde a sessão)', async () => {
      sessoes.semear('t1', A, true);
      sessoes.observado('t1');
      arquivos.set(10, { sessionId: A });
      sessoes.console('t1', [{ pid: 10, criado: 5 }]);
      await sessoes.tique();
      instante += 60_000;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBe(A);
      // Com o dono confirmado, o arquivo sumir não muda nada; só o dono sair do console limpa.
      arquivos.delete(10);
      instante += 60_000;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBe(A);
    });

    it('a sessão que espera o botão (semeada sem retomar) fica guardada com o console vazio', async () => {
      sessoes.semear('t1', A);
      sessoes.observado('t1');
      sessoes.console('t1', [{ pid: 10, criado: 5 }]);
      await sessoes.tique();
      sessoes.console('t1', []);
      instante += 60_000;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBe(A);
    });

    it('depois de congelar, a retomada que falhou não limpa nada', async () => {
      sessoes.semear('t1', A, true);
      sessoes.observado('t1');
      sessoes.console('t1', [{ pid: 10, criado: 5 }]);
      await sessoes.tique();
      sessoes.console('t1', []);
      sessoes.congelar();
      instante += 60_000;
      await sessoes.tique();
      expect(sessoes.sessao('t1')).toBe(A);
    });
  });

  it('aoAgente só dispara quando o status muda, e com null ao limpar', async () => {
    const agente: [string, EstadoDoAgente | null][] = [];
    sessoes.aoAgente((id, status) => agente.push([id, status]));
    arquivos.set(10, { sessionId: A, status: 'busy' });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    await sessoes.tique();
    await sessoes.tique();
    expect(agente).toEqual([['t1', 'busy']]);
    arquivos.set(10, { sessionId: A, status: 'waiting' });
    await sessoes.tique();
    await sessoes.tique();
    arquivos.set(10, { sessionId: A, status: 'idle' });
    await sessoes.tique();
    expect(agente).toEqual([
      ['t1', 'busy'],
      ['t1', 'waiting'],
      ['t1', 'idle'],
    ]);
    // Ilegível ou ausente não muda o status guardado.
    arquivos.set(10, 'ilegivel');
    await sessoes.tique();
    expect(agente).toHaveLength(3);
    // O dono sai do console: 3 s depois a sessão é limpa, e o status vai a null.
    sessoes.console('t1', []);
    instante += 3000;
    await sessoes.tique();
    expect(agente.at(-1)).toEqual(['t1', null]);
    expect(agente).toHaveLength(4);
    // Esquecer a aba com status avisa null; congelada, nada muda.
    arquivos.set(20, { sessionId: B, status: 'waiting' });
    sessoes.console('t2', [{ pid: 20, criado: 6 }]);
    await sessoes.tique();
    sessoes.esquecer('t2');
    expect(agente.slice(-2)).toEqual([
      ['t2', 'waiting'],
      ['t2', null],
    ]);
    arquivos.set(30, { sessionId: A, status: 'busy' });
    sessoes.console('t3', [{ pid: 30, criado: 7 }]);
    await sessoes.tique();
    sessoes.congelarAba('t3');
    arquivos.set(30, { sessionId: A, status: 'waiting' });
    await sessoes.tique();
    sessoes.esquecer('t3');
    expect(agente.at(-1)).toEqual(['t3', 'busy']);
  });

  it('um ouvinte que lança não impede os outros nem quebra o tique', async () => {
    const agente: [string, EstadoDoAgente | null][] = [];
    sessoes.aoMudar(() => {
      throw new Error('ouvinte da sessão');
    });
    sessoes.aoAgente(() => {
      throw new Error('ouvinte do agente');
    });
    sessoes.aoAgente((id, status) => agente.push([id, status]));
    arquivos.set(10, { sessionId: A, status: 'waiting' });
    arquivos.set(20, { sessionId: B, status: 'busy' });
    sessoes.console('t1', [{ pid: 10, criado: 5 }]);
    sessoes.console('t2', [{ pid: 20, criado: 6 }]);
    await expect(sessoes.tique()).resolves.toBeUndefined();
    expect(mudancas).toEqual([
      ['t1', A],
      ['t2', B],
    ]);
    expect(agente).toEqual([
      ['t1', 'waiting'],
      ['t2', 'busy'],
    ]);
    sessoes.console('t1', []);
    instante += 3000;
    await expect(sessoes.tique()).resolves.toBeUndefined();
    expect(agente.at(-1)).toEqual(['t1', null]);
  });
});
