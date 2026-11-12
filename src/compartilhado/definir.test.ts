import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { definirCanal, definirEvento, LIMITE_PADRAO_BYTES } from './definir';

describe('definirCanal e definirEvento', () => {
  it('separam grupo e ação e usam o limite padrão de 1 MiB', () => {
    const canal = definirCanal('arquivos.ler', z.strictObject({}), z.null(), { casos: ['sucesso'] });
    expect([canal.grupo, canal.acao, canal.limiteBytes, LIMITE_PADRAO_BYTES]).toEqual(['arquivos', 'ler', 1_048_576, 1_048_576]);
    expect(canal.naoSeAplica).toEqual({});
  });

  it('o limite do canal e os motivos de não se aplicar ficam no canal', () => {
    const canal = definirCanal('arquivos.gravar', z.strictObject({}), z.null(), { limiteBytes: 10, casos: ['sucesso'], naoSeAplica: { 'projeto-inexistente': 'x' } });
    expect(canal.limiteBytes).toBe(10);
    expect(canal.naoSeAplica).toEqual({ 'projeto-inexistente': 'x' });
  });

  it.each(['semponto', 'a.b.c', 'Grupo.acao', 'grupo.Acao', 'grupo.', '.acao', 'grupo.a-b', 'grupo:acao'])('recusa o nome %j (use grupo.acao em camelCase)', (nome) => {
    expect(() => definirCanal(nome, z.strictObject({}), z.null())).toThrow(/nome inválido/);
    expect(() => definirEvento(nome, z.strictObject({}))).toThrow(/nome inválido/);
  });

  it('evento sem porta por padrão; com porta quando pedido', () => {
    expect(definirEvento('grupo.a', z.null()).comPorta).toBe(false);
    expect(definirEvento('grupo.b', z.null(), { comPorta: true }).comPorta).toBe(true);
  });
});
