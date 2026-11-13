// R-05.14: com o foco no terminal, o Mimic captura só a lista dele; todo o resto vai para o programa. Esta é a parte da lista
// que já tem atalho registrado (F6, Shift+F6, Ctrl+Shift+E, B e J, Ctrl+' e Ctrl+1 a 9); as demais entram com a fatia dona
// (05: terminais e área de transferência; 07: Ctrl+vírgula; 11: Ctrl+Shift+K). O xterm recebe `false` para essas teclas e
// não as manda ao programa nem impede o padrão, então elas chegam ao registro de atalhos da janela (D-121).

/** O que é lido do evento de teclado (um `KeyboardEvent` serve). */
export type TeclaLida = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey' | 'getModifierState'>;

const COM_CTRL_E_SHIFT = new Set(['KeyE', 'KeyB', 'KeyJ']);

export function teclaDoMimic(evento: TeclaLida): boolean {
  // Com Alt ou AltGr nada é atalho (R-06.7): AltGr+1 tem de produzir o caractere no programa.
  if (evento.altKey || evento.metaKey || evento.getModifierState('AltGraph')) return false;
  const { code, ctrlKey: ctrl, shiftKey: shift } = evento;
  if (code === 'F6') return !ctrl;
  if (ctrl && shift) return COM_CTRL_E_SHIFT.has(code);
  if (ctrl) return code === 'Quote' || /^Digit[1-9]$/.test(code);
  return false;
}
