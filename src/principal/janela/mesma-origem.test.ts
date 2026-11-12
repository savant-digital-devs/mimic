import { describe, expect, it } from 'vitest';
import { mesmaOrigem } from './mesma-origem';

const base = 'http://localhost:5173';

describe('mesmaOrigem', () => {
  it('é verdadeira para a mesma origem com caminho, consulta ou fragmento diferentes', () => {
    expect(mesmaOrigem('http://localhost:5173/', base)).toBe(true);
    expect(mesmaOrigem('http://localhost:5173/src/main.tsx?t=1#x', base)).toBe(true);
    expect(mesmaOrigem('http://localhost:5173/a', 'http://localhost:5173/outro/caminho')).toBe(true);
  });

  it.each([
    ['host que apenas começa igual', 'http://localhost:5173.evil.com/'],
    ['usuário antes do host', 'http://localhost:5173@evil.com/'],
    ['outra porta', 'http://localhost:5174/'],
    ['outro esquema', 'https://localhost:5173/'],
    ['URL inválida', 'isto não é url'],
    ['origem opaca', 'data:text/html,oi'],
  ])('é falsa para %s', (_descricao, url) => {
    expect(mesmaOrigem(url, base)).toBe(false);
  });

  it('é falsa se a base for inválida', () => {
    expect(mesmaOrigem('http://localhost:5173/', 'base inválida')).toBe(false);
  });
});
