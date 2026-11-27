// Apoio dos testes de "Continuar" (fatia 20, F-19): abas de terminal que voltam na partida e a sessão do Claude que retoma.
// Tudo com o substituto do Claude e a pasta pessoal temporária do `abrirMimic`: nunca o Claude real nem a pasta real.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import type { AbaDeTerminal } from '../../src/compartilhado/terminais/aba';
import type { MimicAberto } from './abrir-mimic';
import { fotografar, type ProcessoConferido } from './processos';
import { chamadasDoClaude, criarTerminal, esperarPonte, sessoesDoClaude } from './terminais-na-interface';

interface GanchosDoPrincipal {
  pidsDosShells(): { id: string; pid: number }[];
  sessaoDoClaude(terminalId: string): string | null;
  reiniciarSemRelancar(): void;
  encerrarSessaoDoWindows(): void;
}

/** As abas do projeto como o principal as publica, na ordem da barra. */
export async function abasDoProjeto(janela: Page, projetoId: string): Promise<AbaDeTerminal[]> {
  const resposta = (await janela.evaluate((id) => window.mimic.terminais.listar({ projetoId: id }), projetoId)) as { ok: boolean; valor?: AbaDeTerminal[] };
  return resposta.ok ? (resposta.valor ?? []) : [];
}

/** Espera todas as abas do projeto de pé (`vivo`) e devolve a lista. */
export async function esperarAbasVivas(janela: Page, projetoId: string, quantas: number, timeout = 60_000): Promise<AbaDeTerminal[]> {
  await expect.poll(async () => (await abasDoProjeto(janela, projetoId)).map((a) => a.estado), { timeout }).toEqual(Array.from({ length: quantas }, () => 'vivo'));
  return abasDoProjeto(janela, projetoId);
}

/** O shell de cada terminal (PID com a data de criação), pelo gancho de teste do principal. */
export async function shellsDosTerminais(mimic: MimicAberto): Promise<Map<string, ProcessoConferido>> {
  const pids = await mimic.app.evaluate(() => (globalThis as unknown as { mimicTeste: GanchosDoPrincipal }).mimicTeste.pidsDosShells());
  const foto = fotografar();
  const mapa = new Map<string, ProcessoConferido>();
  for (const { id, pid } of pids) {
    const processo = foto.find((p) => p.pid === pid);
    if (processo) mapa.set(id, { pid, criado: processo.criado });
  }
  return mapa;
}

/** A sessão do Claude que o principal leu para a aba, ou `null`. */
export function sessaoNaAba(mimic: MimicAberto, terminalId: string): Promise<string | null> {
  return mimic.app.evaluate((_electron, id) => (globalThis as unknown as { mimicTeste: GanchosDoPrincipal }).mimicTeste.sessaoDoClaude(id), terminalId);
}

/** Chama um gancho do principal sem esperar a resposta (o Mimic sai logo depois). */
export async function chamarGancho(mimic: MimicAberto, gancho: 'reiniciarSemRelancar' | 'encerrarSessaoDoWindows'): Promise<void> {
  await mimic.app.evaluate((_electron, nome) => {
    setTimeout(() => (globalThis as unknown as { mimicTeste: GanchosDoPrincipal }).mimicTeste[nome](), 0);
  }, gancho);
}

/**
 * Abre um terminal no projeto ativo rodando o substituto do Claude e espera a sessão dele chegar à aba. Devolve o id do
 * terminal, a sessão e o PID do substituto.
 */
export async function claudeNumaAba(mimic: MimicAberto): Promise<{ terminalId: string; sessao: string; pid: number }> {
  await esperarPonte(mimic.janela);
  const antes = chamadasDoClaude(mimic.pastaPessoal).length;
  const terminalId = await criarTerminal(mimic.janela, ['-NoLogo', '-NoExit', '-Command', 'claude']);
  let sessao = '';
  let pid = 0;
  await expect
    .poll(
      () => {
        const chamada = chamadasDoClaude(mimic.pastaPessoal)[antes];
        pid = chamada?.pid ?? 0;
        sessao = (chamada && sessoesDoClaude(mimic.pastaPessoal).find((s) => s.pid === chamada.pid)?.sessionId) ?? '';
        return sessao;
      },
      { timeout: 30_000 },
    )
    .not.toBe('');
  await expect.poll(() => sessaoNaAba(mimic, terminalId), { timeout: 15_000 }).toBe(sessao);
  return { terminalId, sessao, pid };
}

export interface Guardado {
  projetos: Record<string, { abaAtiva: number | null; abas: { numero: number; sessaoClaude: string | null; rodando: boolean }[] }>;
}

/** `terminais.json` como está no disco agora, ou `null`. */
export function guardadoNoDisco(pastaDados: string): Guardado | null {
  const arquivo = join(pastaDados, 'dados', 'terminais.json');
  if (!existsSync(arquivo)) return null;
  try {
    return JSON.parse(readFileSync(arquivo, 'utf8')) as Guardado;
  } catch {
    return null;
  }
}

/** Espera o arquivo ter a entrada do projeto como esperada (números, sessões e a ativa). */
export async function esperarGuardado(pastaDados: string, projetoId: string, esperado: { abaAtiva?: number | null; abas: { numero: number; sessaoClaude?: string | null }[] }): Promise<void> {
  await expect
    .poll(
      () => {
        const entrada = guardadoNoDisco(pastaDados)?.projetos[projetoId];
        if (!entrada) return null;
        return {
          ...(esperado.abaAtiva !== undefined ? { abaAtiva: entrada.abaAtiva } : {}),
          abas: entrada.abas.map((aba, i) => ({ numero: aba.numero, ...(esperado.abas[i]?.sessaoClaude !== undefined ? { sessaoClaude: aba.sessaoClaude } : {}) })),
        };
      },
      { timeout: 15_000 },
    )
    .toEqual(esperado);
}

/** Confere a confiança do projeto pelo canal (o gesto da pessoa no diálogo vira esta chamada). */
export async function confiar(janela: Page, projetoId: string): Promise<void> {
  await expect.poll(() => janela.evaluate((id) => window.mimic.projetos.confiar({ projetoId: id }), projetoId), { timeout: 15_000 }).toEqual({ ok: true, valor: null });
}

/** As chamadas ao substituto com `--resume <sessao>`. */
export function retomadasDe(pastaPessoal: string, sessao: string): { pid: number; args: string[] }[] {
  return chamadasDoClaude(pastaPessoal).filter((c) => c.args.length === 2 && c.args[0] === '--resume' && c.args[1] === sessao);
}

export const dormir = (ms: number): Promise<void> => new Promise((resolver) => setTimeout(resolver, ms));
