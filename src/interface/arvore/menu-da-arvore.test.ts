import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiMimic } from '../../compartilhado/canais';
import { motivoDe, ok, type Resultado } from '../../compartilhado/erros';
import {
  ATUALIZAR,
  COPIAR_CAMINHO,
  COPIAR_CAMINHO_RELATIVO,
  falhaAoAtualizarArvore,
  falhaAoCopiarCaminho,
  falhaAoMostrarNoExplorer,
  MENU_DA_ARVORE,
  MENU_DO_ITEM,
  MOSTRAR_NO_EXPLORER,
} from '../../compartilhado/textos';
import { acoesDoPrincipal, type AcoesDaArvore } from './acoes-da-arvore';
import { escolherNoMenu, itensDoMenu, PERGUNTAR_AO_KAISER, rotuloDoMenu } from './menu-da-arvore';
import type { PedidoDeMenu } from './pedido-de-menu';

// Plano 04, tarefa 9 (dívida D-143): o que o menu da árvore oferece e o que cada escolha manda ao principal, com ações falsas.

const BASE = { projetoId: 'p1', pastaId: 'f1' };
const ITEM: PedidoDeMenu['alvo'] = { tipo: 'item', relativo: 'src\\a.ts', tipoDoItem: 'arquivo', nome: 'a.ts' };
const VAZIO: PedidoDeMenu['alvo'] = { tipo: 'vazio' };

function acoesFalsas() {
  return {
    copiarCaminho: vi.fn(async (): Promise<Resultado<null>> => ok(null)),
    mostrarNoExplorer: vi.fn(async (): Promise<Resultado<null>> => ok(null)),
    atualizar: vi.fn(async (): Promise<Resultado<null>> => ok(null)),
  } satisfies AcoesDaArvore;
}

afterEach(() => vi.restoreAllMocks());

describe('CA-02.9: menu da árvore', () => {
  it('o pedido de item mostra Perguntar ao Kaiser (D-259), Copiar caminho, Copiar caminho relativo, Mostrar no Explorer e Atualizar, nessa ordem', () => {
    expect(itensDoMenu(ITEM)).toEqual([
      { id: 'kaiser', rotulo: PERGUNTAR_AO_KAISER },
      { id: 'copiar', rotulo: COPIAR_CAMINHO },
      { id: 'copiar-relativo', rotulo: COPIAR_CAMINHO_RELATIVO },
      { id: 'explorer', rotulo: MOSTRAR_NO_EXPLORER },
      { id: 'atualizar', rotulo: ATUALIZAR },
    ]);
    expect(itensDoMenu(ITEM).map((i) => i.rotulo)).toEqual(['Perguntar ao Kaiser…', 'Copiar caminho', 'Copiar caminho relativo', 'Mostrar no Explorer', 'Atualizar']);
    expect(rotuloDoMenu(ITEM)).toBe(MENU_DO_ITEM);
  });

  it('Copiar caminho relativo chama copiarCaminho com forma relativo e o relativo do item', async () => {
    const acoes = acoesFalsas();
    const avisar = vi.fn();
    await escolherNoMenu('copiar-relativo', ITEM, BASE, acoes, avisar);
    expect(acoes.copiarCaminho).toHaveBeenCalledTimes(1);
    expect(acoes.copiarCaminho).toHaveBeenCalledWith({ projetoId: 'p1', pastaId: 'f1', relativo: 'src\\a.ts', forma: 'relativo' });
    expect(acoes.mostrarNoExplorer).not.toHaveBeenCalled();
    expect(acoes.atualizar).not.toHaveBeenCalled();
    expect(avisar).not.toHaveBeenCalled();
  });
});

describe('CA-02.10: menu da árvore', () => {
  it('o pedido do espaço vazio mostra só Atualizar', () => {
    expect(itensDoMenu(VAZIO)).toEqual([{ id: 'atualizar', rotulo: ATUALIZAR }]);
    expect(rotuloDoMenu(VAZIO)).toBe(MENU_DA_ARVORE);
  });
});

