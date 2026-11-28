// R-05.14 (D-060): com o foco no terminal, o Mimic captura só a lista dele; todo o resto vai para o programa, inclusive
// Ctrl+O, Ctrl+P, Ctrl+S, Ctrl+W, Ctrl+F, Ctrl+Tab, Shift+Tab, Esc e Ctrl+0. Para as teclas da lista o xterm recebe
// `false`: não as manda ao programa nem impede o padrão, então elas chegam ao registro de atalhos da janela (D-121). Copiar
// e colar são tratados pela própria sessão do terminal, que conhece a seleção; Shift+Enter vira nova linha para o programa.

/** O que é lido do evento de teclado (um `KeyboardEvent` serve). */
export type TeclaLida = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey' | 'getModifierState'>;

/**
 * O que o Mimic faz com a tecla: `copiar` e `colar` (a sessão executa), `nova-linha` (Shift+Enter: a sessão envia a quebra ao
 * programa), `atalho` (sobe para o registro de atalhos da janela) ou `null` (a tecla é do programa).
 */
export type AcaoDaTecla = 'copiar' | 'colar' | 'nova-linha' | 'atalho' | null;

/**
 * Ctrl+Shift+<letra> que são atalhos da janela: árvore (E, B), Dividir (J), painel de contexto (K), fechar o terminal (W),
 * pesquisa global (F) e o seletor de projetos (O, F-17, R-17.4).
 */
const COM_CTRL_E_SHIFT = new Set(['KeyE', 'KeyB', 'KeyJ', 'KeyK', 'KeyW', 'KeyF', 'KeyO', 'Quote']);
/** Só com Ctrl: alternar editor e terminal, abas de terminal anterior e próxima, configurações. */
const SO_COM_CTRL = new Set(['Quote', 'PageUp', 'PageDown', 'Comma']);

export function acaoDaTecla(evento: TeclaLida, haSelecao: boolean): AcaoDaTecla {
  // Com Alt ou AltGr nada é atalho (R-06.7): AltGr+1 tem de produzir o caractere no programa.
  if (evento.altKey || evento.metaKey || evento.getModifierState('AltGraph')) return null;
  const { code, ctrlKey: ctrl, shiftKey: shift } = evento;
  if (code === 'F6') return ctrl ? null : 'atalho';
  if (!ctrl) return shift && (code === 'Enter' || code === 'NumpadEnter') ? 'nova-linha' : null;
  if (shift) {
    // Ctrl+Shift+C copia (sem seleção não faz nada, mas não vai ao programa); Ctrl+Shift+V cola.
    if (code === 'KeyC') return 'copiar';
    if (code === 'KeyV') return 'colar';
    return COM_CTRL_E_SHIFT.has(code) ? 'atalho' : null;
  }
  // Ctrl+C só é do Mimic com seleção; sem ela, interrompe o programa (R-05.6).
  if (code === 'KeyC') return haSelecao ? 'copiar' : null;
  if (code === 'KeyV') return 'colar';
  return SO_COM_CTRL.has(code) || /^Digit[1-9]$/.test(code) ? 'atalho' : null;
}

/** A tecla é do Mimic (qualquer ação), e não do programa. Sem seleção: Ctrl+C não conta. */
export function teclaDoMimic(evento: TeclaLida, haSelecao = false): boolean {
  return acaoDaTecla(evento, haSelecao) !== null;
}
