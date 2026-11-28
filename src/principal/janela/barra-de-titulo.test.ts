import { describe, expect, it } from 'vitest';
import { corDaBarraDeTitulo } from '../../compartilhado/barra-de-titulo';
import { contraste } from '../../compartilhado/estilo/tokens';
import { TEMAS_DO_PROJETO } from '../../compartilhado/projetos/interface-do-projeto';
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
    expect(sobreposicaoDaBarraDeTitulo('c3', 'padrao')).toEqual({ color: corDaBarraDeTitulo('c3', 'padrao').fundo, symbolColor: corDaBarraDeTitulo('c3', 'padrao').simbolo, height: 38 });
    expect(sobreposicaoDaBarraDeTitulo(null, 'padrao')).toEqual({ color: corDaBarraDeTitulo(null, 'padrao').fundo, symbolColor: corDaBarraDeTitulo(null, 'padrao').simbolo, height: 38 });
  });

  it('aplicar chama setTitleBarOverlay com a cor do projeto', () => {
    const { janela, chamadas } = janelaFalsa();
    aplicarCorDaBarraDeTitulo(janela, 'c1', 'padrao');
    aplicarCorDaBarraDeTitulo(janela, null, 'padrao');
    expect(chamadas).toEqual([sobreposicaoDaBarraDeTitulo('c1', 'padrao'), sobreposicaoDaBarraDeTitulo(null, 'padrao')]);
  });

  it('janela destruída não recebe chamada', () => {
    const { janela, chamadas } = janelaFalsa(true);
    aplicarCorDaBarraDeTitulo(janela, 'c2', 'padrao');
    expect(chamadas).toEqual([]);
  });
});

// Plano 18a, tarefa 15 (R-17.16, CA-17.30): os controles nativos seguem a cor e o tema do workspace ativo.
describe('CA-17.30: contraste das 8 cores nos 4 temas e fundo da barra por tema', () => {
  it('os controles da janela usam o fundo e o símbolo do tema, com 4,5:1, e mudam com o tema', () => {
    for (const tema of TEMAS_DO_PROJETO) {
      for (const cor of ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', null] as const) {
        const esperada = corDaBarraDeTitulo(cor, tema);
        const sobreposicao = sobreposicaoDaBarraDeTitulo(cor, tema);
        expect(sobreposicao, `${tema} ${cor}`).toEqual({ color: esperada.fundo, symbolColor: esperada.simbolo, height: 38 });
        expect(contraste(sobreposicao.symbolColor, sobreposicao.color), `${tema} ${cor}`).toBeGreaterThanOrEqual(4.5);
      }
    }
    const { janela, chamadas } = janelaFalsa();
    aplicarCorDaBarraDeTitulo(janela, 'c5', 'padrao');
    aplicarCorDaBarraDeTitulo(janela, 'c5', 'trabalho');
    expect(chamadas).toEqual([sobreposicaoDaBarraDeTitulo('c5', 'padrao'), sobreposicaoDaBarraDeTitulo('c5', 'trabalho')]);
    expect(sobreposicaoDaBarraDeTitulo('c5', 'trabalho').color).not.toBe(sobreposicaoDaBarraDeTitulo('c5', 'padrao').color);
  });
});
