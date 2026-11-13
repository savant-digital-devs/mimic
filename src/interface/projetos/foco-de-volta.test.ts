import { describe, expect, it } from 'vitest';
import { focoDeVolta } from './foco-de-volta';

// Plano 03, tarefa 13 (R-06.9, D-134): o foco ao fechar as configurações volta ao ícone só se o projeto ainda está na barra.

describe('focoDeVolta', () => {
  const reserva = () => 'reserva';

  it('projeto ainda na barra: o botão dele', () => {
    expect(focoDeVolta('p2', ['p1', 'p2'], 'botao-p2', reserva)).toBe('botao-p2');
  });

  it('projeto fora da barra publicada, com o botão velho ainda conectado: a reserva', () => {
    expect(focoDeVolta('p2', ['p1'], 'botao-p2', reserva)).toBe('reserva');
  });

  it('sem botão: a reserva (que pode ser nula)', () => {
    expect(focoDeVolta('p2', ['p1', 'p2'], undefined, reserva)).toBe('reserva');
    expect(focoDeVolta('p2', [], undefined, () => null)).toBeNull();
  });
});
