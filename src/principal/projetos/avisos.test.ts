import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DURACAO_DO_AVISO_MS } from '../../compartilhado/projetos/visao';
import type { Aviso } from '../../compartilhado/projetos/visao';
import { LIMITE_DE_AVISOS, ListaDeAvisos } from './avisos';

// Lista de avisos do principal (I-6, D-120): os ativos, inclusive os dados antes de a interface carregar. Relógio falso.

describe('ListaDeAvisos', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('acrescentar dá um id único a cada aviso, guarda na ordem e avisa quem ouve', () => {
    const lista = new ListaDeAvisos();
    const novos: Aviso[] = [];
    lista.aoNovo((aviso) => novos.push(aviso));
    const a = lista.acrescentar({ nivel: 'erro', texto: 'primeiro' });
    const b = lista.acrescentar({ nivel: 'erro', texto: 'primeiro' });
    expect(a.id).not.toBe(b.id);
    expect(lista.listar()).toEqual([a, b]);
    expect(novos).toEqual([a, b]);
  });

  it('erro continua na lista depois de 60 s', () => {
    const lista = new ListaDeAvisos();
    const erro = lista.acrescentar({ nivel: 'erro', texto: 'fica' });
    vi.advanceTimersByTime(60_000);
    expect(lista.listar()).toEqual([erro]);
  });

  it('aviso sai da lista aos 8 s (não antes)', () => {
    expect(DURACAO_DO_AVISO_MS).toBe(8_000);
    const lista = new ListaDeAvisos();
    const aviso = lista.acrescentar({ nivel: 'aviso', texto: 'passa' });
    vi.advanceTimersByTime(7_999);
    expect(lista.listar()).toEqual([aviso]);
    vi.advanceTimersByTime(1);
    expect(lista.listar()).toEqual([]);
  });

  it('dispensar tira só aquele; id desconhecido não muda nada', () => {
    const lista = new ListaDeAvisos();
    const a = lista.acrescentar({ nivel: 'erro', texto: 'a' });
    const b = lista.acrescentar({ nivel: 'aviso', texto: 'b' });
    const c = lista.acrescentar({ nivel: 'erro', texto: 'c' });
    lista.dispensar(b.id);
    expect(lista.listar()).toEqual([a, c]);
    lista.dispensar('nao-existe');
    expect(lista.listar()).toEqual([a, c]);
    // O prazo do dispensado não volta a mexer na lista.
    vi.advanceTimersByTime(10_000);
    expect(lista.listar()).toEqual([a, c]);
  });

  it('listar devolve uma cópia: mexer nela não muda a lista', () => {
    const lista = new ListaDeAvisos();
    lista.acrescentar({ nivel: 'erro', texto: 'a' });
    lista.listar().pop();
    expect(lista.listar()).toHaveLength(1);
  });

  it(`passou de ${LIMITE_DE_AVISOS} avisos ativos, o mais antigo sai`, () => {
    const lista = new ListaDeAvisos();
    const primeiro = lista.acrescentar({ nivel: 'erro', texto: 'primeiro' });
    for (let i = 0; i < LIMITE_DE_AVISOS; i++) lista.acrescentar({ nivel: 'erro', texto: `erro ${i}` });
    const ativos = lista.listar();
    expect(ativos).toHaveLength(LIMITE_DE_AVISOS);
    expect(ativos.map((a) => a.id)).not.toContain(primeiro.id);
  });

  it('ouvinte que lança não impede os outros nem a lista', () => {
    const lista = new ListaDeAvisos();
    const recebidos: string[] = [];
    lista.aoNovo(() => {
      throw new Error('falhou');
    });
    lista.aoNovo((aviso) => recebidos.push(aviso.texto));
    lista.acrescentar({ nivel: 'erro', texto: 'x' });
    expect(recebidos).toEqual(['x']);
    expect(lista.listar()).toHaveLength(1);
  });

  it('encerrar limpa os prazos', () => {
    const lista = new ListaDeAvisos();
    lista.acrescentar({ nivel: 'aviso', texto: 'passa' });
    lista.encerrar();
    expect(vi.getTimerCount()).toBe(0);
  });
});
