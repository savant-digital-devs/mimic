import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MudancaNaArvore } from '../../compartilhado/arvore/contrato';
import type { Relogio } from '../projetos/sonda';
import { criarAgrupador, type OpcoesDoAgrupador } from './agrupador';

// Relógio falso do Vitest, injetado: nada espera tempo real.
const relogio: Relogio = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as ReturnType<typeof setTimeout>),
};

function montar(opcoes: Partial<OpcoesDoAgrupador> = {}) {
  const emitidas: Array<{ em: number; mudanca: MudancaNaArvore }> = [];
  const inicio = Date.now();
  const agrupador = criarAgrupador({ relogio, emitir: (mudanca) => emitidas.push({ em: Date.now() - inicio, mudanca }), ...opcoes });
  return { agrupador, emitidas };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('CA-02.3: agrupador de pastas sujas', () => {
  it('eventos a 0, 100 e 200 ms emitem uma vez aos 300 ms, um evento só emite aos 150 ms, 257 pastas viram todas, pasta repetida sai uma vez e descartar impede a emissão', () => {
    // 0, 100 e 200 ms: a janela de 150 ms seria empurrada até 350 ms, mas o teto de 300 ms desde a abertura ganha.
    const continuo = montar();
    continuo.agrupador.acrescentar(['a']);
    vi.advanceTimersByTime(100);
    continuo.agrupador.acrescentar(['b']);
    vi.advanceTimersByTime(100);
    continuo.agrupador.acrescentar(['a', 'c']);
    vi.advanceTimersByTime(99);
    expect(continuo.emitidas).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(continuo.emitidas).toEqual([{ em: 300, mudanca: { tipo: 'pastas', pastas: ['a', 'b', 'c'] } }]);
    vi.advanceTimersByTime(1000);
    expect(continuo.emitidas).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);

    // Um evento só: 150 ms depois.
    const unico = montar();
    unico.agrupador.acrescentar(['src']);
    vi.advanceTimersByTime(149);
    expect(unico.emitidas).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(unico.emitidas).toEqual([{ em: 150, mudanca: { tipo: 'pastas', pastas: ['src'] } }]);
    expect(vi.getTimerCount()).toBe(0);

    // 257 pastas numa janela: todas.
    const muitas = montar();
    muitas.agrupador.acrescentar(Array.from({ length: 200 }, (_, i) => `p${i}`));
    muitas.agrupador.acrescentar(Array.from({ length: 57 }, (_, i) => `q${i}`));
    vi.advanceTimersByTime(150);
    expect(muitas.emitidas.map((e) => e.mudanca)).toEqual([{ tipo: 'todas' }]);

    // 256 ainda vão como pastas.
    const limite = montar();
    limite.agrupador.acrescentar(Array.from({ length: 256 }, (_, i) => `p${i}`));
    vi.advanceTimersByTime(150);
    const [primeira] = limite.emitidas;
    expect(primeira?.mudanca.tipo).toBe('pastas');
    expect(primeira?.mudanca.tipo === 'pastas' ? primeira.mudanca.pastas : []).toHaveLength(256);

    // Pasta repetida sai uma vez.
    const repetida = montar();
    repetida.agrupador.acrescentar(['src', 'src', '']);
    repetida.agrupador.acrescentar(['src']);
    vi.advanceTimersByTime(150);
    expect(repetida.emitidas.map((e) => e.mudanca)).toEqual([{ tipo: 'pastas', pastas: ['src', ''] }]);

    // descartar impede a emissão e não deixa relógio armado.
    const descartado = montar();
    descartado.agrupador.acrescentar(['src']);
    vi.advanceTimersByTime(100);
    descartado.agrupador.descartar();
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(1000);
    expect(descartado.emitidas).toEqual([]);
  });

  it('depois de emitir, a próxima pasta abre uma janela nova, com teto contado dela', () => {
    const { agrupador, emitidas } = montar();
    agrupador.acrescentar(['a']);
    vi.advanceTimersByTime(150);
    agrupador.acrescentar(['b']);
    vi.advanceTimersByTime(140);
    agrupador.acrescentar(['c']);
    vi.advanceTimersByTime(140);
    agrupador.acrescentar(['d']);
    vi.advanceTimersByTime(19);
    expect(emitidas).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(emitidas.map((e) => [e.em, e.mudanca])).toEqual([
      [150, { tipo: 'pastas', pastas: ['a'] }],
      [450, { tipo: 'pastas', pastas: ['b', 'c', 'd'] }],
    ]);
  });

  it('todas() emite na hora e cobre o que estava na janela; lista vazia não abre janela', () => {
    const { agrupador, emitidas } = montar();
    agrupador.acrescentar([]);
    expect(vi.getTimerCount()).toBe(0);
    agrupador.acrescentar(['a']);
    agrupador.todas();
    expect(emitidas.map((e) => e.mudanca)).toEqual([{ tipo: 'todas' }]);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(1000);
    expect(emitidas).toHaveLength(1);
  });

  it('a janela que transbordou ignora as pastas seguintes e emite todas uma vez só', () => {
    const { agrupador, emitidas } = montar({ limite: 2 });
    agrupador.acrescentar(['a', 'b', 'c']);
    agrupador.acrescentar(['d']);
    vi.advanceTimersByTime(300);
    expect(emitidas.map((e) => e.mudanca)).toEqual([{ tipo: 'todas' }]);
  });

  it('janela e teto configuráveis', () => {
    const { agrupador, emitidas } = montar({ janelaMs: 10, maximoMs: 25 });
    agrupador.acrescentar(['a']);
    vi.advanceTimersByTime(8);
    agrupador.acrescentar(['b']);
    vi.advanceTimersByTime(8);
    agrupador.acrescentar(['c']);
    vi.advanceTimersByTime(8);
    expect(emitidas).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(emitidas).toEqual([{ em: 25, mudanca: { tipo: 'pastas', pastas: ['a', 'b', 'c'] } }]);
  });
});
