import { describe, expect, it } from 'vitest';
import { traduzirResposta } from './gh-da-atualizacao';
import { criarServicoDeAtualizacao, ESPERA_DA_PRIMEIRA_VERIFICACAO_MS, INTERVALO_DE_VERIFICACAO_MS, type DependenciasDaAtualizacao, type RespostaDoGhParaAtualizacao } from './servico-de-atualizacao';

const SHA = 'c'.repeat(64);
const LANCAMENTOS = JSON.stringify([
  { tag_name: 'v0.18.0-alpha.1', published_at: '2026-12-01T00:00:00Z', assets: [{ name: 'Mimic-0.1.0-bbbbbbb-windows-x64.zip', digest: `sha256:${SHA}`, size: 200 * 1_048_576 }] },
  { tag_name: 'v0.17.0-alpha.2', published_at: '2026-11-25T00:00:00Z', assets: [{ name: 'Mimic-0.1.0-aaaaaaa-windows-x64.zip', digest: `sha256:${'d'.repeat(64)}`, size: 1 }] },
]);

function montar(parcial: Partial<DependenciasDaAtualizacao> = {}) {
  const chamadas: string[] = [];
  const agendadas: Array<{ tarefa: () => void; ms: number }> = [];
  const deps: DependenciasDaAtualizacao = {
    ligada: true,
    commit: 'aaaaaaa1234',
    lancamentos: () => Promise.resolve({ tipo: 'ok', texto: LANCAMENTOS }),
    baixar: (l) => {
      chamadas.push(`baixar ${l.etiqueta}`);
      return Promise.resolve({ tipo: 'ok', texto: '', arquivo: 'C:\\dados\\atualizacao\\x.zip' });
    },
    sha256: () => Promise.resolve(SHA),
    instalada: () => Promise.resolve(null),
    instalar: (_arquivo, nome) => {
      chamadas.push(`instalar ${nome}`);
      return Promise.resolve(`C:\\Programs\\Mimic\\versoes\\${nome}\\Mimic.exe`);
    },
    apagarDownload: (arquivo) => {
      chamadas.push(`apagar ${arquivo}`);
      return Promise.resolve();
    },
    reiniciar: (exe) => chamadas.push(`reiniciar ${exe}`),
    agendar: (tarefa, ms) => {
      agendadas.push({ tarefa, ms });
      return () => undefined;
    },
    ...parcial,
  };
  return { servico: criarServicoDeAtualizacao(deps), chamadas, agendadas };
}

