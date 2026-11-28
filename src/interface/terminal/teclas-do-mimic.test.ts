import { describe, expect, it } from 'vitest';
import { teclaDoMimic } from './teclas-do-mimic';

// R-05.14: com o foco no terminal, o Mimic captura só a sua lista de atalhos; o resto vai para o programa. A captura aqui
// só impede o xterm de mandar a tecla ao programa: quem executa o atalho é o registro da janela (D-121).

const tecla = (code: string, modificadores: { ctrl?: boolean; shift?: boolean; alt?: boolean; altGr?: boolean } = {}) => ({
  code,
  ctrlKey: modificadores.ctrl ?? false,
  shiftKey: modificadores.shift ?? false,
  altKey: modificadores.alt ?? false,
  metaKey: false,
  getModifierState: (m: string) => m === 'AltGraph' && (modificadores.altGr ?? false),
});

describe('teclas que o Mimic toma do terminal (R-05.14)', () => {
  it('F6, Shift+F6, Ctrl+Shift+E, B, J, F, Ctrl+\' e Ctrl+1 a 9 são do Mimic', () => {
    expect(teclaDoMimic(tecla('F6'))).toBe(true);
    expect(teclaDoMimic(tecla('F6', { shift: true }))).toBe(true);
    for (const letra of ['KeyE', 'KeyB', 'KeyJ', 'KeyF']) expect(teclaDoMimic(tecla(letra, { ctrl: true, shift: true })), letra).toBe(true);
    expect(teclaDoMimic(tecla('Quote', { ctrl: true }))).toBe(true);
    for (let n = 1; n <= 9; n++) expect(teclaDoMimic(tecla(`Digit${n}`, { ctrl: true })), `Ctrl+${n}`).toBe(true);
  });

  it('o resto vai para o programa: Ctrl+O, Ctrl+P, Ctrl+E sem Shift, Ctrl+0, letras, Shift+Tab e Esc', () => {
    for (const [code, mods] of [
      ['KeyO', { ctrl: true }],
      ['KeyP', { ctrl: true }],
      ['KeyE', { ctrl: true }],
      ['KeyF', { ctrl: true }],
      ['KeyF', { shift: true }],
      ['Digit0', { ctrl: true }],
      ['KeyA', {}],
      ['Tab', { shift: true }],
      ['Escape', {}],
      ['F5', {}],
    ] as const) {
      expect(teclaDoMimic(tecla(code, mods)), code).toBe(false);
    }
  });

  it('com Alt ou AltGr nada é do Mimic (R-06.7): AltGr+1 tem de chegar ao programa', () => {
    expect(teclaDoMimic(tecla('Digit1', { ctrl: true, alt: true }))).toBe(false);
    expect(teclaDoMimic(tecla('Digit1', { ctrl: true, altGr: true }))).toBe(false);
    expect(teclaDoMimic(tecla('F6', { alt: true }))).toBe(false);
  });
});

describe('F-17 (R-17.4, R-05.14 alterada): o seletor de projetos com o foco no terminal', () => {
  it('Ctrl+Shift+O é do Mimic; Ctrl+O continua do programa', () => {
    expect(teclaDoMimic(tecla('KeyO', { ctrl: true, shift: true }))).toBe(true);
    expect(teclaDoMimic(tecla('KeyO', { ctrl: true }))).toBe(false);
    expect(teclaDoMimic(tecla('KeyO', { ctrl: true, shift: true, altGr: true }))).toBe(false);
  });
});
