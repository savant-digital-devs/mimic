// O teclado do menu desenhado e a armadilha de foco do diálogo (plano 03, tarefa 13). Puro: sem DOM, para ser testado sem
// janela; `Menu.tsx` e `Dialogo.tsx` aplicam o resultado.

export type TeclaDoMenu = { tipo: 'mover'; indice: number } | { tipo: 'escolher'; indice: number } | { tipo: 'fechar' };

/**
 * O que a tecla faz no menu (`role="menu"`): setas para cima e para baixo andam dando a volta, Home e End vão às pontas,
 * Enter e Espaço escolhem o item com foco, Esc e Tab fecham (o foco volta à origem). `atual` é o índice do item com foco
 * (-1: o foco está no próprio menu). Outras teclas: `null` (seguem para o resto da janela).
 */
export function teclaDoMenu(tecla: string, atual: number, total: number): TeclaDoMenu | null {
  if (tecla === 'Escape' || tecla === 'Tab') return { tipo: 'fechar' };
  if (total <= 0) return null;
  switch (tecla) {
    case 'ArrowDown':
      return { tipo: 'mover', indice: atual < 0 ? 0 : (atual + 1) % total };
    case 'ArrowUp':
      return { tipo: 'mover', indice: atual < 0 ? total - 1 : (atual - 1 + total) % total };
    case 'Home':
      return { tipo: 'mover', indice: 0 };
    case 'End':
      return { tipo: 'mover', indice: total - 1 };
    case 'Enter':
    case ' ':
      return atual < 0 ? null : { tipo: 'escolher', indice: atual };
    default:
      return null;
  }
}

/**
 * Tab e Shift+Tab presos no diálogo: o índice do focável que deve receber o foco quando a tecla sairia do diálogo (Tab no
 * último, Shift+Tab no primeiro, ou foco fora dos focáveis), ou `null` quando o navegador pode seguir sozinho.
 */
export function proximoNaArmadilha(atual: number, total: number, voltar: boolean): number | null {
  if (total <= 0) return null;
  if (atual < 0) return voltar ? total - 1 : 0;
  if (voltar) return atual === 0 ? total - 1 : null;
  return atual === total - 1 ? 0 : null;
}
