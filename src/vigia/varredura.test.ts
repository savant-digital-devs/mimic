import { describe, expect, it } from 'vitest';
import { identificar, lerFotografia, topoDasArvores } from './varredura';

describe('topoDasArvores', () => {
  it('raiz viva com a mesma data de criação entra como ela mesma', () => {
    const foto = [{ pid: 10, ppid: 1, criado: 1000 }];
    expect(topoDasArvores(foto, [{ pid: 10, criado: 1000, desde: 0 }])).toEqual([10]);
  });

  it('PID reaproveitado por outro processo (data diferente) não é raiz viva', () => {
    const foto = [{ pid: 10, ppid: 1, criado: 5000 }];
    expect(topoDasArvores(foto, [{ pid: 10, criado: 1000, desde: 0 }])).toEqual([]);
  });

  it('raiz morta: os filhos órfãos criados depois dela entram', () => {
    const foto = [
      { pid: 20, ppid: 10, criado: 2000 },
      { pid: 21, ppid: 10, criado: 2100 },
      { pid: 22, ppid: 99, criado: 2200 },
    ];
    expect(topoDasArvores(foto, [{ pid: 10, criado: 1000, desde: 0 }]).sort()).toEqual([20, 21]);
  });

  it('raiz morta com filhosAte (instante sabido da morte): filho criado depois dele é de outro dono e fica de fora', () => {
    const foto = [
      { pid: 20, ppid: 10, criado: 2000 },
      { pid: 21, ppid: 10, criado: 4000 },
    ];
    expect(topoDasArvores(foto, [{ pid: 10, criado: 1000, desde: 0, filhosAte: 3000 }])).toEqual([20]);
  });

  it('raiz sem data com filhosAte: idem, só filhos criados entre desde e filhosAte', () => {
    const foto = [
      { pid: 20, ppid: 10, criado: 2000 },
      { pid: 21, ppid: 10, criado: 4000 },
      { pid: 22, ppid: 10, criado: 50 },
    ];
    expect(topoDasArvores(foto, [{ pid: 10, criado: undefined, desde: 100, filhosAte: 3000 }])).toEqual([20]);
  });

  it('raiz morta: processo anterior à raiz que aponta para o mesmo PID é de outro dono e fica de fora', () => {
    const foto = [{ pid: 20, ppid: 10, criado: 500 }];
    expect(topoDasArvores(foto, [{ pid: 10, criado: 1000, desde: 0 }])).toEqual([]);
  });

  it('raiz morta com PID reaproveitado: só vale quem foi criado antes do novo dono', () => {
    const foto = [
      { pid: 10, ppid: 1, criado: 3000 },
      { pid: 20, ppid: 10, criado: 2000 },
      { pid: 21, ppid: 10, criado: 3500 },
    ];
    expect(topoDasArvores(foto, [{ pid: 10, criado: 1000, desde: 0 }])).toEqual([20]);
  });

  it('raiz que morreu antes de a data chegar: os filhos órfãos criados depois do registro entram', () => {
    const foto = [
      { pid: 20, ppid: 10, criado: 2000 },
      { pid: 21, ppid: 10, criado: 500 },
    ];
    expect(topoDasArvores(foto, [{ pid: 10, criado: undefined, desde: 1000 }])).toEqual([20]);
  });

  it('sem data nunca se mata por PID: PID vivo sem data conhecida não vira alvo, nem os filhos dele', () => {
    const foto = [
      { pid: 10, ppid: 1, criado: 1500 },
      { pid: 20, ppid: 10, criado: 2000 },
    ];
    expect(topoDasArvores(foto, [{ pid: 10, criado: undefined, desde: 1000 }])).toEqual([]);
  });
});

describe('identificar', () => {
  it('aceita a data entre o limite inferior e o instante do registro', () => {
    expect(identificar({ pid: 10, ppid: 1, criado: 1500 }, 1000, 2000)).toBe(1500);
  });

  it('recusa PID reaproveitado depois do registro (data posterior ao registro)', () => {
    expect(identificar({ pid: 10, ppid: 1, criado: 2500 }, 1000, 2000)).toBeUndefined();
  });

  it('recusa processo anterior ao limite inferior e PID ausente', () => {
    expect(identificar({ pid: 10, ppid: 1, criado: 500 }, 1000, 2000)).toBeUndefined();
    expect(identificar(undefined, 1000, 2000)).toBeUndefined();
  });
});

describe('lerFotografia', () => {
  it('lê as linhas "pid ppid criado" e ignora o resto', () => {
    expect(lerFotografia('10 1 1700000000000\r\nlixo\n\n20 10 1700000000500\n')).toEqual([
      { pid: 10, ppid: 1, criado: 1700000000000 },
      { pid: 20, ppid: 10, criado: 1700000000500 },
    ]);
  });
});
