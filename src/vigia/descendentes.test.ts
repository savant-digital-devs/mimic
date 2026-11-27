import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ControleDeObservacao, emExecucao, ObservadorDeDescendentes, type EventoDoVigia, type OpcoesDoObservador } from './descendentes';

const SHELL = 100;
const VIGIA = 7;

describe('emExecucao', () => {
  it('só o shell e o próprio vigia no console: parado', () => {
    expect(emExecucao([VIGIA, SHELL], SHELL, VIGIA)).toBe(false);
    expect(emExecucao([SHELL], SHELL, VIGIA)).toBe(false);
    expect(emExecucao([], SHELL, VIGIA)).toBe(false);
  });

  it('qualquer outro PID no console: em execução', () => {
    expect(emExecucao([VIGIA, 555, SHELL], SHELL, VIGIA)).toBe(true);
    expect(emExecucao([555, SHELL], SHELL, VIGIA)).toBe(true);
  });
});

describe('ObservadorDeDescendentes', () => {
  let consoles: Map<number, number[] | 'falha'>;
  let avisos: [number, boolean][];
  let chamadas: number[];
  let observador: ObservadorDeDescendentes;

  beforeEach(() => {
    vi.useFakeTimers();
    consoles = new Map([[SHELL, [VIGIA, SHELL]]]);
    avisos = [];
    chamadas = [];
    observador = new ObservadorDeDescendentes({
      listar: (pid) => {
        chamadas.push(pid);
        const lista = consoles.get(pid);
        if (lista === undefined || lista === 'falha') throw new Error('AttachConsole failed');
        return lista;
      },
      avisar: (pid, valor) => avisos.push([pid, valor]),
      pidProprio: VIGIA,
      intervaloMs: 1000,
      falhasParaDesistir: 3,
    });
  });

  afterEach(() => {
    observador.pararTudo();
    vi.useRealTimers();
  });

  it('avisa o primeiro valor na hora, e depois só as mudanças, a cada intervalo', () => {
    observador.observar(SHELL);
    expect(avisos).toEqual([[SHELL, false]]);
    vi.advanceTimersByTime(3000);
    expect(avisos).toEqual([[SHELL, false]]);
    consoles.set(SHELL, [VIGIA, 555, SHELL]);
    vi.advanceTimersByTime(999);
    expect(avisos).toEqual([[SHELL, false]]);
    vi.advanceTimersByTime(1);
    expect(avisos).toEqual([
      [SHELL, false],
      [SHELL, true],
    ]);
    consoles.set(SHELL, [VIGIA, SHELL]);
    vi.advanceTimersByTime(1000);
    expect(avisos.at(-1)).toEqual([SHELL, false]);
    expect(avisos).toHaveLength(3);
  });

  it('observar de novo o mesmo shell repete o valor atual (o supervisor pode ter perdido o aviso)', () => {
    observador.observar(SHELL);
    observador.observar(SHELL);
    expect(avisos).toEqual([
      [SHELL, false],
      [SHELL, false],
    ]);
    expect(observador.quantos).toBe(1);
  });

  it('falha de consulta (shell saindo) não avisa nada nem derruba os outros; desiste depois de falhas seguidas', () => {
    consoles.set(200, [VIGIA, 200]);
    consoles.set(SHELL, 'falha');
    observador.observar(SHELL);
    observador.observar(200);
    expect(avisos).toEqual([[200, false]]);
    vi.advanceTimersByTime(2000);
    expect(observador.quantos).toBe(1);
    expect(avisos).toEqual([[200, false]]);
    chamadas.length = 0;
    vi.advanceTimersByTime(1000);
    expect(chamadas).toEqual([200]);
  });

  it('uma falha isolada não zera o valor: a consulta seguinte que dá certo só avisa se mudou', () => {
    observador.observar(SHELL);
    consoles.set(SHELL, 'falha');
    vi.advanceTimersByTime(1000);
    consoles.set(SHELL, [VIGIA, SHELL]);
    vi.advanceTimersByTime(1000);
    expect(avisos).toEqual([[SHELL, false]]);
    expect(observador.quantos).toBe(1);
  });

  it('parar deixa de consultar e, sem ninguém observado, o relógio para', () => {
    observador.observar(SHELL);
    observador.parar(SHELL);
    chamadas.length = 0;
    vi.advanceTimersByTime(5000);
    expect(chamadas).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('desistir avisa quem pediu (aoDesistir) com o PID', () => {
    const desistencias: number[] = [];
    const outro = new ObservadorDeDescendentes({
      listar: () => {
        throw new Error('AttachConsole failed');
      },
      avisar: () => undefined,
      aoDesistir: (pid) => desistencias.push(pid),
      falhasParaDesistir: 3,
    });
    outro.observar(SHELL);
    vi.advanceTimersByTime(1000);
    expect(desistencias).toEqual([]);
    vi.advanceTimersByTime(1000);
    expect(desistencias).toEqual([SHELL]);
    expect(outro.quantos).toBe(0);
  });

  it('pararTudo esquece todos', () => {
    consoles.set(200, [VIGIA, 200]);
    observador.observar(SHELL);
    observador.observar(200);
    observador.pararTudo();
    expect(observador.quantos).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('ObservadorDeDescendentes: aoConsole', () => {
  it('avisa o conjunto de PIDs além do shell e do vigia só quando ele muda (inclusive para vazio)', () => {
    vi.useFakeTimers();
    const consoles = new Map<number, number[]>([[SHELL, [VIGIA, SHELL]]]);
    const conjuntos: number[][] = [];
    const observador = new ObservadorDeDescendentes({
      listar: (pid) => consoles.get(pid) ?? [],
      avisar: () => undefined,
      aoConsole: (_pid, pids) => conjuntos.push(pids),
      pidProprio: VIGIA,
      intervaloMs: 1000,
    });
    observador.observar(SHELL);
    vi.advanceTimersByTime(2000);
    expect(conjuntos).toEqual([]);
    consoles.set(SHELL, [SHELL, 900, VIGIA, 555]);
    vi.advanceTimersByTime(3000);
    consoles.set(SHELL, [555, VIGIA, SHELL, 900]);
    vi.advanceTimersByTime(2000);
    consoles.set(SHELL, [VIGIA, SHELL]);
    vi.advanceTimersByTime(1000);
    observador.pararTudo();
    vi.useRealTimers();
    expect(conjuntos).toEqual([[555, 900], []]);
  });
});

describe('ControleDeObservacao (mensagens observar/desobservar do vigia)', () => {
  type Evento = EventoDoVigia;
  let eventos: Evento[];
  let consoles: Map<number, number[] | 'falha'>;
  let conferencias: Map<number, (ok: boolean) => void>;
  let criacoes: number;
  let fotografias: { pids: number[]; resolver: (lista: { pid: number; criado: number }[] | undefined) => void }[];
  let controle: ControleDeObservacao;

  function criar(semBinario = false): ControleDeObservacao {
    return new ControleDeObservacao({
      conferir: (pid) => new Promise<boolean>((resolver) => conferencias.set(pid, resolver)),
      criarObservador: (opcoes: Pick<OpcoesDoObservador, 'avisar' | 'aoDesistir' | 'aoConsole'>) => {
        criacoes++;
        if (semBinario) return null;
        return new ObservadorDeDescendentes({
          ...opcoes,
          listar: (pid) => {
            const lista = consoles.get(pid);
            if (lista === undefined || lista === 'falha') throw new Error('AttachConsole failed');
            return lista;
          },
          pidProprio: VIGIA,
          falhasParaDesistir: 3,
        });
      },
      avisar: (evento) => eventos.push(evento),
      criados: (pids) => {
        const resposta = new Promise<{ pid: number; criado: number }[] | undefined>((resolver) => fotografias.push({ pids, resolver }));
        return resposta;
      },
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    eventos = [];
    consoles = new Map([[SHELL, [VIGIA, SHELL]]]);
    conferencias = new Map();
    criacoes = 0;
    fotografias = [];
    controle = criar();
  });

  afterEach(() => {
    controle.pararTudo();
    vi.useRealTimers();
  });

  async function comShellObservado(): Promise<void> {
    const pedido = controle.observar(SHELL);
    conferencias.get(SHELL)!(true);
    await pedido;
  }

  it('o vigia manda processos com criado só quando a lista muda', async () => {
    await comShellObservado();
    consoles.set(SHELL, [VIGIA, SHELL, 555]);
    vi.advanceTimersByTime(4000);
    expect(fotografias.map((f) => f.pids)).toEqual([[555]]);
    fotografias[0]!.resolver([{ pid: 555, criado: 10 }]);
    await vi.advanceTimersByTimeAsync(3000);
    expect(eventos.filter((e) => e.t === 'console')).toEqual([{ t: 'console', pid: SHELL, processos: [{ pid: 555, criado: 10 }] }]);
    expect(fotografias).toHaveLength(1);
  });

  it('fotografia que falha é repetida no tique seguinte, mesmo com a lista estável', async () => {
    await comShellObservado();
    consoles.set(SHELL, [VIGIA, SHELL, 555]);
    vi.advanceTimersByTime(1000);
    await vi.advanceTimersByTimeAsync(300);
    expect(fotografias).toHaveLength(1);
    fotografias[0]!.resolver(undefined);
    await vi.advanceTimersByTimeAsync(1100);
    expect(fotografias).toHaveLength(2);
    expect(eventos.filter((e) => e.t === 'console')).toEqual([]);
    fotografias[1]!.resolver([{ pid: 555, criado: 10 }]);
    await vi.advanceTimersByTimeAsync(10);
    expect(eventos.filter((e) => e.t === 'console')).toEqual([{ t: 'console', pid: SHELL, processos: [{ pid: 555, criado: 10 }] }]);
  });

  it('muitos shells mudando juntos: uma fotografia só, e no máximo uma por segundo', async () => {
    const shells = Array.from({ length: 10 }, (_, i) => 200 + i);
    const pedidos = shells.map((pid) => {
      consoles.set(pid, [VIGIA, pid]);
      return controle.observar(pid);
    });
    shells.forEach((pid) => conferencias.get(pid)!(true));
    await Promise.all(pedidos);
    shells.forEach((pid) => consoles.set(pid, [VIGIA, pid, 900 + pid]));
    vi.advanceTimersByTime(1000);
    await vi.advanceTimersByTimeAsync(250);
    expect(fotografias).toHaveLength(1);
    expect([...fotografias[0]!.pids].sort()).toEqual(shells.map((pid) => 900 + pid).sort());
    fotografias[0]!.resolver(shells.map((pid) => ({ pid: 900 + pid, criado: pid })));
    await vi.advanceTimersByTimeAsync(10);
    expect(eventos.filter((e) => e.t === 'console')).toHaveLength(10);
    // Nova mudança detectada em 2000 ms: a fotografia só sai um segundo cheio depois da anterior (em 2200 ms).
    consoles.set(200, [VIGIA, 200, 901, 902]);
    await vi.advanceTimersByTimeAsync(800);
    expect(fotografias).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(300);
    expect(fotografias).toHaveLength(2);
  });

  it('observar só começa depois de a data do shell ser conferida', async () => {
    const pedido = controle.observar(SHELL);
    expect(eventos).toEqual([]);
    conferencias.get(SHELL)!(true);
    await pedido;
    expect(eventos).toEqual([{ t: 'em-execucao', pid: SHELL, valor: false }]);
  });

  it('shell sem data conferida (PID solto ou reaproveitado) não é observado, e o supervisor é avisado', async () => {
    const pedido = controle.observar(SHELL);
    conferencias.get(SHELL)!(false);
    await pedido;
    expect(eventos).toEqual([{ t: 'observacao-parou', pid: SHELL, motivo: 'nao-conferido' }]);
    expect(criacoes).toBe(0);
    expect(controle.pedidosEmVigor).toBe(0);
  });

  it('desobservar durante a conferência cancela o pedido e confirma na hora', async () => {
    const pedido = controle.observar(SHELL);
    controle.desobservar(SHELL, true);
    expect(eventos).toEqual([{ t: 'desobservado', pid: SHELL }]);
    conferencias.get(SHELL)!(true);
    await pedido;
    vi.advanceTimersByTime(3000);
    expect(eventos).toEqual([{ t: 'desobservado', pid: SHELL }]);
  });

  it('desobservar de PID nunca observado também confirma (o supervisor nunca fica esperando à toa)', () => {
    controle.desobservar(4242, true);
    expect(eventos).toEqual([{ t: 'desobservado', pid: 4242 }]);
  });

  it('depois de desobservar confirmado, aquele console não é mais consultado', async () => {
    const pedido = controle.observar(SHELL);
    conferencias.get(SHELL)!(true);
    await pedido;
    consoles.set(SHELL, [VIGIA, 555, SHELL]);
    controle.desobservar(SHELL, true);
    vi.advanceTimersByTime(3000);
    expect(eventos).toEqual([
      { t: 'em-execucao', pid: SHELL, valor: false },
      { t: 'desobservado', pid: SHELL },
    ]);
  });

  it('remover (sem resposta) para de observar sem confirmar', async () => {
    const pedido = controle.observar(SHELL);
    conferencias.get(SHELL)!(true);
    await pedido;
    controle.desobservar(SHELL, false);
    vi.advanceTimersByTime(3000);
    expect(eventos).toEqual([{ t: 'em-execucao', pid: SHELL, valor: false }]);
  });

  it('o observador que desiste avisa observacao-parou e esquece o pedido', async () => {
    const pedido = controle.observar(SHELL);
    conferencias.get(SHELL)!(true);
    await pedido;
    consoles.set(SHELL, 'falha');
    vi.advanceTimersByTime(3000);
    expect(eventos.at(-1)).toEqual({ t: 'observacao-parou', pid: SHELL, motivo: 'consulta-falhou' });
    expect(controle.pedidosEmVigor).toBe(0);
  });

  it('sem o binário da lista do console: falha registrada uma vez e observacao-parou para cada pedido', async () => {
    controle = criar(true);
    const primeiro = controle.observar(SHELL);
    conferencias.get(SHELL)!(true);
    await primeiro;
    const segundo = controle.observar(200);
    conferencias.get(200)!(true);
    await segundo;
    expect(criacoes).toBe(1);
    expect(eventos).toEqual([
      { t: 'falha', motivo: 'lista do console indisponível', alvo: 'observar' },
      { t: 'observacao-parou', pid: SHELL, motivo: 'lista-indisponivel' },
      { t: 'observacao-parou', pid: 200, motivo: 'lista-indisponivel' },
    ]);
    expect(controle.pedidosEmVigor).toBe(0);
  });

  it('pararTudo cancela pedidos pendentes e para as consultas', async () => {
    const pedido = controle.observar(SHELL);
    controle.pararTudo();
    conferencias.get(SHELL)!(true);
    await pedido;
    vi.advanceTimersByTime(3000);
    expect(eventos).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('desobservar durante uma conferência que depois dá false não avisa observacao-parou', async () => {
    const pedido = controle.observar(SHELL);
    controle.desobservar(SHELL, true);
    conferencias.get(SHELL)!(false);
    await pedido;
    expect(eventos).toEqual([{ t: 'desobservado', pid: SHELL }]);
    expect(criacoes).toBe(0);
  });

  it('pararTudo durante uma conferência que depois dá false não avisa nada', async () => {
    const pedido = controle.observar(SHELL);
    controle.pararTudo();
    conferencias.get(SHELL)!(false);
    await pedido;
    expect(eventos).toEqual([]);
    expect(controle.pedidosEmVigor).toBe(0);
  });
});
