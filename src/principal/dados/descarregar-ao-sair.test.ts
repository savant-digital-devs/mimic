import { afterEach, describe, expect, it, vi } from 'vitest';
import { registrar } from '../log/log';
import { descarregarAoSair, LIMITE_DA_SAIDA_MS } from './descarregar-ao-sair';

vi.mock('../log/log', () => ({ registrar: vi.fn() }));

/** Um `app` de mentira: `quit()` dispara os `before-quit` na ordem e só "sai" se nenhum impedir. */
function appFalso() {
  const ouvintes: Array<(evento: { preventDefault(): void }) => void> = [];
  let saiu = false;
  let quits = 0;
  const app = {
    on(_nome: 'before-quit', ouvinte: (evento: { preventDefault(): void }) => void) {
      ouvintes.push(ouvinte);
      return app;
    },
    quit() {
      quits += 1;
      let impedido = false;
      const evento = { preventDefault: () => (impedido = true) };
      for (const ouvinte of ouvintes) ouvinte(evento);
      if (!impedido) saiu = true;
    },
  };
  return { app, saiu: () => saiu, quits: () => quits };
}

/** Uma gravação que só termina quando o teste manda. */
function gravacaoPendente() {
  let terminar!: () => void;
  const promessa = new Promise<void>((resolver) => (terminar = resolver));
  let chamadas = 0;
  return { tarefa: () => ((chamadas += 1), promessa), terminar: () => terminar(), chamadas: () => chamadas };
}

describe('descarregarAoSair (CA-D.3, D-108: o que foi mudado chega ao disco antes de o Mimic sair)', () => {
  it('impede a saída até a gravação terminar e então pede a saída de novo', async () => {
    const { app, saiu } = appFalso();
    const gravacao = gravacaoPendente();
    descarregarAoSair(app, gravacao.tarefa);
    app.quit();
    expect(saiu()).toBe(false);
    gravacao.terminar();
    await new Promise((r) => setTimeout(r, 0));
    expect(saiu()).toBe(true);
    expect(gravacao.chamadas()).toBe(1);
  });

  it('outro pedido de saída durante a gravação (o supervisor que terminou antes) continua impedido', () => {
    const { app, saiu } = appFalso();
    const gravacao = gravacaoPendente();
    descarregarAoSair(app, gravacao.tarefa);
    app.quit();
    // O supervisor de terminais, sem terminal aberto, termina na hora e pede a saída de novo.
    app.quit();
    expect(saiu()).toBe(false);
    expect(gravacao.chamadas()).toBe(1);
  });

  it('a gravação que falha também deixa sair', async () => {
    const { app, saiu } = appFalso();
    descarregarAoSair(app, () => Promise.reject(new Error('disco')));
    app.quit();
    await new Promise((r) => setTimeout(r, 0));
    expect(saiu()).toBe(true);
  });
});

