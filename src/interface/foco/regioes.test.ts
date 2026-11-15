import { describe, expect, it } from 'vitest';
import type { Regiao } from '../estado/regiao';
import { aoAlternarDividir, aoAlternarEditorETerminal, ladoAoEntrarEm, proximaRegiao } from './regioes';

// R-06.15, R-06.8, R-06.9 e R-06.13: a ordem do F6 e para onde vai o foco ao trocar de visão.

const TODAS: Regiao[] = ['barra-de-titulo', 'barra-de-projetos', 'arvore', 'editor'];

describe('proximaRegiao (F6 e Shift+F6)', () => {
  it('de barra-de-projetos, F6 vai a arvore', () => {
    expect(proximaRegiao('barra-de-projetos', TODAS, 1)).toBe('arvore');
  });

  it('com a árvore escondida, pula para editor', () => {
    expect(proximaRegiao('barra-de-projetos', ['barra-de-titulo', 'barra-de-projetos', 'editor'], 1)).toBe('editor');
  });

  it('Shift+F6 de barra-de-titulo dá a volta até a última região visível', () => {
    expect(proximaRegiao('barra-de-titulo', TODAS, -1)).toBe('editor');
    expect(proximaRegiao('barra-de-titulo', [...TODAS, 'terminal'], -1)).toBe('terminal');
  });

  it('F6 da última região volta à barra de título (a primeira, R-06.15)', () => {
    expect(proximaRegiao('editor', TODAS, 1)).toBe('barra-de-titulo');
  });

  it('a ordem é a da janela, não a da lista recebida', () => {
    expect(proximaRegiao('barra-de-titulo', ['terminal', 'arvore', 'barra-de-titulo', 'editor'], 1)).toBe('arvore');
    expect(proximaRegiao('arvore', ['terminal', 'arvore', 'barra-de-titulo', 'editor'], 1)).toBe('editor');
  });

  it('de uma região que não está na lista (escondida ou nenhuma), segue a partir da posição dela', () => {
    expect(proximaRegiao('arvore', ['barra-de-titulo', 'barra-de-projetos', 'editor'], 1)).toBe('editor');
    expect(proximaRegiao('arvore', ['barra-de-titulo', 'barra-de-projetos', 'editor'], -1)).toBe('barra-de-projetos');
    // Sem foco em região nenhuma: F6 começa pela barra de título; Shift+F6, pela última.
    expect(proximaRegiao(null, TODAS, 1)).toBe('barra-de-titulo');
    expect(proximaRegiao(null, TODAS, -1)).toBe('editor');
  });

  it('com uma região só, fica nela; sem nenhuma, devolve null', () => {
    expect(proximaRegiao('editor', ['editor'], 1)).toBe('editor');
    expect(proximaRegiao('editor', [], 1)).toBeNull();
  });
});

describe('troca de visão e foco (R-06.13)', () => {
  it('ir a Editor ou a Terminal leva o foco à visão que apareceu', () => {
    expect(ladoAoEntrarEm('editor', 'terminal', null, null)).toBe('editor');
    expect(ladoAoEntrarEm('terminal', 'editor', 'editor', null)).toBe('terminal');
  });

  it('ir a Dividir mantém o lado em que o foco já estava; sem foco num lado, o da visão de antes', () => {
    expect(ladoAoEntrarEm('dividir', 'editor', 'editor', null)).toBe('editor');
    expect(ladoAoEntrarEm('dividir', 'terminal', 'terminal', null)).toBe('terminal');
    expect(ladoAoEntrarEm('dividir', 'terminal', null, null)).toBe('terminal');
    expect(ladoAoEntrarEm('dividir', 'editor', null, null)).toBe('editor');
  });

  it('ir a Dividir com o foco fora da área usa o último lado lembrado, se houver', () => {
    expect(ladoAoEntrarEm('dividir', 'editor', null, 'terminal')).toBe('terminal');
  });

  it('Ctrl+Shift+J liga Dividir e, desligado, volta à visão do lado com foco', () => {
    expect(aoAlternarDividir('editor', 'editor', null)).toEqual({ visao: 'dividir', lado: 'editor' });
    expect(aoAlternarDividir('dividir', 'editor', null)).toEqual({ visao: 'editor', lado: 'editor' });
    expect(aoAlternarDividir('dividir', 'terminal', null)).toEqual({ visao: 'terminal', lado: 'terminal' });
    // Foco fora dos dois lados (na árvore): o último lado lembrado; sem nenhum, o editor.
    expect(aoAlternarDividir('dividir', null, 'terminal')).toEqual({ visao: 'terminal', lado: 'terminal' });
    expect(aoAlternarDividir('dividir', null, null)).toEqual({ visao: 'editor', lado: 'editor' });
  });

  it('Ctrl+Shift+J duas vezes a partir de Editor volta a Editor com o foco nele', () => {
    const ligado = aoAlternarDividir('editor', 'editor', null);
    expect(aoAlternarDividir(ligado.visao, ligado.lado, null)).toEqual({ visao: 'editor', lado: 'editor' });
  });

  it("Ctrl+' troca a visão entre Editor e Terminal e, em Dividir, troca o lado do foco (R-06.8)", () => {
    expect(aoAlternarEditorETerminal('editor', 'editor')).toEqual({ visao: 'terminal', lado: 'terminal' });
    expect(aoAlternarEditorETerminal('terminal', null)).toEqual({ visao: 'editor', lado: 'editor' });
    expect(aoAlternarEditorETerminal('dividir', 'editor')).toEqual({ visao: 'dividir', lado: 'terminal' });
    expect(aoAlternarEditorETerminal('dividir', 'terminal')).toEqual({ visao: 'dividir', lado: 'editor' });
    // Com o foco fora dos dois lados (na árvore, por exemplo), vai ao editor em qualquer visão (CA-D.1).
    expect(aoAlternarEditorETerminal('dividir', null)).toEqual({ visao: 'dividir', lado: 'editor' });
    expect(aoAlternarEditorETerminal('editor', null)).toEqual({ visao: 'editor', lado: 'editor' });
  });
});