describe('atualização automática', () => {
  it('desligada (desenvolvimento, teste, sem commit) não agenda nem consulta nada', async () => {
    const t = montar({ ligada: false, lancamentos: () => Promise.reject(new Error('não devia consultar')) });
    t.servico.iniciar();
    await t.servico.verificar();
    expect(t.agendadas).toEqual([]);
    expect(t.servico.estado().fase).toBe('desligada');
  });

  it('D-316: a versão nova chega a aoMudar com `nova` (o aviso do sino); quem ouve e lança não muda a atualização', async () => {
    const vistos: Array<string | null> = [];
    const t = montar({
      aoMudar: (estado) => {
        vistos.push(estado.nova);
        throw new Error('ouvinte quebrado');
      },
    });
    await t.servico.verificar();
    expect(vistos.at(-1)).toBe('0.18.0-alpha.1');
    expect(t.servico.estado().fase).toBe('disponivel');
  });

  it('confere 15 s depois de abrir e depois a cada 4 h', async () => {
    const t = montar();
    t.servico.iniciar();
    expect(t.agendadas.map((a) => a.ms)).toEqual([ESPERA_DA_PRIMEIRA_VERIFICACAO_MS]);
    t.agendadas[0]!.tarefa();
    await new Promise((r) => setTimeout(r, 0));
    expect(t.agendadas.map((a) => a.ms)).toEqual([ESPERA_DA_PRIMEIRA_VERIFICACAO_MS, INTERVALO_DE_VERIFICACAO_MS]);
  });

  it('versão nova: avisa e só baixa quando pedem; confere o SHA-256, instala, apaga o zip e reinicia na nova', async () => {
    const t = montar();
    await t.servico.verificar();
    expect(t.servico.estado()).toEqual({ fase: 'disponivel', atual: '0.17.0-alpha.2', nova: '0.18.0-alpha.1', tamanho: 200 * 1_048_576, mensagem: null });
    expect(t.chamadas).toEqual([]);
    await t.servico.baixar();
    expect(t.servico.estado().fase).toBe('pronta');
    expect(t.chamadas).toEqual(['baixar v0.18.0-alpha.1', 'instalar 0.18.0-alpha.1-bbbbbbb', 'apagar C:\\dados\\atualizacao\\x.zip']);
    t.servico.reiniciar();
    expect(t.chamadas.at(-1)).toBe('reiniciar C:\\Programs\\Mimic\\versoes\\0.18.0-alpha.1-bbbbbbb\\Mimic.exe');
  });

  it('SHA-256 diferente: não instala, apaga o zip e diz por quê', async () => {
    const t = montar({ sha256: () => Promise.resolve('e'.repeat(64)) });
    await t.servico.verificar();
    await t.servico.baixar();
    expect(t.servico.estado()).toMatchObject({ fase: 'falhou', mensagem: expect.stringContaining('não confere') });
    expect(t.chamadas).toEqual(['baixar v0.18.0-alpha.1', 'apagar C:\\dados\\atualizacao\\x.zip']);
  });

  it('versão já instalada (aberta pelo zip antigo, por exemplo) já aparece pronta', async () => {
    const t = montar({ instalada: () => Promise.resolve('C:\\v\\Mimic.exe') });
    await t.servico.verificar();
    expect(t.servico.estado().fase).toBe('pronta');
  });

  it('em dia, sem gh e sem login no gh', async () => {
    expect((await (async () => { const t = montar({ commit: 'bbbbbbb99' }); await t.servico.verificar(); return t.servico.estado(); })())).toMatchObject({ fase: 'em-dia', atual: '0.18.0-alpha.1' });
    for (const tipo of ['sem-gh', 'sem-login'] as const) {
      const t = montar({ lancamentos: () => Promise.resolve<RespostaDoGhParaAtualizacao>({ tipo }) });
      await t.servico.verificar();
      expect(t.servico.estado().fase).toBe(tipo);
    }
  });

  it('reiniciar sem versão pronta não faz nada', () => {
    const t = montar();
    t.servico.reiniciar();
    expect(t.chamadas).toEqual([]);
  });
});

describe('resposta do gh', () => {
  it('código 0 é ok; 4 ou "gh auth login" é sem login; sem gh; o resto falhou', () => {
    expect(traduzirResposta({ tipo: 'saiu', codigo: 0, saida: '[]', erro: '' })).toEqual({ tipo: 'ok', texto: '[]' });
    expect(traduzirResposta({ tipo: 'saiu', codigo: 4, saida: '', erro: '' })).toEqual({ tipo: 'sem-login' });
    expect(traduzirResposta({ tipo: 'saiu', codigo: 1, saida: '', erro: 'To get started with GitHub CLI, please run:  gh auth login' })).toEqual({ tipo: 'sem-login' });
    expect(traduzirResposta({ tipo: 'nao-encontrado' })).toEqual({ tipo: 'sem-gh' });
    expect(traduzirResposta({ tipo: 'saiu', codigo: 1, saida: '', erro: 'HTTP 500' })).toEqual({ tipo: 'falhou' });
    expect(traduzirResposta({ tipo: 'tempo-esgotado' })).toEqual({ tipo: 'falhou' });
  });
});

describe('falhas da verificação (D-281)', () => {
  it('a automática falha calada e tenta depois; pedida pela pessoa, aparece', async () => {
    const t = montar({ lancamentos: () => Promise.resolve<RespostaDoGhParaAtualizacao>({ tipo: 'falhou' }) });
    await t.servico.verificar();
    expect(t.servico.estado().fase).toBe('em-dia');
    await t.servico.verificar('pedida');
    expect(t.servico.estado().fase).toBe('falhou');
  });

  it('versão oferecida continua oferecida se a verificação seguinte falha', async () => {
    let falhar = false;
    const t = montar({ lancamentos: () => Promise.resolve<RespostaDoGhParaAtualizacao>(falhar ? { tipo: 'falhou' } : { tipo: 'ok', texto: LANCAMENTOS }) });
    await t.servico.verificar();
    falhar = true;
    await t.servico.verificar();
    expect(t.servico.estado()).toMatchObject({ fase: 'disponivel', nova: '0.18.0-alpha.1' });
  });

  it('nenhuma conta do gh enxerga o repositório: sem-acesso', async () => {
    const t = montar({ lancamentos: () => Promise.resolve<RespostaDoGhParaAtualizacao>({ tipo: 'sem-acesso' }) });
    await t.servico.verificar();
    expect(t.servico.estado().fase).toBe('sem-acesso');
  });
});