describe('menu da árvore', () => {
  it('Copiar caminho manda a forma absoluto e o relativo; Mostrar no Explorer e Atualizar mandam só projeto, pasta e relativo', async () => {
    const acoes = acoesFalsas();
    const avisar = vi.fn();
    await escolherNoMenu('copiar', ITEM, BASE, acoes, avisar);
    await escolherNoMenu('explorer', ITEM, BASE, acoes, avisar);
    await escolherNoMenu('atualizar', ITEM, BASE, acoes, avisar);
    await escolherNoMenu('atualizar', VAZIO, BASE, acoes, avisar);
    expect(acoes.copiarCaminho.mock.calls).toEqual([[{ ...BASE, relativo: 'src\\a.ts', forma: 'absoluto' }]]);
    expect(acoes.mostrarNoExplorer.mock.calls).toEqual([[{ ...BASE, relativo: 'src\\a.ts' }]]);
    expect(acoes.atualizar.mock.calls).toEqual([[BASE], [BASE]]);
    expect(avisar).not.toHaveBeenCalled();
  });

  it('no espaço vazio as ações de item e uma escolha desconhecida não chamam nada', async () => {
    const acoes = acoesFalsas();
    await escolherNoMenu('copiar', VAZIO, BASE, acoes, vi.fn());
    await escolherNoMenu('explorer', VAZIO, BASE, acoes, vi.fn());
    await escolherNoMenu('apagar', ITEM, BASE, acoes, vi.fn());
    expect(acoes.copiarCaminho).not.toHaveBeenCalled();
    expect(acoes.mostrarNoExplorer).not.toHaveBeenCalled();
    expect(acoes.atualizar).not.toHaveBeenCalled();
  });

  it('o canal que rejeita (ou lança na hora) vira o aviso de erro da ação, com o motivo inesperado; a recusa do principal não', async () => {
    const erroNoConsole = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const acoes = acoesFalsas();
    acoes.copiarCaminho.mockRejectedValue(new Error('canal'));
    acoes.mostrarNoExplorer.mockImplementation(() => {
      throw new Error('ponte');
    });
    acoes.atualizar.mockRejectedValueOnce(new Error('canal')).mockResolvedValueOnce({ ok: false, erro: { codigo: 'ACESSO_NEGADO', mensagem: '' } });
    const avisar = vi.fn();
    await escolherNoMenu('copiar-relativo', ITEM, BASE, acoes, avisar);
    await escolherNoMenu('explorer', ITEM, BASE, acoes, avisar);
    await escolherNoMenu('atualizar', VAZIO, BASE, acoes, avisar);
    // A recusa (Resultado com erro) é avisada pelo principal, não aqui.
    await escolherNoMenu('atualizar', VAZIO, BASE, acoes, avisar);
    const motivo = motivoDe('INESPERADO');
    expect(avisar.mock.calls).toEqual([[falhaAoCopiarCaminho(motivo)], [falhaAoMostrarNoExplorer(motivo)], [falhaAoAtualizarArvore(motivo)]]);
    // No artefato de teste a rejeição também vai ao console.
    expect(erroNoConsole).toHaveBeenCalledTimes(3);
  });

  it('acoesDoPrincipal chama as funções fixas de window.mimic.arvore com o mesmo pedido', async () => {
    const arvore = acoesFalsas();
    const acoes = acoesDoPrincipal({ arvore } as unknown as ApiMimic);
    const pedido = { ...BASE, relativo: 'a', forma: 'relativo' as const };
    await acoes.copiarCaminho(pedido);
    await acoes.mostrarNoExplorer({ ...BASE, relativo: 'a' });
    await acoes.atualizar(BASE);
    expect(arvore.copiarCaminho).toHaveBeenCalledWith(pedido);
    expect(arvore.mostrarNoExplorer).toHaveBeenCalledWith({ ...BASE, relativo: 'a' });
    expect(arvore.atualizar).toHaveBeenCalledWith(BASE);
  });
});
