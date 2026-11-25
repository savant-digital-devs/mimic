import { describe, expect, it } from 'vitest';
import { lerUsoDoClaude, lerUsoDoCodex } from './ler-uso';

describe('lerUsoDoClaude', () => {
  it('sessão de 5 h, semana e o modelo mais gasto', () => {
    const uso = lerUsoDoClaude({
      five_hour: { utilization: 37.5, resets_at: '2026-11-25T18:00:00Z' },
      seven_day: { utilization: 12, resets_at: '2026-11-30T09:00:00+00:00' },
      seven_day_opus: { utilization: 3, resets_at: null },
      seven_day_sonnet: { utilization: 20, resets_at: null },
      seven_day_oauth_apps: null,
    });
    expect(uso).toEqual({
      sessao: { percentual: 37.5, reiniciaEm: Date.parse('2026-11-25T18:00:00Z') },
      semana: { percentual: 12, reiniciaEm: Date.parse('2026-11-30T09:00:00Z') },
      semanaDoModelo: { modelo: 'Sonnet', percentual: 20, reiniciaEm: null },
      plano: null,
    });
  });
  it('tolera campos faltando, nulos ou fora do lugar', () => {
    expect(lerUsoDoClaude({ five_hour: null, seven_day: { utilization: 140, resets_at: 'quando?' } })).toEqual({ sessao: null, semana: { percentual: 100, reiniciaEm: null }, semanaDoModelo: null, plano: null });
    expect(lerUsoDoClaude({ five_hour: { utilization: 'muito' } })).toBeNull();
    expect(lerUsoDoClaude(null)).toBeNull();
    expect(lerUsoDoClaude([1, 2])).toBeNull();
  });
});

describe('lerUsoDoCodex', () => {
  const agora = Date.parse('2026-11-25T12:00:00Z');
  it('janela primária é a sessão, a secundária a semana; o plano vem da resposta', () => {
    const uso = lerUsoDoCodex(
      {
        plan_type: 'plus',
        rate_limit: {
          primary_window: { used_percent: 41, limit_window_seconds: 18_000, reset_after_seconds: 600, reset_at: 1_795_000_000 },
          secondary_window: { used_percent: 9, limit_window_seconds: 604_800, reset_after_seconds: 3_600 },
        },
      },
      agora,
    );
    expect(uso).toEqual({ sessao: { percentual: 41, reiniciaEm: 1_795_000_000_000 }, semana: { percentual: 9, reiniciaEm: agora + 3_600_000 }, semanaDoModelo: null, plano: 'Plus' });
  });
  it('sem rate_limit não há uso', () => {
    expect(lerUsoDoCodex({ plan_type: 'pro' }, agora)).toBeNull();
    expect(lerUsoDoCodex({ rate_limit: { primary_window: null, secondary_window: null } }, agora)).toBeNull();
  });
});
