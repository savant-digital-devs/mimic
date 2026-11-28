// terminais.json no supervisor de verdade (plano 20, tarefa 3): a aba criada chega ao arquivo em até 2,5 s (CA-19.10), o
// congelamento entra antes de qualquer terminal ser encerrado, e nem o encerramento nem a queda do processo de terminais
// limpam a sessão do Claude ou o "rodando" guardados (R-19.4). A pasta pessoal é sempre temporária: nunca o Claude real.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comElectron } from '../../apoio/electron-arnes';
import { pastaTemporaria } from '../../apoio/temporaria';

const CENARIO = 'testes/apoio/cenario-guardados.ts';
const SUBSTITUTO = resolve('testes/programas/claude-substituto.mjs');
const DORME = resolve('testes/programas/dorme.mjs');
const area = pastaTemporaria('mimic-guardados-');
const pastaProjeto = join(area, 'projeto');
const pastaDosDados = join(area, 'dados');
mkdirSync(pastaProjeto);
mkdirSync(pastaDosDados);
const casa = mkdtempSync(join(tmpdir(), 'mimic-casa-guardados-'));
const antes = process.env.USERPROFILE;
beforeAll(() => {
  process.env.USERPROFILE = casa;
});
afterAll(() => {
  if (antes === undefined) delete process.env.USERPROFILE;
  else process.env.USERPROFILE = antes;
  rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  rmSync(casa, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
});

// Um `claude` que sobe, fica uns 3 s no console e sai com erro sem gravar arquivo de sessão: como o Claude real quando a sessão
// não existe mais ("No conversation found"). Fora da pasta do projeto, para o resolvedor aceitá-lo.
const pastaDoClaudeQueFalha = join(area, 'bin-claude-que-falha');
mkdirSync(pastaDoClaudeQueFalha);
const CLAUDE_QUE_FALHA = join(pastaDoClaudeQueFalha, 'claude.cmd');
writeFileSync(CLAUDE_QUE_FALHA, ['@echo off', 'ping -n 4 127.0.0.1 >nul', 'echo No conversation found', 'exit /b 1', ''].join(String.fromCharCode(13, 10)));
const SESSAO = '33333333-3333-4333-8333-333333333333';

type Arquivo = { projetos: Record<string, { abaAtiva: number | null; abas: { numero: number; sessaoClaude: string | null; rodando: boolean }[] }> };

describe('terminais.json com o supervisor de verdade', () => {
  it('CA-19.10 @tempo: a aba criada e a ativa estão no arquivo em até 2,5 s', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto, pastaDosDados });
      // O evento de aba criada é o registro na hora; o prazo conta daí, com o shell ainda subindo.
      const aba = (await ponte.chamar('abrirAba')) as { id: string; numero: number };
      await ponte.chamar('ativar', aba.numero);
      const espera = (await ponte.chamar('esperarNoArquivo', 'aba-criada', 10_000)) as number | null;
      const arquivo = (await ponte.chamar('noArquivo')) as Arquivo;
      await ponte.chamar('encerrar');
      return { espera, arquivo };
    });
    expect(r.espera, 'a aba apareceu no arquivo').not.toBeNull();
    expect(r.espera).toBeLessThanOrEqual(2500);
    const entrada = Object.values(r.arquivo.projetos)[0]!;
    expect(entrada.abas.map((a) => a.numero)).toEqual([1]);
    expect(entrada.abaAtiva).toBe(1);
  }, 120_000);

  it('CA-19.3: antesDeEncerrar congela antes de qualquer terminal ser encerrado, e o encerramento não limpa sessão nem rodando', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto, pastaDosDados: join(area, 'dados-encerrar') });
      const aba = (await ponte.chamar('criarAba')) as { id: string; numero: number };
      await ponte.chamar('escrever', aba.id, `node "${SUBSTITUTO}"\r`);
      const sessao = (await ponte.chamar('esperarNoArquivo', 'sessao', 30_000)) as number | null;
      const rodando = (await ponte.chamar('esperarNoArquivo', 'rodando', 5000)) as number | null;
      const ordem = (await ponte.chamar('encerrar')) as string[];
      // Tempo para a gravação do congelamento e para qualquer gravação indevida depois do encerramento.
      await new Promise((resolver) => setTimeout(resolver, 3000));
      return { sessao, rodando, ordem, arquivo: (await ponte.chamar('noArquivo')) as Arquivo, congelado: await ponte.chamar('congelado') };
    });
    expect(r.sessao, 'a sessão chegou ao arquivo').not.toBeNull();
    expect(r.rodando, 'o rodando chegou ao arquivo').not.toBeNull();
    expect(r.congelado).toBe(true);
    // Ordem: o gancho primeiro, depois a leitura das sessões congelada, e só então os terminais passam a `encerrando`.
    expect(r.ordem[0]).toBe('antes-de-encerrar');
    expect(r.ordem[1]).toBe('sessoes-congeladas');
    expect(r.ordem.slice(2).every((evento) => evento.startsWith('encerrando:'))).toBe(true);
    const aba = Object.values(r.arquivo.projetos)[0]!.abas[0]!;
    expect(aba.sessaoClaude).toMatch(/^[0-9a-f-]{36}$/);
    expect(aba.rodando).toBe(true);
  }, 180_000);

  it('queda do processo de terminais fora do encerramento não limpa sessão nem rodando', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto, pastaDosDados: join(area, 'dados-queda') });
      const aba = (await ponte.chamar('criarAba')) as { id: string; numero: number };
      await ponte.chamar('escrever', aba.id, `node "${SUBSTITUTO}"\r`);
      await ponte.chamar('esperarNoArquivo', 'sessao', 30_000);
      await ponte.chamar('esperarNoArquivo', 'rodando', 5000);
      const antesDaQueda = (await ponte.chamar('noArquivo')) as Arquivo;
      const caiu = await ponte.chamar('derrubarProcessoDeTerminais', 20_000);
      await new Promise((resolver) => setTimeout(resolver, 4000));
      const depois = (await ponte.chamar('noArquivo')) as Arquivo;
      const estados = (await ponte.chamar('estadosDasAbas')) as string[];
      await ponte.chamar('encerrar');
      return { caiu, antesDaQueda, depois, estados };
    });
    expect(r.caiu).toBe(true);
    expect(r.estados).toEqual(['falha']);
    expect(r.depois).toEqual(r.antesDaQueda);
    const aba = Object.values(r.depois.projetos)[0]!.abas[0]!;
    expect(aba.sessaoClaude).not.toBeNull();
    expect(aba.rodando).toBe(true);
  }, 180_000);

  it('rodando: um programa qualquer em execução vai ao arquivo sem sessão do Claude', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto, pastaDosDados: join(area, 'dados-rodando') });
      const aba = (await ponte.chamar('criarAba')) as { id: string; numero: number };
      await ponte.chamar('escrever', aba.id, `node "${DORME}"\r`);
      const rodando = (await ponte.chamar('esperarNoArquivo', 'rodando', 30_000)) as number | null;
      const arquivo = (await ponte.chamar('noArquivo')) as Arquivo;
      await ponte.chamar('encerrar');
      return { rodando, arquivo };
    });
    expect(r.rodando).not.toBeNull();
    expect(Object.values(r.arquivo.projetos)[0]!.abas[0]).toMatchObject({ rodando: true, sessaoClaude: null });
  }, 120_000);

  it('I-1: a retomada que falha antes de o Claude registrar a sessão a tira do arquivo (na partida e pelo botão), e o shell segue vivo', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto, pastaDosDados: join(area, 'dados-retomada-falha'), pathNaFrente: [pastaDoClaudeQueFalha] });
      // Partida: a aba nasce com `--resume` e o Claude cai.
      await ponte.chamar('restaurar', [{ numero: 1, sessaoClaude: SESSAO, rodando: true }], CLAUDE_QUE_FALHA);
      const comSessao = (await ponte.chamar('esperarNoArquivo', 'sessao', 10_000)) as number | null;
      const naPartida = (await ponte.chamar('esperarNoArquivo', 'sem-sessao', 40_000)) as number | null;
      const estadosNaPartida = (await ponte.chamar('estadosDasAbas')) as string[];
      await ponte.chamar('encerrar');
      return { comSessao, naPartida, estadosNaPartida };
    });
    // Botão: a aba volta com a faixa (sem `claude` na partida) e "Retomar sessão do Claude" abre o shell com `--resume`.
    const b = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto, pastaDosDados: join(area, 'dados-retomada-falha-botao'), pathNaFrente: [pastaDoClaudeQueFalha] });
      const [id] = (await ponte.chamar('restaurar', [{ numero: 1, sessaoClaude: SESSAO, rodando: true }], null)) as string[];
      const antesDoBotao = (await ponte.chamar('esperarNoArquivo', 'sessao', 10_000)) as number | null;
      const novo = await ponte.chamar('retomar', id);
      const peloBotao = (await ponte.chamar('esperarNoArquivo', 'sem-sessao', 40_000)) as number | null;
      const estadosPeloBotao = (await ponte.chamar('estadosDasAbas')) as string[];
      await ponte.chamar('encerrar');
      return { antesDoBotao, novo, peloBotao, estadosPeloBotao };
    });
    expect(r.comSessao, 'a sessão semeada foi ao arquivo').not.toBeNull();
    expect(r.naPartida, 'a sessão saiu do arquivo depois da retomada que falhou na partida').not.toBeNull();
    expect(r.estadosNaPartida).toEqual(['vivo']);
    expect(b.antesDoBotao).not.toBeNull();
    expect(b.novo, 'o botão retomou').not.toBeNull();
    expect(b.peloBotao, 'a sessão saiu do arquivo depois da retomada que falhou pelo botão').not.toBeNull();
    expect(b.estadosPeloBotao).toEqual(['vivo']);
  }, 240_000);
});
