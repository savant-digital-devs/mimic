import { describe, expect, it } from 'vitest';
import type { SituacaoDaConta } from '../../compartilhado/contas/contrato';
import { criarFonteDasContas, INTERVALO_DO_LOGIN_MS, INTERVALO_NORMAL_MS, type PortaDasContas } from './usar-contas';

const conta = (estado: SituacaoDaConta['estado']): SituacaoDaConta => ({ id: 'claude-1', provedor: 'claude', apelido: 'A', padrao: false, ativa: true, estado, email: null, plano: null, sessao: null, semana: null, semanaDoModelo: null, lidoEm: null });

function montar(contas: SituacaoDaConta[]) {
  const pedidos: Array<{ forcar: boolean }> = [];
  const esperas: number[] = [];
  let pendente: (() => void) | null = null;
  const porta: PortaDasContas = {
    listar: (e) => {
      pedidos.push(e);
      return Promise.resolve({ ok: true, valor: { contas } });
    },
    conectar: () => Promise.resolve({ ok: false, erro: { codigo: 'NAO_ENCONTRADO', mensagem: 'O Codex não está instalado neste computador.' } }),
    alterar: () => Promise.resolve({ ok: true, valor: null }),
  };
  const relogio = {
    definir: ((f: () => void, ms: number) => {
      esperas.push(ms);
      pendente = f;
      return 1;
    }) as unknown as typeof setTimeout,
    limpar: (() => (pendente = null)) as unknown as typeof clearTimeout,
  };
  return { fonte: criarFonteDasContas(porta, relogio), pedidos, esperas, disparar: () => pendente?.() };
}

const assentar = () => new Promise((r) => setTimeout(r, 0));

describe('fonte das contas', () => {
  it('lê ao ter quem mostre, de minuto em minuto, e para quando ninguém mostra', async () => {
    const t = montar([conta('conectada')]);
    const sair = t.fonte.assinar(() => undefined);
    await assentar();
    expect(t.fonte.estado()).toMatchObject({ carregando: false, contas: [{ id: 'claude-1' }] });
    expect(t.esperas).toEqual([INTERVALO_NORMAL_MS]);
    sair();
    t.disparar();
    expect(t.pedidos).toEqual([{ forcar: false }]);
  });
  it('com login aberto, lê a cada 2 s', async () => {
    const t = montar([conta('conectando')]);
    t.fonte.assinar(() => undefined);
    await assentar();
    expect(t.esperas).toEqual([INTERVALO_DO_LOGIN_MS]);
  });
  it('"Atualizar" força a leitura; a falha de uma ação vira aviso', async () => {
    const t = montar([]);
    t.fonte.assinar(() => undefined);
    await t.fonte.atualizar();
    expect(t.pedidos.at(-1)).toEqual({ forcar: true });
    expect(await t.fonte.conectar('codex', 'X')).toBe(false);
    expect(t.fonte.estado().aviso).toBe('O Codex não está instalado neste computador.');
  });
});
