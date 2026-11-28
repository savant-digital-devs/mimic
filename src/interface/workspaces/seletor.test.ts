import { describe, expect, it } from 'vitest';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { ABA_EM_ALERTA_NO_PROJETO, PASTA_INDISPONIVEL_NA_BARRA, TERMINAL_EM_EXECUCAO, VERIFICANDO } from '../../compartilhado/textos';
import { comFiltro, descreverOpcoes, filtrarOpcoes, indiceDaBusca, indiceDaTeclaNaLista } from './seletor';

// Plano 18a, tarefa 12 (F-17, R-17.4, R-17.17): o que cada opção do seletor de projetos mostra e diz, o filtro acima de 8
// projetos, a busca pela digitação e as setas da lista.

function projeto(id: string, extra: Partial<ProjetoNaBarra> = {}): ProjetoNaBarra {
  return {
    id,
    pastaId: `${id}-pasta`,
    nome: id,
    cor: 'c1',
    caminho: `C:\\src\\${id}`,
    estado: 'disponivel',
    motivo: null,
    interface: { visao: 'editor', arvore: { editor: true, terminal: true, dividir: true }, contexto: { aberto: false, largura: null }, divisoria: null, larguraDaArvore: null, tema: 'padrao' },
    workspaceId: 'w1',
    ...extra,
  } as ProjetoNaBarra;
}

const nada = () => false;

describe('descreverOpcoes', () => {
  it('na ordem do workspace, com cor, estado e o ativo', () => {
    const projetos = [projeto('a', { cor: 'c2' }), projeto('b', { cor: 'c5', estado: 'verificando' }), projeto('c', { workspaceId: 'w2' })];
    const opcoes = descreverOpcoes(['b', 'a'], projetos, 'a', nada, nada);
    expect(opcoes.map((o) => [o.id, o.cor, o.estado, o.ativo])).toEqual([
      ['b', 'c5', 'verificando', false],
      ['a', 'c2', 'disponivel', true],
    ]);
  });

  it('indicadores de R-17.17 no nome falado: "geopay-back, terminal em execução"', () => {
    const projetos = [projeto('geopay-back'), projeto('loja', { estado: 'indisponivel' }), projeto('site', { estado: 'verificando' }), projeto('api')];
    const opcoes = descreverOpcoes(
      ['geopay-back', 'loja', 'site', 'api'],
      projetos,
      'api',
      (id) => id === 'geopay-back' || id === 'api',
      (id) => id === 'site',
    );
    expect(opcoes.map((o) => o.rotulo)).toEqual([
      `geopay-back, ${TERMINAL_EM_EXECUCAO}`,
      `loja, ${PASTA_INDISPONIVEL_NA_BARRA}`,
      `site, ${VERIFICANDO}, ${ABA_EM_ALERTA_NO_PROJETO}`,
      // O ativo não mostra o terminal em execução (R-01.9).
      'api',
    ]);
    expect(opcoes[0]!.emExecucao).toBe(true);
    expect(opcoes[3]!.emExecucao).toBe(false);
    expect(opcoes[2]!.alerta).toBe(true);
  });

  it('id do workspace sem projeto publicado é ignorado', () => {
    expect(descreverOpcoes(['x', 'a'], [projeto('a')], null, nada, nada).map((o) => o.id)).toEqual(['a']);
  });
});

describe('filtro (mais de 8 projetos)', () => {
  it('o campo de filtro só aparece acima de 8', () => {
    expect(comFiltro(8)).toBe(false);
    expect(comFiltro(9)).toBe(true);
  });

  it('filtra pelo nome, sem caixa e sem acento', () => {
    const opcoes = [{ nome: 'Ábaco' }, { nome: 'geopay-back' }, { nome: 'GEOPAY-front' }, { nome: 'loja' }];
    expect(filtrarOpcoes(opcoes, 'geo').map((o) => o.nome)).toEqual(['geopay-back', 'GEOPAY-front']);
    expect(filtrarOpcoes(opcoes, 'aba').map((o) => o.nome)).toEqual(['Ábaco']);
    expect(filtrarOpcoes(opcoes, '  ')).toEqual(opcoes);
  });
});

describe('busca pela digitação', () => {
  const nomes = ['alfa', 'beta', 'bravo', 'Bianca', 'delta'];
  it('a primeira opção que começa pelo texto, a partir da atual', () => {
    expect(indiceDaBusca(nomes, 0, 'br')).toBe(2);
    expect(indiceDaBusca(nomes, 0, 'D')).toBe(4);
    expect(indiceDaBusca(nomes, 0, 'z')).toBeNull();
  });
  it('uma letra repetida anda entre as opções com essa letra, dando a volta', () => {
    expect(indiceDaBusca(nomes, 1, 'b')).toBe(2);
    expect(indiceDaBusca(nomes, 3, 'b')).toBe(1);
    expect(indiceDaBusca(nomes, 1, 'bb')).toBe(2);
  });
});

describe('setas da lista', () => {
  it('para baixo e para cima sem dar a volta; Home e End nas pontas', () => {
    expect(indiceDaTeclaNaLista('ArrowDown', 0, 3)).toBe(1);
    expect(indiceDaTeclaNaLista('ArrowDown', 2, 3)).toBe(2);
    expect(indiceDaTeclaNaLista('ArrowUp', 0, 3)).toBe(0);
    expect(indiceDaTeclaNaLista('ArrowUp', -1, 3)).toBe(2);
    expect(indiceDaTeclaNaLista('Home', 2, 3)).toBe(0);
    expect(indiceDaTeclaNaLista('End', 0, 3)).toBe(2);
    expect(indiceDaTeclaNaLista('a', 0, 3)).toBeNull();
    expect(indiceDaTeclaNaLista('ArrowDown', 0, 0)).toBeNull();
  });
});
