import { describe, expect, it, vi } from 'vitest';
import { criarRegistroDeAtalhos, type EventoDeTecla } from '../atalhos/atalhos';
import { registrarAtalhosDosProjetos } from './atalhos-dos-projetos';

// Plano 03, tarefa 11 (R-06.7, R-06.8, CA-01.12, auditoria I11 e M8): Ctrl+1 a Ctrl+9 ativam o projeto pela posição na
// barra, contando os indisponíveis; nunca com Alt ou AltGr (que no Windows chega como Ctrl+Alt).

function tecla(code: string, extra: Partial<EventoDeTecla> & { altGraph?: boolean } = {}): EventoDeTecla {
  const { altGraph = false, ...resto } = extra;
  return {
    code,
    key: code.replace('Digit', ''),
    ctrlKey: true,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    defaultPrevented: false,
    getModifierState: (modificador: string) => modificador === 'AltGraph' && altGraph,
    ...resto,
  };
}

function montar(quantos: number) {
  const registro = criarRegistroDeAtalhos();
  const ativar = vi.fn<(posicao: number) => void>();
  const desfazer = registrarAtalhosDosProjetos(registro.registrarAtalho, quantos, ativar);
  return { registro, ativar, desfazer };
}

describe('registrarAtalhosDosProjetos', () => {
  it('Ctrl+2 ativa o segundo e Ctrl+9 o nono (M8), em qualquer região', () => {
    const { registro, ativar } = montar(9);
    expect(registro.tratarTecla(tecla('Digit2'), null)).toBe(true);
    expect(ativar).toHaveBeenLastCalledWith(1);
    expect(registro.tratarTecla(tecla('Digit9'), 'terminal')).toBe(true);
    expect(ativar).toHaveBeenLastCalledWith(8);
    expect(registro.tratarTecla(tecla('Digit1'), 'barra-de-projetos')).toBe(true);
    expect(ativar).toHaveBeenLastCalledWith(0);
  });

  it('Ctrl+Alt+2 (como o AltGr chega) e AltGraph não ativam nada (I11)', () => {
    const { registro, ativar } = montar(3);
    expect(registro.tratarTecla(tecla('Digit2', { altKey: true }), null)).toBe(false);
    expect(registro.tratarTecla(tecla('Digit2', { altKey: true }), 'barra-de-projetos')).toBe(false);
    expect(registro.tratarTecla(tecla('Digit2', { altGraph: true }), null)).toBe(false);
    expect(registro.tratarTecla(tecla('Digit2', { ctrlKey: false, altGraph: true }), null)).toBe(false);
    expect(ativar).not.toHaveBeenCalled();
  });

  it('sem Ctrl, com Shift, Meta ou tecla já tratada, não ativa', () => {
    const { registro, ativar } = montar(3);
    expect(registro.tratarTecla(tecla('Digit2', { ctrlKey: false }), null)).toBe(false);
    expect(registro.tratarTecla(tecla('Digit2', { shiftKey: true }), null)).toBe(false);
    expect(registro.tratarTecla(tecla('Digit2', { metaKey: true }), null)).toBe(false);
    expect(registro.tratarTecla(tecla('Digit2', { defaultPrevented: true }), null)).toBe(false);
    expect(registro.tratarTecla(tecla('Numpad2'), null)).toBe(false);
    expect(ativar).not.toHaveBeenCalled();
  });

  it('posição sem projeto não é atalho (a tecla segue para quem tiver o foco)', () => {
    const { registro, ativar } = montar(3);
    expect(registro.tratarTecla(tecla('Digit3'), null)).toBe(true);
    expect(registro.tratarTecla(tecla('Digit4'), null)).toBe(false);
    expect(montar(0).registro.tratarTecla(tecla('Digit1'), null)).toBe(false);
    expect(ativar).toHaveBeenCalledTimes(1);
  });

  it('do décimo em diante não há atalho; Ctrl+0 não é atalho de projeto', () => {
    const { registro, ativar } = montar(12);
    expect(registro.tratarTecla(tecla('Digit0'), null)).toBe(false);
    for (let i = 1; i <= 9; i++) expect(registro.tratarTecla(tecla(`Digit${i}`), null)).toBe(true);
    expect(ativar.mock.calls.map(([p]) => p)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('a função devolvida desfaz todos os registros', () => {
    const { registro, ativar, desfazer } = montar(9);
    desfazer();
    for (let i = 1; i <= 9; i++) expect(registro.tratarTecla(tecla(`Digit${i}`), null)).toBe(false);
    expect(ativar).not.toHaveBeenCalled();
  });
});
