import { describe, expect, it } from 'vitest';
import type { SituacaoDaConta } from '../../compartilhado/contas/contrato';
import { agruparPorProvedor, apelidoSugerido, contaDaBarra, faixaDeUso, formatarDuracao, formatarLeitura, formatarReinicio, limitarPercentual, nomeDaConta, rotuloDaSemana, rotuloDaSessao, textoDoEstado } from './contas-dados';

const conta = (parcial: Partial<SituacaoDaConta>): SituacaoDaConta => ({
  id: 'claude-padrao',
  provedor: 'claude',
  apelido: 'Conta do sistema',
  padrao: true,
  ativa: false,
  estado: 'conectada',
  email: null,
  plano: null,
  sessao: null,
  semana: null,
  semanaDoModelo: null,
  lidoEm: null,
  ...parcial,
});

describe('faixas e percentuais', () => {
  it.each([
    [0, 'ok'],
    [69, 'ok'],
    [70, 'aviso'],
    [89.6, 'erro'],
    [100, 'erro'],
  ] as const)('%s%% é %s', (percentual, faixa) => expect(faixaDeUso(percentual)).toBe(faixa));
  it('prende o percentual entre 0 e 100 e arredonda', () => {
    expect([limitarPercentual(-3), limitarPercentual(42.4), limitarPercentual(140), limitarPercentual(Number.NaN)]).toEqual([0, 42, 100, 0]);
  });
});

describe('tempos', () => {
  it('formata durações', () => {
    expect([formatarDuracao(0.5), formatarDuracao(45), formatarDuracao(60), formatarDuracao(134), formatarDuracao(1440 + 120)]).toEqual(['menos de 1 min', '45 min', '1 h', '2 h 14 min', '1 d 2 h']);
  });
  it('"reinicia em" conta a partir de agora, e some quando o provedor não disse', () => {
    const agora = 1_000_000;
    expect(formatarReinicio(agora + 90 * 60_000, agora)).toBe('reinicia em 1 h 30 min');
    expect(formatarReinicio(agora - 1, agora)).toBe('reinicia agora');
    expect(formatarReinicio(null, agora)).toBe('');
  });
  it('"lido há"', () => {
    expect(formatarLeitura(1_000, 20_000)).toBe('lido agora');
    expect(formatarLeitura(0, 3 * 60_000)).toBe('lido há 3 min');
    expect(formatarLeitura(null, 0)).toBe('');
  });
});

describe('textos da conta', () => {
  it('nome, sessão e semana', () => {
    expect(nomeDaConta({ provedor: 'codex', apelido: 'Conta 2' })).toBe('Codex · Conta 2');
    expect(rotuloDaSessao({ percentual: 61.7, reiniciaEm: null })).toBe('62% da sessão atual (5 h)');
    expect(rotuloDaSemana({ percentual: 8, reiniciaEm: null })).toBe('8% do limite semanal');
  });
  it('cada estado tem a sua frase; conectada não tem', () => {
    expect(textoDoEstado({ provedor: 'claude', estado: 'conectada' })).toBe('');
    expect(textoDoEstado({ provedor: 'codex', estado: 'sem-programa' })).toBe('O Codex não está instalado neste computador.');
    expect(textoDoEstado({ provedor: 'claude', estado: 'expirada' })).toContain('Claude Code');
  });
});

describe('qual conta aparece e como agrupa', () => {
  const contas = [conta({ id: 'codex-1', provedor: 'codex', apelido: 'Conta 1', padrao: false, ativa: true }), conta({ id: 'claude-padrao' }), conta({ id: 'claude-1', apelido: 'Conta 2', padrao: false, ativa: true })];
  it('a barra mostra a conta do Claude em uso', () => {
    expect(contaDaBarra(contas)?.id).toBe('claude-1');
    expect(contaDaBarra([contas[0]!])?.id).toBe('codex-1');
    expect(contaDaBarra([])).toBeNull();
  });
  it('agrupa Claude antes de Codex e omite provedor sem conta', () => {
    expect(agruparPorProvedor(contas).map((g) => [g.provedor.id, g.contas.map((c) => c.id)])).toEqual([
      ['claude', ['claude-padrao', 'claude-1']],
      ['codex', ['codex-1']],
    ]);
  });
  it('sugere um apelido que ainda não existe', () => {
    expect(apelidoSugerido(contas, 'claude')).toBe('Conta 3');
    expect(apelidoSugerido(contas, 'codex')).toBe('Conta 2');
    expect(apelidoSugerido([], 'codex')).toBe('Conta 1');
  });
});
