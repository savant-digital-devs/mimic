// Apoio dos testes que criam terminais pela ponte de teste da interface e olham o xterm.
import { resolve } from 'node:path';
import type { Page } from '@playwright/test';
import type { MimicAberto } from './abrir-mimic';

/** Pasta dos programas de teste. Os testes de carga passam a própria cópia para a linha de comando ficar única. */
export const PASTA_DOS_PROGRAMAS = resolve('testes', 'programas');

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
