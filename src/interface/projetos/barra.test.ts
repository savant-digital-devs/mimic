import { describe, expect, it } from 'vitest';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { PASTA_INDISPONIVEL_NA_BARRA, VERIFICANDO } from '../../compartilhado/textos';
import { atalhoDaPosicao, descreverIcone, indiceDaTecla, indiceTabulavel } from './barra';

// Plano 03, tarefa 11: o que cada ícone da barra de projetos mostra e diz (R-01.5, R-01.11, R-06.8), e o foco que anda
// pelas setas dentro da barra (um só ícone na tabulação).

const INTERFACE = { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null } as const;

function projeto(id: string, extra: Partial<ProjetoNaBarra> = {}): ProjetoNaBarra {
  return { id, pastaId: `${id}-pasta`, nome: id, cor: 'c1', caminho: `C:\\p\\${id}`, estado: 'disponivel', motivo: null, interface: INTERFACE, workspaceId: 'w1', ...extra };
}

describe('descreverIcone', () => {
  it('iniciais pelo nome de exibição (R-01.5, iniciais da tarefa 4) e a chave da cor do projeto, nunca um hexadecimal', () => {
    const icone = descreverIcone(projeto('a', { nome: 'portfolio-motion', cor: 'c2' }), 1, null);
    expect(icone.iniciais).toBe('PO');
    expect(icone.cor).toBe('c2');
    expect(descreverIcone(projeto('b', { nome: 'ß' }), 0, null).iniciais).toBe('SS');
    expect(descreverIcone(projeto('c', { nome: '__' }), 0, null).iniciais).toBe('__');
  });

  it('rótulo "<nome> (<caminho>)"; a dica traz nome e caminho; o ativo é o do ativoId', () => {
    const icone = descreverIcone(projeto('a', { nome: 'Loja', caminho: 'C:\\src\\loja' }), 0, 'a');
    expect(icone.rotulo).toBe('Loja (C:\\src\\loja)');
    expect(icone.dica).toEqual(['Loja', 'C:\\src\\loja']);
    expect(icone.ativo).toBe(true);
    expect(descreverIcone(projeto('b'), 1, 'a').ativo).toBe(false);
    expect(descreverIcone(projeto('b'), 1, null).ativo).toBe(false);
  });

  it('o estado vai também em texto na dica: "pasta indisponível" e "verificando" (R-06.2: nunca só pelo traço ou pela cor)', () => {
    const indisponivel = descreverIcone(projeto('a', { estado: 'indisponivel', motivo: 'arquivo não encontrado' }), 0, null);
    expect(indisponivel.estado).toBe('indisponivel');
    expect(indisponivel.dica).toEqual(['a', 'C:\\p\\a', PASTA_INDISPONIVEL_NA_BARRA]);
    const verificando = descreverIcone(projeto('b', { estado: 'verificando' }), 0, null);
    expect(verificando.dica).toEqual(['b', 'C:\\p\\b', VERIFICANDO]);
    expect(PASTA_INDISPONIVEL_NA_BARRA).toBe('pasta indisponível');
    expect(VERIFICANDO).toBe('verificando');
  });

  it('descrição para o leitor de tela: só o estado e o atalho (nome e caminho já estão no nome acessível)', () => {
    expect(descreverIcone(projeto('a'), 1, null).descricao).toBe('Ctrl+2');
    expect(descreverIcone(projeto('a', { estado: 'indisponivel' }), 2, null).descricao).toBe(`${PASTA_INDISPONIVEL_NA_BARRA}, Ctrl+3`);
    expect(descreverIcone(projeto('a', { estado: 'verificando' }), 9, null).descricao).toBe(VERIFICANDO);
    expect(descreverIcone(projeto('a'), 9, null).descricao).toBe('');
  });

  it('nome hostil continua texto: nada é interpretado, só copiado', () => {
    const nome = '<img src=x onerror=alert(1)>';
    const icone = descreverIcone(projeto('a', { nome }), 0, null);
    expect(icone.dica[0]).toBe(nome);
    expect(icone.rotulo.startsWith(nome)).toBe(true);
    expect(icone.iniciais).toBe('IM');
  });

  it('atalho Ctrl+1 a Ctrl+9 pela posição; do décimo em diante, nenhum (R-06.8)', () => {
    expect(descreverIcone(projeto('a'), 0, null).atalho).toEqual({ texto: 'Ctrl+1', aria: 'Control+1', codigo: 'Digit1' });
    expect(descreverIcone(projeto('i'), 8, null).atalho).toEqual({ texto: 'Ctrl+9', aria: 'Control+9', codigo: 'Digit9' });
    expect(descreverIcone(projeto('j'), 9, null).atalho).toBeNull();
  });
});

describe('atalhoDaPosicao', () => {
  it('só de 0 a 8', () => {
    expect(atalhoDaPosicao(-1)).toBeNull();
    expect(atalhoDaPosicao(4)?.codigo).toBe('Digit5');
    expect(atalhoDaPosicao(9)).toBeNull();
    expect(atalhoDaPosicao(1.5)).toBeNull();
  });
});

describe('indiceDaTecla (foco que anda pelas setas)', () => {
  it('seta para baixo e para a direita avançam; para cima e para a esquerda voltam; dão a volta nas pontas', () => {
    expect(indiceDaTecla('ArrowDown', 0, 3)).toBe(1);
    expect(indiceDaTecla('ArrowRight', 1, 3)).toBe(2);
    expect(indiceDaTecla('ArrowDown', 2, 3)).toBe(0);
    expect(indiceDaTecla('ArrowUp', 0, 3)).toBe(2);
    expect(indiceDaTecla('ArrowLeft', 2, 3)).toBe(1);
  });

  it('Home e End vão às pontas; outra tecla ou barra vazia não movem', () => {
    expect(indiceDaTecla('Home', 2, 3)).toBe(0);
    expect(indiceDaTecla('End', 0, 3)).toBe(2);
    expect(indiceDaTecla('Enter', 0, 3)).toBeNull();
    expect(indiceDaTecla('a', 0, 3)).toBeNull();
    expect(indiceDaTecla('ArrowDown', 0, 0)).toBeNull();
  });
});

describe('indiceTabulavel (o ícone que fica na tabulação)', () => {
  it('o último focado, se ainda está na barra; senão o ativo; senão o primeiro; barra vazia, nenhum', () => {
    expect(indiceTabulavel(['a', 'b', 'c'], 'b', 'c')).toBe(2);
    expect(indiceTabulavel(['a', 'b', 'c'], 'b', 'sumiu')).toBe(1);
    expect(indiceTabulavel(['a', 'b', 'c'], 'b', null)).toBe(1);
    expect(indiceTabulavel(['a', 'b', 'c'], null, null)).toBe(0);
    expect(indiceTabulavel(['a', 'b', 'c'], 'fechado', null)).toBe(0);
    expect(indiceTabulavel([], null, null)).toBe(-1);
  });
});
