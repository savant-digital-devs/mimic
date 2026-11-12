import { describe, expect, it, vi } from 'vitest';
import { criarRegistroDeAtalhos, type EventoDeTecla } from './atalhos';

/** Evento de teclado mínimo: só o que `tratarTecla` lê. `AltGraph` vem de `getModifierState`, como no navegador. */
function tecla(codigo: string, opcoes: Partial<Omit<EventoDeTecla, 'getModifierState'>> & { altGr?: boolean } = {}): EventoDeTecla {
  const { altGr = false, ...resto } = opcoes;
  return {
    code: codigo,
    key: resto.key ?? codigo,
    ctrlKey: resto.ctrlKey ?? false,
    altKey: resto.altKey ?? false,
    shiftKey: resto.shiftKey ?? false,
    metaKey: resto.metaKey ?? false,
    defaultPrevented: resto.defaultPrevented ?? false,
    getModifierState: (modificador: string) => modificador === 'AltGraph' && altGr,
  };
}

describe('atalhos (R-06.7, R-06.8)', () => {
  it('Ctrl+O global dispara e devolve verdadeiro', () => {
    const { registrarAtalho, tratarTecla } = criarRegistroDeAtalhos();
    const acao = vi.fn();
    registrarAtalho({ codigo: 'KeyO', ctrl: true, contexto: 'global', acao });
    expect(tratarTecla(tecla('KeyO', { ctrlKey: true, key: 'o' }), null)).toBe(true);
    expect(acao).toHaveBeenCalledTimes(1);
  });

  it('Ctrl+Alt+O (ctrlKey e altKey) não dispara', () => {
    const { registrarAtalho, tratarTecla } = criarRegistroDeAtalhos();
    const acao = vi.fn();
    registrarAtalho({ codigo: 'KeyO', ctrl: true, contexto: 'global', acao });
    expect(tratarTecla(tecla('KeyO', { ctrlKey: true, altKey: true }), null)).toBe(false);
    expect(acao).not.toHaveBeenCalled();
  });

  it('com getModifierState("AltGraph") verdadeiro não dispara, mesmo sem altKey', () => {
    const { registrarAtalho, tratarTecla } = criarRegistroDeAtalhos();
    const acao = vi.fn();
    registrarAtalho({ codigo: 'Digit2', ctrl: true, contexto: 'global', acao });
    expect(tratarTecla(tecla('Digit2', { ctrlKey: true, altGr: true, key: '²' }), 'barra-de-projetos')).toBe(false);
    expect(acao).not.toHaveBeenCalled();
  });

  it('Ctrl+Digit1 dispara a posição 1 também com key "!" (vale a posição física, KeyboardEvent.code)', () => {
    const { registrarAtalho, tratarTecla } = criarRegistroDeAtalhos();
    const posicao1 = vi.fn();
    const posicao2 = vi.fn();
    registrarAtalho({ codigo: 'Digit1', ctrl: true, contexto: 'global', acao: posicao1 });
    registrarAtalho({ codigo: 'Digit2', ctrl: true, contexto: 'global', acao: posicao2 });
    expect(tratarTecla(tecla('Digit1', { ctrlKey: true, key: '!' }), null)).toBe(true);
    expect(posicao1).toHaveBeenCalledTimes(1);
    expect(posicao2).not.toHaveBeenCalled();
  });

  it('atalho de contexto "arvore" só dispara com a região atual "arvore"', () => {
    const { registrarAtalho, tratarTecla } = criarRegistroDeAtalhos();
    const acao = vi.fn();
    registrarAtalho({ codigo: 'F2', contexto: 'arvore', acao });
    expect(tratarTecla(tecla('F2'), 'editor')).toBe(false);
    expect(tratarTecla(tecla('F2'), null)).toBe(false);
    expect(acao).not.toHaveBeenCalled();
    expect(tratarTecla(tecla('F2'), 'arvore')).toBe(true);
    expect(acao).toHaveBeenCalledTimes(1);
  });

  it('o atalho da região tem precedência sobre o global de mesma tecla', () => {
    const { registrarAtalho, tratarTecla } = criarRegistroDeAtalhos();
    const global = vi.fn();
    const daArvore = vi.fn();
    registrarAtalho({ codigo: 'KeyE', ctrl: true, shift: true, contexto: 'global', acao: global });
    registrarAtalho({ codigo: 'KeyE', ctrl: true, shift: true, contexto: 'arvore', acao: daArvore });
    tratarTecla(tecla('KeyE', { ctrlKey: true, shiftKey: true }), 'arvore');
    expect(daArvore).toHaveBeenCalledTimes(1);
    expect(global).not.toHaveBeenCalled();
  });

  it('Ctrl e Shift precisam bater exatamente: Ctrl+Shift+O não é Ctrl+O, O sozinho não é Ctrl+O', () => {
    const { registrarAtalho, tratarTecla } = criarRegistroDeAtalhos();
    const acao = vi.fn();
    registrarAtalho({ codigo: 'KeyO', ctrl: true, contexto: 'global', acao });
    expect(tratarTecla(tecla('KeyO', { ctrlKey: true, shiftKey: true }), null)).toBe(false);
    expect(tratarTecla(tecla('KeyO'), null)).toBe(false);
    expect(tratarTecla(tecla('KeyO', { ctrlKey: true, metaKey: true }), null)).toBe(false);
    expect(acao).not.toHaveBeenCalled();
  });

  it('evento já tratado por outro (defaultPrevented, como o xterm faz) não dispara', () => {
    const { registrarAtalho, tratarTecla } = criarRegistroDeAtalhos();
    const acao = vi.fn();
    registrarAtalho({ codigo: 'KeyO', ctrl: true, contexto: 'global', acao });
    expect(tratarTecla(tecla('KeyO', { ctrlKey: true, defaultPrevented: true }), null)).toBe(false);
    expect(acao).not.toHaveBeenCalled();
  });

  it('a função devolvida por registrarAtalho desfaz o registro', () => {
    const { registrarAtalho, tratarTecla } = criarRegistroDeAtalhos();
    const acao = vi.fn();
    const desfazer = registrarAtalho({ codigo: 'KeyO', ctrl: true, contexto: 'global', acao });
    desfazer();
    expect(tratarTecla(tecla('KeyO', { ctrlKey: true }), null)).toBe(false);
    expect(acao).not.toHaveBeenCalled();
  });
});
