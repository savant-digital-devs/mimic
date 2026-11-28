import { describe, expect, it, vi } from 'vitest';
import { fecharOWorkspace } from '../../compartilhado/textos';
import type { AbaDoEditor } from '../editor/estado-do-editor';
import type { RetratoDosTerminais } from '../terminal/estado-dos-terminais';
import { coletarPendencias, criarCoordenadorDoFechamento, type AlvoDoFechamento } from './coordenador';

// F-17 (R-17.15, CA-17.17): fechar um workspace passa pelo coordenador do fechamento de F-14 numa confirmação única, com as
// pendências (abas sujas, terminais em execução) de todos os projetos dele; cancelar não fecha nada; confirmar fecha o workspace.

const aba = (id: string, extra: Partial<AbaDoEditor> = {}): AbaDoEditor => ({ id, tipo: 'texto', nome: `${id}.txt`, suja: false, ...extra }) as unknown as AbaDoEditor;
const terminais = (porProjeto: Record<string, Array<{ id: string; emExecucao: boolean }>>): RetratoDosTerminais =>
  ({
    porProjeto: new Map(Object.entries(porProjeto).map(([projetoId, abas]) => [projetoId, { abas: abas.map((a) => ({ ...a, estado: 'vivo', titulo: a.id, nome: a.id })) }])),
  }) as unknown as RetratoDosTerminais;

const PROJETOS = [
  { id: 'a1', nome: 'api' },
  { id: 'a2', nome: 'web' },
  { id: 'b1', nome: 'outro' },
];
const WORKSPACE: AlvoDoFechamento = { tipo: 'workspace', workspaceId: 'w1', nome: 'Casa', projetoIds: ['a1', 'a2'] };

function montar(abas: Record<string, AbaDoEditor[]>, execucao: Record<string, Array<{ id: string; emExecucao: boolean }>>) {
  const executar = vi.fn(async () => true);
  const gravarDoProjeto = vi.fn(async (projetoId: string) => void projetoId);
  const coordenador = criarCoordenadorDoFechamento({
    editor: {
      obter: () => ({ porProjeto: new Map(Object.entries(abas).map(([id, lista]) => [id, { abas: lista }])) }) as never,
      aba: () => undefined,
      salvar: async () => true,
      esperarGravacoes: async () => undefined,
    },
    automatico: { ligado: () => true, gravarTodas: async () => undefined, gravarDoProjeto },
    terminais: () => terminais(execucao),
    projetos: () => PROJETOS,
    executar,
    esperar: () => new Promise<void>(() => undefined),
  });
  return { coordenador, executar, gravarDoProjeto };
}

describe('fechar workspace (R-17.15)', () => {
  it('as pendências são as dos projetos do workspace, e só delas', () => {
    const pendencias = coletarPendencias(WORKSPACE, {
      abas: new Map([
        ['a1', { abas: [aba('x', { suja: true })] }],
        ['b1', { abas: [aba('y', { suja: true })] }],
      ]),
      terminais: terminais({ a2: [{ id: 't1', emExecucao: true }], b1: [{ id: 't2', emExecucao: true }] }),
      projetos: PROJETOS,
    });
    expect(pendencias.map((p) => [p.projetoId, p.arquivos.length, p.terminais.length])).toEqual([
      ['a1', 1, 0],
      ['a2', 0, 1],
    ]);
  });

  it('CA-17.17: uma confirmação só com aba suja e terminal; cancelar não fecha; confirmar fecha o workspace uma vez', async () => {
    const { coordenador, executar, gravarDoProjeto } = montar({ a1: [aba('x', { suja: true })] }, { a2: [{ id: 't1', emExecucao: true }] });
    const pedido = coordenador.pedir(WORKSPACE);
    await vi.waitFor(() => expect(coordenador.obter()).not.toBeNull());
    expect(gravarDoProjeto.mock.calls.map((c) => c[0])).toEqual(['a1', 'a2']);
    expect(coordenador.obter()!.projetos.map((p) => p.projetoId)).toEqual(['a1', 'a2']);
    coordenador.responder('cancelar');
    await expect(pedido).resolves.toBe(false);
    expect(executar).not.toHaveBeenCalled();

    const outro = coordenador.pedir(WORKSPACE);
    await vi.waitFor(() => expect(coordenador.obter()).not.toBeNull());
    coordenador.responder('sem-salvar');
    await expect(outro).resolves.toBe(true);
    expect(executar).toHaveBeenCalledTimes(1);
    expect(executar).toHaveBeenCalledWith(WORKSPACE);
  });

  it('sem pendência também pergunta (a confirmação é única e sempre aparece)', async () => {
    const { coordenador, executar } = montar({}, {});
    const pedido = coordenador.pedir(WORKSPACE);
    await vi.waitFor(() => expect(coordenador.obter()).not.toBeNull());
    expect(coordenador.obter()!.projetos).toEqual([]);
    expect(executar).not.toHaveBeenCalled();
    coordenador.responder('sem-salvar');
    await expect(pedido).resolves.toBe(true);
  });

  it('o título: plural, singular e workspace vazio', () => {
    expect(fecharOWorkspace('Casa', 2)).toBe('Fechar o workspace Casa e os 2 projetos dele?');
    expect(fecharOWorkspace('Casa', 1)).toBe('Fechar o workspace Casa e o projeto dele?');
    expect(fecharOWorkspace('Casa', 0)).toBe('Fechar o workspace Casa?');
  });
});
