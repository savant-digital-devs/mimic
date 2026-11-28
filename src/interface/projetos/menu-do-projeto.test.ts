import { describe, expect, it } from 'vitest';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { CONFIGURACOES_DO_PROJETO, FECHAR_PROJETO, MOSTRAR_NO_EXPLORER, MOVER_PARA, REMOVER_DA_LISTA } from '../../compartilhado/textos';
import { abreOMenu, itensDoMenu, proximaCorPelaTecla } from './menu-do-projeto';

// Plano 03, tarefa 13: o que o menu do projeto oferece (R-07.2), as teclas que o abrem e as setas do grupo de cores.

const projeto = (estado: ProjetoNaBarra['estado']): ProjetoNaBarra => ({
  id: 'p1',
  pastaId: 'f1',
  nome: 'Loja',
  cor: 'c1',
  caminho: 'C:\\loja',
  estado,
  motivo: estado === 'indisponivel' ? 'arquivo não encontrado' : null,
  interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: true }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null },
  workspaceId: 'w1',
});

describe('itensDoMenu (R-07.2)', () => {
  it('disponível: configurações, Explorer e fechar, nesta ordem', () => {
    expect(itensDoMenu(projeto('disponivel'))).toEqual([
      { acao: 'configuracoes', rotulo: CONFIGURACOES_DO_PROJETO },
      { acao: 'explorer', rotulo: MOSTRAR_NO_EXPLORER },
      { acao: 'fechar', rotulo: FECHAR_PROJETO },
    ]);
  });

  it('verificando: o mesmo menu do disponível (só o indisponível muda)', () => {
    expect(itensDoMenu(projeto('verificando')).map((i) => i.acao)).toEqual(['configuracoes', 'explorer', 'fechar']);
  });

  it('indisponível: só "Remover da lista"', () => {
    expect(itensDoMenu(projeto('indisponivel'))).toEqual([{ acao: 'remover', rotulo: REMOVER_DA_LISTA }]);
  });

  it('F-17 (R-07.2 alterada, R-17.10): com outros workspaces, "Mover para…" antes de "Fechar projeto", com o submenu deles', () => {
    const outros = [
      { id: 'w2', nome: 'Casa' },
      { id: 'w3', nome: 'Labs' },
    ];
    expect(itensDoMenu(projeto('disponivel'), outros)).toEqual([
      { acao: 'configuracoes', rotulo: CONFIGURACOES_DO_PROJETO },
      { acao: 'explorer', rotulo: MOSTRAR_NO_EXPLORER },
      { acao: 'mover', rotulo: MOVER_PARA, destinos: outros },
      { acao: 'fechar', rotulo: FECHAR_PROJETO },
    ]);
    // Sem outro workspace não há para onde mover; no indisponível, continua só "Remover da lista".
    expect(itensDoMenu(projeto('disponivel'), []).map((i) => i.acao)).toEqual(['configuracoes', 'explorer', 'fechar']);
    expect(itensDoMenu(projeto('indisponivel'), outros).map((i) => i.acao)).toEqual(['remover']);
  });
});

describe('abreOMenu: tecla de menu e Shift+F10', () => {
  const tecla = (key: string, m: Partial<{ shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({
    key,
    shiftKey: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    ...m,
  });

  it('tecla de menu e Shift+F10 abrem', () => {
    expect(abreOMenu(tecla('ContextMenu'))).toBe(true);
    expect(abreOMenu(tecla('F10', { shiftKey: true }))).toBe(true);
  });

  it('F10 sozinho, com Ctrl ou com Alt não abre; outras teclas também não', () => {
    expect(abreOMenu(tecla('F10'))).toBe(false);
    expect(abreOMenu(tecla('F10', { shiftKey: true, ctrlKey: true }))).toBe(false);
    expect(abreOMenu(tecla('F10', { shiftKey: true, altKey: true }))).toBe(false);
    expect(abreOMenu(tecla('ContextMenu', { altKey: true }))).toBe(false);
    expect(abreOMenu(tecla('Enter'))).toBe(false);
  });
});

describe('proximaCorPelaTecla: setas do grupo de 8 cores', () => {
  it('direita e baixo avançam, esquerda e cima voltam, dando a volta; Home e End vão às pontas', () => {
    expect(proximaCorPelaTecla('ArrowRight', 'c1')).toBe('c2');
    expect(proximaCorPelaTecla('ArrowDown', 'c8')).toBe('c1');
    expect(proximaCorPelaTecla('ArrowLeft', 'c1')).toBe('c8');
    expect(proximaCorPelaTecla('ArrowUp', 'c3')).toBe('c2');
    expect(proximaCorPelaTecla('Home', 'c5')).toBe('c1');
    expect(proximaCorPelaTecla('End', 'c5')).toBe('c8');
  });

  it('outras teclas: null', () => {
    expect(proximaCorPelaTecla('Enter', 'c1')).toBeNull();
    expect(proximaCorPelaTecla('a', 'c1')).toBeNull();
  });
});
