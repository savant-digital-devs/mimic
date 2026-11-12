import { describe, expect, it, vi } from 'vitest';
import { definirCanaisDeTeste } from '../../compartilhado/canais-teste';
import { criarSistemaDeTeste } from '../sistema/sistema-de-teste';
import type { ProjetosDeTeste } from './projetos-de-teste';
import type { Registro } from './registrar';
import { instalarIpcDeTeste } from './teste';

type Tratador = (entrada: unknown) => Promise<unknown> | unknown;

function montar(comControle = true) {
  const tratadores = new Map<string, Tratador>();
  const registro = { registrarCanal: (canal: { nome: string }, tratar: Tratador) => void tratadores.set(canal.nome, tratar) } as unknown as Registro;
  const { sistema, controle } = criarSistemaDeTeste();
  instalarIpcDeTeste(registro, {
    supervisor: {} as never,
    contagemDeBarradas: () => 0,
    projetos: new Map() as ProjetosDeTeste,
    controleDoSistema: comControle ? controle : undefined,
  });
  return { tratadores, sistema, controle };
}

describe('canais de teste do Sistema', () => {
  it('os quatro canais existem no contrato de teste', () => {
    const canais = definirCanaisDeTeste();
    expect(Object.keys(canais)).toEqual(expect.arrayContaining(['sistemaProximaPasta', 'sistemaSegurarSeletor', 'sistemaLiberarSeletor', 'sistemaChamadas']));
  });

  it('proximaPasta, chamadas e o seletor segurado passam pelo controle guardado', async () => {
    const { tratadores, sistema } = montar();
    expect(await tratadores.get('teste.sistemaProximaPasta')?.({ caminho: 'C:\\p\\loja' })).toEqual({ ok: true, valor: null });
    expect(await sistema.escolherPasta()).toBe('C:\\p\\loja');

    await tratadores.get('teste.sistemaSegurarSeletor')?.({});
    const aberto = sistema.escolherPasta();
    const outro = sistema.escolherPasta();
    expect(await tratadores.get('teste.sistemaLiberarSeletor')?.({ caminho: null })).toEqual({ ok: true, valor: null });
    expect(await aberto).toBeNull();
    expect(await outro).toBeNull();

    expect(await tratadores.get('teste.sistemaChamadas')?.({})).toEqual({
      ok: true,
      valor: { chamadas: [{ acao: 'escolherPasta', valor: '' }, { acao: 'escolherPasta', valor: '' }] },
    });
  });

  it('sem o controle (artefato sem substituto) os canais respondem falha, sem lançar', async () => {
    const { tratadores } = montar(false);
    const resposta = await tratadores.get('teste.sistemaChamadas')?.({});
    expect(resposta).toMatchObject({ ok: false });
    vi.restoreAllMocks();
  });
});