describe('descarregarAoSair com limite e segunda gravação (D-140 (a) e (b), C2)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(registrar).mockClear();
  });

  const nunca = (): Promise<void> => new Promise<void>(() => undefined);

  it('gravação que nunca termina: sai no limite de 5 s com uma saída só e registra dados.saida_sem_gravar', async () => {
    vi.useFakeTimers();
    const { app, saiu, quits } = appFalso();
    expect(LIMITE_DA_SAIDA_MS).toBe(5000);
    descarregarAoSair(app, nunca);
    app.quit();
    await vi.advanceTimersByTimeAsync(4999);
    expect(saiu()).toBe(false);
    expect(registrar).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(saiu()).toBe(true);
    // O pedido do teste e o da saída depois do limite.
    expect(quits()).toBe(2);
    expect(vi.mocked(registrar).mock.calls).toEqual([[{ nivel: 'erro', origem: 'dados', codigo: 'dados.saida_sem_gravar', dados: { duracaoMs: 5000 } }]]);
  });

  it('pedidos de saída durante o limite continuam impedidos e a saída é pedida uma vez', async () => {
    vi.useFakeTimers();
    const { app, saiu, quits } = appFalso();
    let chamadas = 0;
    descarregarAoSair(app, () => ((chamadas += 1), nunca()), { limiteMs: 1000 });
    app.quit();
    await vi.advanceTimersByTimeAsync(300);
    app.quit();
    await vi.advanceTimersByTimeAsync(300);
    app.quit();
    expect(saiu()).toBe(false);
    await vi.advanceTimersByTimeAsync(400);
    expect(saiu()).toBe(true);
    expect(quits()).toBe(4);
    expect(chamadas).toBe(1);
    // Depois de sair, outro pedido passa sem gravar de novo.
    app.quit();
    expect(chamadas).toBe(1);
    expect(registrar).toHaveBeenCalledTimes(1);
  });

  it('pendente depois da primeira gravação leva a uma segunda, nunca a uma terceira', async () => {
    vi.useFakeTimers();
    const { app, saiu, quits } = appFalso();
    const temPendente = vi.fn(() => true);
    let chamadas = 0;
    descarregarAoSair(app, () => ((chamadas += 1), Promise.resolve()), { temPendente });
    app.quit();
    await vi.advanceTimersByTimeAsync(0);
    expect(chamadas).toBe(2);
    expect(temPendente).toHaveBeenCalledTimes(1);
    expect(saiu()).toBe(true);
    expect(quits()).toBe(2);

    // Sem pendente, uma gravação só.
    const outro = appFalso();
    let uma = 0;
    descarregarAoSair(outro.app, () => ((uma += 1), Promise.resolve()), { temPendente: () => false });
    outro.app.quit();
    await vi.advanceTimersByTimeAsync(0);
    expect(uma).toBe(1);
    expect(outro.saiu()).toBe(true);
  });

  it('a segunda gravação presa sai no limite total, não em duas vezes o limite', async () => {
    vi.useFakeTimers();
    const { app, saiu } = appFalso();
    let chamadas = 0;
    const descarregar = (): Promise<void> => {
      chamadas += 1;
      return chamadas === 1 ? new Promise<void>((r) => setTimeout(r, 3000)) : nunca();
    };
    descarregarAoSair(app, descarregar, { temPendente: () => true });
    app.quit();
    await vi.advanceTimersByTimeAsync(3000);
    expect(chamadas).toBe(2);
    expect(saiu()).toBe(false);
    await vi.advanceTimersByTimeAsync(1999);
    expect(saiu()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(saiu()).toBe(true);
    expect(registrar).toHaveBeenCalledWith(expect.objectContaining({ codigo: 'dados.saida_sem_gravar', dados: { duracaoMs: 5000 } }));
  });

  it('temPendente que lança, ou descarregar que lança de forma síncrona, ainda saem uma vez', async () => {
    vi.useFakeTimers();
    const lancaPendente = appFalso();
    let chamadas = 0;
    descarregarAoSair(lancaPendente.app, () => ((chamadas += 1), Promise.resolve()), {
      temPendente: () => {
        throw new Error('armazém');
      },
    });
    lancaPendente.app.quit();
    await vi.advanceTimersByTimeAsync(0);
    expect(lancaPendente.saiu()).toBe(true);
    expect(lancaPendente.quits()).toBe(2);
    expect(chamadas).toBe(1);

    const lancaSincrono = appFalso();
    let sincronas = 0;
    descarregarAoSair(
      lancaSincrono.app,
      () => {
        sincronas += 1;
        throw new Error('disco');
      },
      { temPendente: () => true },
    );
    lancaSincrono.app.quit();
    await vi.advanceTimersByTimeAsync(0);
    expect(lancaSincrono.saiu()).toBe(true);
    expect(lancaSincrono.quits()).toBe(2);
    expect(sincronas).toBe(2);
    expect(registrar).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gravação que termina antes do limite não registra o log e limpa o relógio', async () => {
    vi.useFakeTimers();
    const { app, saiu } = appFalso();
    descarregarAoSair(app, () => new Promise<void>((r) => setTimeout(r, 100)));
    app.quit();
    expect(vi.getTimerCount()).toBe(2);
    await vi.advanceTimersByTimeAsync(100);
    expect(saiu()).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(registrar).not.toHaveBeenCalled();
  });

  it('o log que lança não segura a saída', async () => {
    vi.useFakeTimers();
    vi.mocked(registrar).mockImplementationOnce(() => {
      throw new Error('log');
    });
    const { app, saiu } = appFalso();
    descarregarAoSair(app, nunca, { limiteMs: 10 });
    app.quit();
    await vi.advanceTimersByTimeAsync(10);
    expect(saiu()).toBe(true);
  });
});
