import { describe, expect, it } from 'vitest';
import { posicaoVisivel, type Retangulo } from './posicao-da-janela';

const MONITOR: Retangulo = { x: 0, y: 0, largura: 1920, altura: 1080 };
const SEGUNDO: Retangulo = { x: 1920, y: 0, largura: 1280, altura: 1024 };

describe('posição visível da janela', () => {
  it('sem posição guardada deixa o sistema escolher', () => {
    expect(posicaoVisivel({ x: null, y: null, largura: 1280, altura: 800 }, [MONITOR])).toBeUndefined();
  });

  it('posição dentro de um monitor fica como está', () => {
    expect(posicaoVisivel({ x: 100, y: 50, largura: 1280, altura: 800 }, [MONITOR])).toEqual({ x: 100, y: 50 });
  });

  it('posição no segundo monitor presente fica como está', () => {
    expect(posicaoVisivel({ x: 2000, y: 40, largura: 1000, altura: 700 }, [MONITOR, SEGUNDO])).toEqual({ x: 2000, y: 40 });
  });

  it('janela fora de qualquer monitor (monitor que saiu) volta para o monitor principal, centralizada', () => {
    expect(posicaoVisivel({ x: 2000, y: 40, largura: 1000, altura: 700 }, [MONITOR])).toEqual({ x: 460, y: 190 });
  });

  it('janela que só toca a borda por poucos pixels conta como fora', () => {
    expect(posicaoVisivel({ x: 1910, y: 10, largura: 1000, altura: 700 }, [MONITOR])).toEqual({ x: 460, y: 190 });
  });

  it('janela maior que o monitor encosta no canto do monitor', () => {
    expect(posicaoVisivel({ x: 5000, y: 5000, largura: 3000, altura: 2000 }, [MONITOR])).toEqual({ x: 0, y: 0 });
  });

  it('sem nenhum monitor informado não decide', () => {
    expect(posicaoVisivel({ x: 5, y: 5, largura: 100, altura: 100 }, [])).toBeUndefined();
  });
});
