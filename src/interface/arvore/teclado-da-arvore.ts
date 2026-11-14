/** R-02.14: a navegação por teclado da árvore, pura (sem DOM). */
export interface LinhaNavegavel {
  nivel: number;
  expansivel: boolean;
  aberta: boolean;
  /** Índice da linha-mãe; negativo no primeiro nível. */
  indicePai: number;
}

export type AcaoDoTeclado =
  | { tipo: 'focar'; indice: number }
  | { tipo: 'abrir'; indice: number }
  | { tipo: 'fechar'; indice: number }
  | { tipo: 'ativar'; indice: number }
  | { tipo: 'menu'; indice: number };

export interface TeclaDaArvore {
  key: string;
  ctrl: boolean;
  alt: boolean;
  meta: boolean;
  shift: boolean;
}

export function acaoDaTecla(
  tecla: TeclaDaArvore,
  linhas: readonly LinhaNavegavel[],
  atual: number,
  porPagina: number,
): AcaoDoTeclado | null {
  // D-121: com Ctrl, Alt ou Meta (inclui AltGr) a tecla segue para os atalhos da janela.
  if (tecla.ctrl || tecla.alt || tecla.meta) return null;
  const linha = linhas[atual];
  if (linha === undefined) return null;
  const ultima = linhas.length - 1;
  const focar = (indice: number): AcaoDoTeclado | null => {
    const limitado = Math.max(0, Math.min(ultima, indice));
    return limitado === atual ? null : { tipo: 'focar', indice: limitado };
  };
  switch (tecla.key) {
    case 'ArrowDown':
      return focar(atual + 1);
    case 'ArrowUp':
      return focar(atual - 1);
    case 'Home':
      return focar(0);
    case 'End':
      return focar(ultima);
    case 'PageDown':
      return focar(atual + Math.max(1, porPagina));
    case 'PageUp':
      return focar(atual - Math.max(1, porPagina));
    case 'ArrowRight': {
      if (!linha.expansivel) return null;
      if (!linha.aberta) return { tipo: 'abrir', indice: atual };
      const filha = linhas[atual + 1];
      return filha !== undefined && filha.nivel > linha.nivel ? { tipo: 'focar', indice: atual + 1 } : null;
    }
    case 'ArrowLeft': {
      if (linha.expansivel && linha.aberta) return { tipo: 'fechar', indice: atual };
      return linha.indicePai >= 0 && linha.indicePai < linhas.length ? { tipo: 'focar', indice: linha.indicePai } : null;
    }
    case 'Enter':
      if (!linha.expansivel) return { tipo: 'ativar', indice: atual };
      return { tipo: linha.aberta ? 'fechar' : 'abrir', indice: atual };
    case 'ContextMenu':
      return { tipo: 'menu', indice: atual };
    case 'F10':
      return tecla.shift ? { tipo: 'menu', indice: atual } : null;
    default:
      return null;
  }
}
