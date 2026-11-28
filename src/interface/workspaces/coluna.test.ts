import { describe, expect, it } from 'vitest';
import type { ProjetoNaBarra, WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import { descreverWorkspaces, focoDepoisDeSair, modulosQueCabem } from './coluna';

// F-17 (R-17.1, R-17.2, R-17.15, R-17.17): o que cada botão da coluna de workspaces diz, quantos módulos cabem e para onde vai o
// foco quando o workspace focado sai.

const INTERFACE = { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null } as const;

function projeto(id: string, workspaceId: string, caminho = `C:\\p\\${id}`): ProjetoNaBarra {
  return { id, pastaId: `${id}-pasta`, nome: id, cor: 'c1', caminho, estado: 'disponivel', motivo: null, interface: INTERFACE, workspaceId };
}

function workspace(id: string, nome: string, projetoIds: string[], extra: Partial<WorkspaceNaBarra> = {}): WorkspaceNaBarra {
  return { id, nome, icone: 'pasta', cor: 'c2', tema: 'padrao', perfil: null, pastaRaiz: null, projetoIds, indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 }, ...extra };
}

const nunca = () => false;

describe('descreverWorkspaces', () => {
  it('dica "<nome> · N projetos · Ctrl+N", singular com um projeto, o ativo pelo id e a cor e o ícone do workspace', () => {
    const [a, b] = descreverWorkspaces(
      [workspace('w1', 'Hiperbanco', ['p1', 'p2'], { icone: 'react', cor: 'c5' }), workspace('w2', 'Casa', ['p3'])],
      'w2',
      [projeto('p1', 'w1'), projeto('p2', 'w1'), projeto('p3', 'w2')],
      'p3',
      nunca,
      nunca,
    );
    expect(a!.linha).toBe('Hiperbanco · 2 projetos · Ctrl+1');
    expect(a!.rotulo).toBe('Hiperbanco · 2 projetos · Ctrl+1');
    expect(a!.ativo).toBe(false);
    expect([a!.icone, a!.cor]).toEqual(['react', 'c5']);
    expect(b!.linha).toBe('Casa · 1 projeto · Ctrl+2');
    expect(b!.ativo).toBe(true);
    expect(b!.atalho?.aria).toBe('Control+2');
  });

  it('do 10º em diante não há atalho; workspace vazio diz 0 projetos', () => {
    const lista = Array.from({ length: 10 }, (_, i) => workspace(`w${i}`, `W${i}`, []));
    const descritos = descreverWorkspaces(lista, 'w0', [], null, nunca, nunca);
    expect(descritos[8]!.linha).toBe('W8 · 0 projetos · Ctrl+9');
    expect(descritos[9]!.linha).toBe('W9 · 0 projetos');
    expect(descritos[9]!.atalho).toBeNull();
  });

  it('nome repetido (Review Focus): as duas dicas levam a pasta-raiz; sem pasta-raiz, a pasta do primeiro projeto', () => {
    const [a, b, c] = descreverWorkspaces(
      [workspace('w1', 'Trabalho', ['p1'], { pastaRaiz: 'C:\\dev\\hb' }), workspace('w2', 'trabalho', ['p2']), workspace('w3', 'Casa', [])],
      'w1',
      [projeto('p1', 'w1'), projeto('p2', 'w2', 'C:\\dev\\outro\\loja')],
      'p1',
      nunca,
      nunca,
    );
    expect(a!.linha).toBe('Trabalho · C:\\dev\\hb · 1 projeto · Ctrl+1');
    expect(b!.linha).toBe('trabalho · C:\\dev\\outro\\loja · 1 projeto · Ctrl+2');
    expect(c!.linha).toBe('Casa · 0 projetos · Ctrl+3');
  });

  it('indicadores (R-17.17): execução e alerta contados na interface sem o projeto ativo; indisponível e verificando do principal', () => {
    const emExecucao = new Set(['p1', 'p2', 'p3']);
    const [a, b] = descreverWorkspaces(
      [workspace('w1', 'A', ['p1', 'p2']), workspace('w2', 'B', ['p3', 'p4'], { indicadores: { execucao: 0, indisponivel: 2, verificando: 1, alerta: 0 } })],
      'w1',
      [projeto('p1', 'w1'), projeto('p2', 'w1'), projeto('p3', 'w2'), projeto('p4', 'w2')],
      'p1',
      (id) => emExecucao.has(id),
      (id) => id === 'p4' || id === 'p1',
    );
    expect(a!.indicadores).toEqual({ execucao: 1, indisponivel: 0, verificando: 0, alerta: 0 });
    expect(a!.estados).toEqual(['1 projeto com terminal em execução']);
    expect(a!.rotulo).toBe('A · 2 projetos · Ctrl+1, 1 projeto com terminal em execução');
    expect(b!.indicadores).toEqual({ execucao: 1, indisponivel: 2, verificando: 1, alerta: 1 });
    expect(b!.estados).toEqual([
      '1 projeto com terminal em execução',
      '1 projeto verificando',
      '2 projetos com pasta indisponível',
      '1 projeto com arquivo com falha ao salvar ou alterado no disco',
    ]);
  });
});

describe('modulosQueCabem (R-17.2)', () => {
  it('cabendo todos, todos; senão os que cabem menos o lugar do "Mais módulos"; nunca negativo', () => {
    expect(modulosQueCabem(9 * 42, 9, 42)).toBe(9);
    expect(modulosQueCabem(9 * 42 - 1, 9, 42)).toBe(7);
    expect(modulosQueCabem(200, 9, 42)).toBe(3);
    expect(modulosQueCabem(41, 9, 42)).toBe(0);
    expect(modulosQueCabem(-50, 9, 42)).toBe(0);
    expect(modulosQueCabem(100, 0, 42)).toBe(0);
  });
});

describe('focoDepoisDeSair (R-17.15, CA-17.29)', () => {
  it('o focado que saiu passa o foco ao seguinte que ficou; sem seguinte, null (o "+"); focado que ficou, nada', () => {
    expect(focoDepoisDeSair(['a', 'b', 'c'], ['a', 'c'], 'b')).toBe('c');
    expect(focoDepoisDeSair(['a', 'b', 'c'], ['a'], 'b')).toBeNull();
    expect(focoDepoisDeSair(['a', 'b', 'c'], ['a', 'b'], 'c')).toBeNull();
    expect(focoDepoisDeSair(['a', 'b', 'c'], ['a', 'c'], 'a')).toBeUndefined();
    expect(focoDepoisDeSair(['a', 'b'], ['a'], null)).toBeUndefined();
    expect(focoDepoisDeSair(['a'], ['a'], 'x')).toBeUndefined();
  });
});
