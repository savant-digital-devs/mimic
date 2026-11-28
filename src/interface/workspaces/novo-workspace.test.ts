import { describe, expect, it } from 'vitest';
import type { WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import { corPadraoDoWorkspace, desmarcarTodos, marcarTodos, marcasIniciais, perfilPreSelecionado, situacaoDoItem, type ItemAchado } from './novo-workspace';

// F-17 (R-17.9): o que o diálogo "Novo workspace" decide sem tela: as marcas iniciais da lista dos repositórios achados, "Marcar
// todos" e "Desmarcar todos", o perfil pré-selecionado pela maioria dos marcados, o texto da situação de cada item e a cor padrão.

const item = (nome: string, repositorio: string | null, situacao: ItemAchado['situacao'] = 'livre', workspace?: ItemAchado['workspace']): ItemAchado => ({
  nome,
  repositorio,
  situacao,
  ...(workspace ? { workspace } : {}),
});

function workspace(id: string, nome: string, extra: Partial<WorkspaceNaBarra> = {}): WorkspaceNaBarra {
  return { id, nome, icone: 'pasta', cor: 'c1', tema: 'padrao', perfil: null, pastaRaiz: null, projetoIds: [], indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 }, ...extra };
}

describe('marcas da lista (R-17.9)', () => {
  const itens = [item('livre', null), item('geral', null, 'em-geral'), item('outro', null, 'em-outro', { nome: 'Casa', pastaRaiz: null })];

  it('livre vem marcado; "Mover de Geral" desmarcado e marcável; o de outro workspace bloqueado e desmarcado', () => {
    expect(marcasIniciais(itens)).toEqual([true, false, false]);
  });

  it('"Marcar todos" marca os marcáveis (também os de Geral) e nunca o bloqueado; "Desmarcar todos" tira todas', () => {
    expect(marcarTodos(itens)).toEqual([true, true, false]);
    expect(desmarcarTodos(itens)).toEqual([false, false, false]);
  });
});

describe('perfilPreSelecionado (R-17.9)', () => {
  const perfis = [
    { nome: 'trabalho', owners: ['ACME'] },
    { nome: 'pessoal', owners: ['outra', 'Eu'] },
  ];
  const itens = [item('r1', 'acme/r1'), item('r2', 'acme/r2'), item('r3', 'outra/r3'), item('r4', null)];

  it('CA-17.22: o perfil cujo owner (sem distinguir caixa) casa com o dono da maioria dos marcados', () => {
    expect(perfilPreSelecionado(itens, [true, true, true, false], perfis)).toBe('trabalho');
    expect(perfilPreSelecionado(itens, [false, false, true, false], perfis)).toBe('pessoal');
  });

  it('CA-17.22: maioria é mais da metade dos marcados (os sem origin contam): 2 de 4 não pré-seleciona', () => {
    expect(perfilPreSelecionado(itens, [true, true, true, true], perfis)).toBeNull();
    expect(perfilPreSelecionado(itens, [true, false, false, true], perfis)).toBeNull();
    const cinco = [item('a', 'acme/a'), item('b', 'acme/b'), item('c', 'outra/c'), item('d', null), item('e', null)];
    expect(perfilPreSelecionado(cinco, [true, true, true, true, true], perfis)).toBeNull();
  });

  it('empate, nenhum dono que case, nada marcado ou sem perfil: Nenhum (null)', () => {
    expect(perfilPreSelecionado(itens, [true, false, true, false], perfis)).toBeNull();
    expect(perfilPreSelecionado(itens, [false, false, false, true], perfis)).toBeNull();
    expect(perfilPreSelecionado(itens, [false, false, false, false], perfis)).toBeNull();
    expect(perfilPreSelecionado(itens, [true, true, true, true], [])).toBeNull();
  });

  it('dono em outra caixa no endereço também casa', () => {
    expect(perfilPreSelecionado([item('x', 'Acme/X')], [true], perfis)).toBe('trabalho');
  });
});

describe('situacaoDoItem (R-17.9, Review Focus)', () => {
  it('"Mover de Geral"; "Já está no workspace <nome>"; livre sem texto', () => {
    const abertos = [workspace('w1', 'Casa', { pastaRaiz: 'C:\\casa' }), workspace('w2', 'Trabalho')];
    expect(situacaoDoItem(item('a', null), abertos)).toBeNull();
    expect(situacaoDoItem(item('a', null, 'em-geral'), abertos)).toBe('Mover de Geral');
    expect(situacaoDoItem(item('a', null, 'em-outro', { nome: 'Casa', pastaRaiz: 'C:\\casa' }), abertos)).toBe('Já está no workspace Casa');
  });

  it('dois workspaces com o mesmo nome: a pasta-raiz entra para distinguir', () => {
    const abertos = [workspace('w1', 'Casa', { pastaRaiz: 'C:\\casa' }), workspace('w2', ' casa ', { pastaRaiz: 'D:\\outra' })];
    expect(situacaoDoItem(item('a', null, 'em-outro', { nome: 'Casa', pastaRaiz: 'C:\\casa' }), abertos)).toBe('Já está no workspace Casa · C:\\casa');
    // Sem pasta-raiz para mostrar, fica só o nome.
    expect(situacaoDoItem(item('a', null, 'em-outro', { nome: 'Casa', pastaRaiz: null }), abertos)).toBe('Já está no workspace Casa');
  });
});

describe('corPadraoDoWorkspace (R-17.9: a regra de R-01.6 aplicada aos workspaces)', () => {
  it('a menor chave livre entre os workspaces abertos', () => {
    expect(corPadraoDoWorkspace([])).toBe('c1');
    expect(corPadraoDoWorkspace([workspace('a', 'A', { cor: 'c1' }), workspace('b', 'B', { cor: 'c3' })])).toBe('c2');
  });
});
