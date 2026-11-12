import { describe, expect, it } from 'vitest';
import { corDaBarraDeTitulo } from '../../compartilhado/barra-de-titulo';
import { aplicarCorDaBarraDeTitulo, sobreposicaoDaBarraDeTitulo, type JanelaComSobreposicao } from './barra-de-titulo';

function janelaFalsa(destruida = false) {
  const chamadas: unknown[] = [];
  const janela: JanelaComSobreposicao = {
    isDestroyed: () => destruida,
    setTitleBarOverlay: (opcoes) => {
      chamadas.push(opcoes);
    },
  };
  return { janela, chamadas };
}

describe('sobreposição dos controles da janela', () => {
  it('usa o fundo e o símbolo de corDaBarraDeTitulo, com 38 px de altura', () => {
    expect(sobreposicaoDaBarraDeTitulo('c3')).toEqual({ color: corDaBarraDeTitulo('c3').fundo, symbolColor: corDaBarraDeTitulo('c3').simbolo, height: 38 });
    expect(sobreposicaoDaBarraDeTitulo(null)).toEqual({ color: corDaBarraDeTitulo(null).fundo, symbolColor: corDaBarraDeTitulo(null).simbolo, height: 38 });
  });

  it('aplicar chama setTitleBarOverlay com a cor do projeto', () => {
    const { janela, chamadas } = janelaFalsa();
    aplicarCorDaBarraDeTitulo(janela, 'c1');
    aplicarCorDaBarraDeTitulo(janela, null);
    expect(chamadas).toEqual([sobreposicaoDaBarraDeTitulo('c1'), sobreposicaoDaBarraDeTitulo(null)]);
  });

  it('janela destruída não recebe chamada', () => {
    const { janela, chamadas } = janelaFalsa(true);
    aplicarCorDaBarraDeTitulo(janela, 'c2');
    expect(chamadas).toEqual([]);
  });
});
