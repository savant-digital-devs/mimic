import { describe, expect, it } from 'vitest';
import { ok } from '../../compartilhado/erros';
import type { ConteudoDaPasta } from '../arquivos/pasta-para-indice';
import { criarIndiceDeArquivos, type DependenciasDoIndice } from './indice-de-arquivos';

const DISCO: Record<string, ConteudoDaPasta> = {
  '': { arquivos: ['a.ts', 'LEIA.md'], pastas: ['src', 'node_modules'] },
  src: { arquivos: ['b.ts'], pastas: ['sub'] },
  'src\\sub': { arquivos: ['c.ts'], pastas: [] },
};

function montar() {
  const deps = {
    servico: { raizDe: (projetoId: string) => (projetoId === 'p1' ? 'C:\\raiz' : null), visao: () => ({ projetos: [], ativoId: null }), aoMudar: () => () => undefined },
    gerente: { aoEventosDeDisco: () => () => undefined, estado: () => 'ativa' },
    ler: (_raiz: string, relativo: string) => Promise.resolve(ok(DISCO[relativo] ?? { arquivos: [], pastas: [] })),
  } as unknown as DependenciasDoIndice;
  const indice = criarIndiceDeArquivos(deps);
  const pronto = new Promise<void>((resolver) => {
    indice.aoMudar((mudanca) => {
      if (mudanca.estado === 'pronto') resolver();
    });
  });
  return { indice, pronto };
}

describe('índice de arquivos: lista para a pesquisa global (D-274)', () => {
  it('a primeira chamada começa a montar e responde indexando, vazia', () => {
    const { indice } = montar();
    expect(indice.listar('p1', 'pasta')).toEqual({ ok: true, valor: { estado: 'indexando', arquivos: [], pastas: [], limitado: false } });
    indice.encerrar();
  });

  it('pronta, lista os arquivos e as pastas percorridas, sem a raiz nem as pastas ignoradas', async () => {
    const { indice, pronto } = montar();
    indice.listar('p1', 'pasta');
    await pronto;
    const lista = indice.listar('p1', 'pasta');
    expect(lista.ok && lista.valor.estado).toBe('pronto');
    if (!lista.ok) return;
    expect(lista.valor.arquivos.map((c) => c.caminho).sort()).toEqual(['LEIA.md', 'a.ts', 'src\\b.ts', 'src\\sub\\c.ts']);
    expect(lista.valor.pastas.map((c) => c.caminho).sort()).toEqual(['src', 'src\\sub']);
    expect(lista.valor.limitado).toBe(false);
    indice.encerrar();
  });

  it('projeto que não existe volta não encontrado', () => {
    const { indice } = montar();
    expect(indice.listar('outro', 'pasta')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    indice.encerrar();
  });

  it('a busca por nome continua igual depois da extração da lista', async () => {
    const { indice, pronto } = montar();
    indice.buscar('p1', 'pasta', 'sub');
    await pronto;
    const resposta = indice.buscar('p1', 'pasta', 'sub');
    expect(resposta.ok && resposta.valor.resultados[0]).toBe('src\\sub\\c.ts');
    indice.encerrar();
  });
});
