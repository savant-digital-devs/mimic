import { describe, expect, it } from 'vitest';
import { acaoDaTecla, type LinhaNavegavel, type TeclaDaArvore } from './teclado-da-arvore';

// Plano 04, tarefa 7 (dívida D-143): a navegação por teclado da árvore (R-02.14), pura.

const tecla = (key: string, m: Partial<Omit<TeclaDaArvore, 'key'>> = {}): TeclaDaArvore => ({ key, ctrl: false, alt: false, meta: false, shift: false, ...m });

const item = (nivel: number, indicePai: number, expansivel = false, aberta = false): LinhaNavegavel => ({ papel: 'item', nivel, indicePai, expansivel, aberta });

// 0 a (pasta fechada) · 1 b (aberta) · 2 b\c (aberta) · 3 b\c\d.ts (arquivo de nível 2) · 4 b\e.ts · 5 f (aberta, vazia)
// · 6 linha de estado de f · 7 g (aberta, lendo, sem filhos) · 8 linha "mais" da raiz
const LINHAS: readonly LinhaNavegavel[] = [
  item(0, -1, true, false),
  item(0, -1, true, true),
  item(1, 1, true, true),
  item(2, 2),
  item(1, 1),
  item(0, -1, true, true),
  { papel: 'estado', nivel: 1, indicePai: 5, expansivel: false, aberta: false },
  item(0, -1, true, true),
  { papel: 'mais', nivel: 0, indicePai: -1, expansivel: false, aberta: false },
];

const acao = (key: string, atual: number, porPagina = 3, m: Partial<Omit<TeclaDaArvore, 'key'>> = {}) => acaoDaTecla(tecla(key, m), LINHAS, atual, porPagina);

describe('CA-02.2: teclado da árvore', () => {
  it('cada tecla de R-02.14 age certo em pasta fechada, pasta aberta e arquivo de nível 2, e End numa lista de 20.000 vai a 19.999', () => {
    // Pasta fechada (0).
    expect(acao('ArrowDown', 0)).toEqual({ tipo: 'focar', indice: 1 });
    expect(acao('ArrowUp', 0)).toBeNull();
    expect(acao('ArrowRight', 0)).toEqual({ tipo: 'abrir', indice: 0 });
    expect(acao('ArrowLeft', 0)).toBeNull();
    expect(acao('Enter', 0)).toEqual({ tipo: 'abrir', indice: 0 });
    expect(acao('Home', 0)).toBeNull();
    expect(acao('End', 0)).toEqual({ tipo: 'focar', indice: 8 });
    expect(acao('PageDown', 0)).toEqual({ tipo: 'focar', indice: 3 });
    expect(acao('PageUp', 0)).toBeNull();

    // Pasta aberta com filhos (1).
    expect(acao('ArrowRight', 1)).toEqual({ tipo: 'focar', indice: 2 });
    expect(acao('ArrowLeft', 1)).toEqual({ tipo: 'fechar', indice: 1 });
    expect(acao('Enter', 1)).toEqual({ tipo: 'fechar', indice: 1 });
    expect(acao('ArrowUp', 1)).toEqual({ tipo: 'focar', indice: 0 });

    // Arquivo de nível 2 (3).
    expect(acao('ArrowRight', 3)).toBeNull();
    expect(acao('ArrowLeft', 3)).toEqual({ tipo: 'focar', indice: 2 });
    expect(acao('Enter', 3)).toEqual({ tipo: 'ativar', indice: 3 });
    expect(acao('ArrowDown', 3)).toEqual({ tipo: 'focar', indice: 4 });
    expect(acao('ArrowUp', 3)).toEqual({ tipo: 'focar', indice: 2 });
    expect(acao('Home', 3)).toEqual({ tipo: 'focar', indice: 0 });
    expect(acao('End', 3)).toEqual({ tipo: 'focar', indice: 8 });
    expect(acao('PageDown', 3)).toEqual({ tipo: 'focar', indice: 6 });
    expect(acao('PageUp', 3)).toEqual({ tipo: 'focar', indice: 0 });
    // O espaço e as letras não têm ação.
    expect(acao(' ', 3)).toBeNull();
    expect(acao('a', 3)).toBeNull();

    const grande = Array.from({ length: 20_000 }, () => item(0, -1));
    expect(acaoDaTecla(tecla('End'), grande, 0, 30)).toEqual({ tipo: 'focar', indice: 19_999 });
    expect(acaoDaTecla(tecla('Home'), grande, 19_999, 30)).toEqual({ tipo: 'focar', indice: 0 });
    expect(acaoDaTecla(tecla('PageDown'), grande, 19_990, 30)).toEqual({ tipo: 'focar', indice: 19_999 });
  });

  it('Ctrl+seta e AltGr não são capturados, e Shift+F10 e a tecla de menu pedem o menu', () => {
    expect(acao('ArrowDown', 0, 3, { ctrl: true })).toBeNull();
    expect(acao('ArrowRight', 0, 3, { ctrl: true })).toBeNull();
    // AltGr chega como Ctrl+Alt.
    expect(acao('ArrowLeft', 1, 3, { ctrl: true, alt: true })).toBeNull();
    expect(acao('Enter', 0, 3, { ctrl: true, alt: true })).toBeNull();
    expect(acao('ArrowUp', 3, 3, { alt: true })).toBeNull();
    expect(acao('ArrowDown', 3, 3, { meta: true })).toBeNull();
    expect(acao('F10', 3, 3, { shift: true, ctrl: true })).toBeNull();

    expect(acao('F10', 3, 3, { shift: true })).toEqual({ tipo: 'menu', indice: 3 });
    expect(acao('F10', 0, 3, { shift: true })).toEqual({ tipo: 'menu', indice: 0 });
    expect(acao('ContextMenu', 1)).toEqual({ tipo: 'menu', indice: 1 });
    expect(acao('F10', 3)).toBeNull();
  });
});

