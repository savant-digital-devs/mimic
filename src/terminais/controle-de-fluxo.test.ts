import { describe, expect, it } from 'vitest';
import { ControleDeFluxo } from './controle-de-fluxo';

function criar(limite = 1000, retomada = 250) {
  const eventos: string[] = [];
  const controle = new ControleDeFluxo<string>(limite, retomada, { pausar: () => eventos.push('pausar'), retomar: () => eventos.push('retomar') });
  return { controle, eventos };
}

describe('ControleDeFluxo (contrapressão da saída do terminal)', () => {
  it('não pausa enquanto a fila fica no limite', () => {
    const { controle, eventos } = criar();
    controle.enviado('a', 1000);
    expect(eventos).toEqual([]);
  });

  it('pausa quando a fila passa do limite e só avisa uma vez', () => {
    const { controle, eventos } = criar();
    controle.enviado('a', 1001);
    controle.enviado('a', 500);
    expect(eventos).toEqual(['pausar']);
  });

  it('retoma só quando a fila cai até o limite de retomada', () => {
    const { controle, eventos } = criar();
    controle.enviado('a', 1500);
    controle.consumido('a', 1000); // sobram 500
    expect(eventos).toEqual(['pausar']);
    controle.consumido('a', 250); // sobram 250
    expect(eventos).toEqual(['pausar', 'retomar']);
  });

  it('com duas interfaces, a mais lenta é que manda', () => {
    const { controle, eventos } = criar();
    controle.enviado('a', 200);
    controle.enviado('b', 1200);
    controle.consumido('b', 1100);
    expect(eventos).toEqual(['pausar', 'retomar']);
    controle.enviado('a', 1500); // a chega a 1700
    expect(eventos).toEqual(['pausar', 'retomar', 'pausar']);
  });

  it('a interface que some deixa de segurar o terminal', () => {
    const { controle, eventos } = criar();
    controle.enviado('a', 5000);
    controle.remover('a');
    expect(eventos).toEqual(['pausar', 'retomar']);
  });

  it('confirmar mais do que se enviou não deixa a fila negativa', () => {
    const { controle, eventos } = criar();
    controle.consumido('a', 99_999);
    controle.enviado('a', 1001);
    expect(eventos).toEqual(['pausar']);
  });

  it('informa o tamanho da fila', () => {
    const { controle } = criar();
    controle.enviado('a', 300);
    controle.enviado('b', 700);
    controle.consumido('a', 100);
    expect(controle.pendente('a')).toBe(200);
    expect(controle.maiorFila()).toBe(700);
  });
});
