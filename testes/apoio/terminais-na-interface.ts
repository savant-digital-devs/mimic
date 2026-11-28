// Apoio dos testes que criam terminais pela ponte de teste da interface e olham o xterm.
import { copyFileSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Page } from '@playwright/test';
import type { MimicAberto } from './abrir-mimic';

/** Pasta dos programas de teste. Os testes de carga passam a própria cópia para a linha de comando ficar única. */
export const PASTA_DOS_PROGRAMAS = resolve('testes', 'programas');

/** Pasta do substituto do Claude (`claude.cmd`, que roda `claude-substituto.mjs` com node). */
export const PASTA_DO_CLAUDE_SUBSTITUTO = resolve('testes', 'programas', 'bin-claude');

/**
 * Pastas que o artefato de teste põe à frente do PATH dos terminais (MIMIC_TESTE_PATH_EXTRA): o substituto do Claude, a pasta dos
 * programas de teste (o `gh.cmd`, o substituto do `gh`) e uma
 * pasta com o node dos testes (ligação para este node.exe, ou cópia se a ligação falhar). O node vai junto porque o principal
 * tira do PATH toda pasta com um Claude, e o node do sistema pode morar numa delas (o nvm põe o claude do npm ao lado do node).
 */
export function pathExtraDeTeste(pastaPessoal: string): string {
  const pastaDoNode = join(pastaPessoal, 'programas-de-teste');
  const node = join(pastaDoNode, 'node.exe');
  if (!existsSync(node)) {
    mkdirSync(pastaDoNode, { recursive: true });
    try {
      linkSync(process.execPath, node);
    } catch {
      copyFileSync(process.execPath, node);
    }
  }
  return `${PASTA_DO_CLAUDE_SUBSTITUTO};${PASTA_DOS_PROGRAMAS};${pastaDoNode}`;
}

/** O que o substituto grava em `<pasta pessoal>\.claude\sessions\<pid>.json`. */
export interface SessaoDoSubstituto {
  pid: number;
  sessionId: string;
  procStart: string;
  status?: string;
  waitingFor?: string;
}

/** As sessões gravadas pelo substituto na pasta pessoal temporária (arquivo ilegível no meio da escrita é pulado). */
export function sessoesDoClaude(pastaPessoal: string): SessaoDoSubstituto[] {
  const pasta = join(pastaPessoal, '.claude', 'sessions');
  if (!existsSync(pasta)) return [];
  const sessoes: SessaoDoSubstituto[] = [];
  for (const nome of readdirSync(pasta).filter((n) => n.endsWith('.json'))) {
    try {
      sessoes.push(JSON.parse(readFileSync(join(pasta, nome), 'utf8')) as SessaoDoSubstituto);
    } catch {
      // Lido no meio da escrita: a próxima leitura pega.
    }
  }
  return sessoes;
}

/** Cada chamada ao substituto, na ordem: o pid dele e os argumentos recebidos. */
export function chamadasDoClaude(pastaPessoal: string): { pid: number; args: string[] }[] {
  const arquivo = join(pastaPessoal, 'claude-registro.jsonl');
  if (!existsSync(arquivo)) return [];
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => JSON.parse(linha) as { pid: number; args: string[] });
}

/** Arquivo-sinal para o substituto: "sair" (sai com 0) ou "trocar" (nova sessão, mesmo pid). O primeiro que vê consome. */
export function sinalizarClaude(pastaPessoal: string, sinal: 'sair' | 'trocar'): void {
  writeFileSync(join(pastaPessoal, `claude-${sinal}`), '');
}

/** O substituto regrava o `status` da sessão (`busy`, `idle` ou `waiting`, este com `waitingFor`) e consome o sinal. */
export function definirStatusDoClaude(pastaPessoal: string, status: 'busy' | 'idle' | 'waiting'): void {
  writeFileSync(join(pastaPessoal, 'claude-status'), status);
}

/** Argumentos do pwsh para rodar um programa .mjs de testes/programas com node. */
export function argumentosParaPrograma(pastaDeProgramas: string, programa: string, ...argumentos: (string | number)[]): string[] {
  const caminho = resolve(pastaDeProgramas, programa).replaceAll("'", "''");
  return ['-NoLogo', '-NoProfile', '-Command', `& node '${caminho}' ${argumentos.join(' ')}`];
}

export async function esperarPonte(janela: Page): Promise<void> {
  await janela.waitForFunction(() => window.mimicTeste?.registrada() === true);
}

export async function criarTerminal(janela: Page, args: string[]): Promise<string> {
  return (await janela.evaluate((a) => window.mimicTeste!.criarTerminal(a), args)).id;
}

export async function mostrar(janela: Page, terminalId: string | null): Promise<void> {
  await janela.evaluate((id) => window.mimicTeste!.mostrarTerminal(id), terminalId);
}

export const texto = (janela: Page, terminalId: string) => janela.evaluate((id) => window.mimicTeste!.textoDoTerminal(id), terminalId);
export const tamanho = (janela: Page, terminalId: string) => janela.evaluate((id) => window.mimicTeste!.tamanhoDoTerminal(id), terminalId);
export const redimensionamentos = (janela: Page, terminalId: string) => janela.evaluate((id) => window.mimicTeste!.contarRedimensionamentos(id), terminalId);

export async function redimensionarJanela(mimic: MimicAberto, largura: number, altura: number): Promise<void> {
  await mimic.app.evaluate(({ BrowserWindow }, [l, a]) => BrowserWindow.getAllWindows()[0]!.setSize(l!, a!), [largura, altura]);
}