describe('teclado da árvore', () => {
  it('linha de estado e linha mais só recebem o foco das setas: sem Enter, sem menu, e a seta para a esquerda vai à mãe', () => {
    for (const atual of [6, 8]) {
      expect(acao('Enter', atual)).toBeNull();
      expect(acao('ContextMenu', atual)).toBeNull();
      expect(acao('F10', atual, 3, { shift: true })).toBeNull();
      expect(acao('ArrowRight', atual)).toBeNull();
    }
    expect(acao('ArrowLeft', 6)).toEqual({ tipo: 'focar', indice: 5 });
    expect(acao('ArrowLeft', 8)).toBeNull();
    expect(acao('ArrowUp', 6)).toEqual({ tipo: 'focar', indice: 5 });
    expect(acao('ArrowDown', 6)).toEqual({ tipo: 'focar', indice: 7 });
  });

  it('pasta aberta seguida da linha de estado foca o estado; pasta aberta sem filho desenhado não faz nada', () => {
    expect(acao('ArrowRight', 5)).toEqual({ tipo: 'focar', indice: 6 });
    expect(acao('ArrowRight', 7)).toBeNull();
  });

  it('nas pontas: ArrowDown e End na última e PageDown além do fim param na última; porPagina 0 anda uma', () => {
    expect(acao('ArrowDown', 8)).toBeNull();
    expect(acao('End', 8)).toBeNull();
    expect(acao('PageDown', 7)).toEqual({ tipo: 'focar', indice: 8 });
    expect(acao('PageDown', 8)).toBeNull();
    expect(acao('PageUp', 8)).toEqual({ tipo: 'focar', indice: 5 });
    expect(acao('PageUp', 1)).toEqual({ tipo: 'focar', indice: 0 });
    expect(acao('PageDown', 0, 0)).toEqual({ tipo: 'focar', indice: 1 });
    expect(acao('PageUp', 3, -5)).toEqual({ tipo: 'focar', indice: 2 });
  });

  it('índice fora da lista, lista vazia e indicePai fora da lista não dão ação', () => {
    expect(acao('ArrowDown', 9)).toBeNull();
    expect(acao('ArrowDown', -1)).toBeNull();
    expect(acaoDaTecla(tecla('End'), [], 0, 3)).toBeNull();
    expect(acaoDaTecla(tecla('ArrowLeft'), [item(1, 5)], 0, 3)).toBeNull();
  });
});
