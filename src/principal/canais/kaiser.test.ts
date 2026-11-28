import { describe, expect, it, vi } from 'vitest';
import type { Resultado } from '../../compartilhado/erros';
import type { Kaiser } from '../kaiser/sessoes-do-kaiser';
import { instalarIpcDoKaiser, type DependenciasDosCanaisDoKaiser } from './kaiser';
import { criarRegistro, type AlvoDeEvento, type EventoDoIpc } from './registrar';

vi.mock('../log/log', () => ({ registrar: vi.fn(), registrarErro: vi.fn() }));

// R-17.12 (achado I-4 da revisão final): a sessão do Kaiser roda `gh` e `git` no projeto, então leva a conta do perfil do
// workspace dele, resolvida a cada pergunta como nos terminais; sem os perfis lidos, não sobe (falha fechada).

function montar(contaDoGh: DependenciasDosCanaisDoKaiser['contaDoGh']) {
  const ouvintes = new Map<string, (evento: EventoDoIpc, entrada: unknown) => unknown>();
  const alvo: AlvoDeEvento = { send: () => undefined, postMessage: () => undefined };
  const registro = criarRegistro({ ipc: { handle: (nome, ouvinte) => void ouvintes.set(nome, ouvinte) }, remetenteValido: () => true, registrarLog: () => undefined, alvosDeEvento: () => [alvo] });
  const enviar = vi.fn<Kaiser['enviar']>(() => Promise.resolve('iniciado'));
  instalarIpcDoKaiser(registro, {
    raizDe: () => 'C:\\proj',
    existe: () => true,
    confiavel: () => true,
    contaDoGh,
    criar: () => ({ enviar, parar: () => undefined, pararTodas: () => undefined }),
  });
  const chamar = (entrada: unknown) =>
    Promise.resolve(ouvintes.get('kaiser.enviar')!({ sender: alvo, senderFrame: { url: 'app://bundle/index.html', parent: null } }, entrada)) as Promise<Resultado<unknown>>;
  return { chamar, enviar };
}

describe('kaiser.enviar e a conta do gh do projeto (R-17.12)', () => {
  it('a sessão sobe com a pasta do gh do perfil do workspace do projeto', async () => {
    const conta = vi.fn(() => ({ pasta: 'C:\\Users\\eu\\.config\\gh-trabalho' }));
    const t = montar(conta);
    expect(await t.chamar({ projetoId: 'p1', conversaId: 'c1', texto: 'oi' })).toEqual({ ok: true, valor: { estado: 'iniciado' } });
    expect(conta).toHaveBeenCalledWith('p1');
    expect(t.enviar).toHaveBeenCalledWith('c1', 'C:\\proj', 'oi', { pasta: 'C:\\Users\\eu\\.config\\gh-trabalho' });
  });

  it('sem os perfis lidos (a resolução lança), não sobe', async () => {
    const t = montar(() => {
      throw new Error('os perfis ainda não foram lidos');
    });
    expect(await t.chamar({ projetoId: 'p1', conversaId: 'c1', texto: 'oi' })).toMatchObject({ ok: false, erro: { codigo: 'INESPERADO' } });
    expect(t.enviar).not.toHaveBeenCalled();
  });
});
