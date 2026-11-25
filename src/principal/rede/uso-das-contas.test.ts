import { describe, expect, it, vi } from 'vitest';
import { cabecalhosDeUso, criarPedidoDeUso, DESTINOS_DE_USO, type TransporteDeUso } from './uso-das-contas';

vi.mock('../log/log', () => ({ registrar: () => undefined }));

describe('pedido de uso', () => {
  it('vai só ao destino fixo de cada provedor, com o token no Authorization', async () => {
    const chamadas: Array<[string, string, Record<string, string>]> = [];
    const transporte: TransporteDeUso = (host, caminho, cabecalhos) => {
      chamadas.push([host, caminho, cabecalhos]);
      return Promise.resolve({ estado: 200, texto: '{"five_hour":null}' });
    };
    const pedir = criarPedidoDeUso(transporte);
    expect(await pedir({ provedor: 'claude', token: 't1', contaDoProvedor: null })).toEqual({ tipo: 'ok', corpo: { five_hour: null } });
    await pedir({ provedor: 'codex', token: 't2', contaDoProvedor: 'acc' });
    expect(chamadas.map(([h, c]) => `${h}${c}`)).toEqual(['api.anthropic.com/api/oauth/usage', 'chatgpt.com/backend-api/wham/usage']);
    expect(chamadas[0]![2]).toMatchObject({ Authorization: 'Bearer t1', 'anthropic-beta': 'oauth-2025-04-20' });
    expect(chamadas[1]![2]).toMatchObject({ Authorization: 'Bearer t2', 'ChatGPT-Account-Id': 'acc' });
    expect(DESTINOS_DE_USO.claude.host).toBe('api.anthropic.com');
  });
  it('401 e 403 são recusa; outro código, erro de rede ou JSON quebrado é sem resposta', async () => {
    const com = (estado: number, texto = '{}') => criarPedidoDeUso(() => Promise.resolve({ estado, texto }))({ provedor: 'claude', token: 't', contaDoProvedor: null });
    expect(await com(401)).toEqual({ tipo: 'recusado' });
    expect(await com(403)).toEqual({ tipo: 'recusado' });
    expect(await com(500)).toEqual({ tipo: 'sem-resposta' });
    expect(await com(200, '<html>')).toEqual({ tipo: 'sem-resposta' });
    expect(await criarPedidoDeUso(() => Promise.reject(new Error('ECONNRESET')))({ provedor: 'codex', token: 't', contaDoProvedor: null })).toEqual({ tipo: 'sem-resposta' });
  });
  it('sem conta do ChatGPT, não manda o cabeçalho dela', () => {
    expect(cabecalhosDeUso({ provedor: 'codex', token: 't', contaDoProvedor: null })).not.toHaveProperty('ChatGPT-Account-Id');
  });
});
