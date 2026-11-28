import { rmSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { abrirMimic, type MimicAberto, type OpcoesAbrirMimic } from './abrir-mimic';
import { montarProjetosJson } from './dados-do-mimic';
import type { AreaDaBarra } from './entrada-do-sistema';
import { criarProjeto, type ProjetoDeTeste } from './projeto-de-teste';
import { TITULO_DA_JANELA as MARCA } from './projetos-na-interface';
import { pastaTemporaria } from './temporaria';

// Apoio dos testes da barra de título (plano 03, tarefa 10): e2e (testes/e2e/janela) e entrada real (testes/entrada-real).

export { NOME_LONGO } from './nome-longo';
export { TITULO_DA_JANELA } from './projetos-na-interface';

export const barraDeTitulo = (janela: Page): Locator => janela.getByRole('banner', { name: 'Barra de título' });

export interface ProjetoNosDados {
  nome: string;
  cor: string;
  visao?: 'editor' | 'terminal' | 'dividir';
}

/**
 * Abre o Mimic com estes projetos gravados em `projetos.json` (o primeiro ativo), cada um numa pasta básica real.
 * `limpar` fecha o Mimic e apaga a pasta de dados e as dos projetos.
 */
export async function abrirComProjetos(projetos: ProjetoNosDados[], opcoes: Omit<OpcoesAbrirMimic, 'pastaDados'> = {}): Promise<{ mimic: MimicAberto; limpar(): Promise<void> }> {
  const pastaDados = pastaTemporaria('mimic-teste-barra-');
  const criados: ProjetoDeTeste[] = [];
  for (let i = 0; i < projetos.length; i++) criados.push(await criarProjeto('basico'));
  const json = montarProjetosJson(
    projetos.map((p, i) => ({ id: `p${i + 1}`, nomeExibicao: p.nome, cor: p.cor, pasta: criados[i]!.pasta })),
    projetos.length > 0 ? 'p1' : null,
  ) as { projetos: Array<{ interface: { visao: string } }> };
  projetos.forEach((p, i) => {
    if (p.visao) json.projetos[i]!.interface.visao = p.visao;
  });
  await mkdir(join(pastaDados, 'dados'), { recursive: true });
  await writeFile(join(pastaDados, 'dados', 'projetos.json'), `${JSON.stringify(json, null, 2)}\n`);
  const mimic = await abrirMimic({ ...opcoes, pastaDados });
  return {
    mimic,
    async limpar() {
      await mimic.fechar();
      for (const p of criados) await p.limpar();
      rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/** Área livre da barra de título pelo Window Controls Overlay (a que a interface recebe em env(titlebar-area-*)). */
export async function areaDaBarra(janela: Page): Promise<AreaDaBarra & { visivel: boolean }> {
  return janela.evaluate(() => {
    const wco = (navigator as Navigator & { windowControlsOverlay?: { visible: boolean; getTitlebarAreaRect(): DOMRect } }).windowControlsOverlay;
    if (!wco) throw new Error('navigator.windowControlsOverlay não existe: a janela não tem titleBarOverlay.');
    const r = wco.getTitlebarAreaRect();
    return { x: r.x, y: r.y, largura: r.width, altura: r.height, larguraDaPagina: document.documentElement.clientWidth, visivel: wco.visible };
  });
}

/** `app-region` calculado do elemento (`drag`, `no-drag` ou `none`), pelo nome padrão ou pelo prefixado. */
export async function regiaoDeArrasto(alvo: Locator): Promise<string> {
  return alvo.evaluate((elemento) => {
    const estilo = getComputedStyle(elemento) as CSSStyleDeclaration & { webkitAppRegion?: string; appRegion?: string };
    return estilo.getPropertyValue('app-region') || estilo.appRegion || estilo.webkitAppRegion || estilo.getPropertyValue('-webkit-app-region') || 'none';
  });
}

/** `rgb(r, g, b)` calculado para `#rrggbb`. */
export function hexDe(rgb: string): string {
  const partes = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb);
  if (!partes) throw new Error(`Cor calculada inesperada: ${rgb}`);
  return `#${partes.slice(1, 4).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Retângulo da janela do Mimic na tela (DIP), pelo principal. */
export async function retanguloDaJanela(mimic: MimicAberto): Promise<{ x: number; y: number; width: number; height: number }> {
  return mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((j) => j.webContents.getURL().startsWith('app://'))!.getBounds());
}

export type Retangulo = { x: number; y: number; width: number; height: number };

/** Maior diferença, em DIP, entre dois retângulos da janela (escala fracionária pode arredondar 1 DIP ao restaurar). */
export function diferencaDeRetangulos(a: Retangulo, b: Retangulo): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height));
}

/** Estado da janela do Mimic pelo principal. */
export async function estadoDaJanela(mimic: MimicAberto): Promise<{ minimizada: boolean; maximizada: boolean; visivel: boolean }> {
  return mimic.app.evaluate(({ BrowserWindow }) => {
    const j = BrowserWindow.getAllWindows().find((jj) => jj.webContents.getURL().startsWith('app://'))!;
    return { minimizada: j.isMinimized(), maximizada: j.isMaximized(), visivel: j.isVisible() };
  });
}

/**
 * O título da janela pelos quatro casos de R-17.3: "<item> — <projeto> — Mimic Labs", "<projeto> — Mimic Labs" sem item,
 * "<workspace> — Mimic Labs" com workspace vazio e "Mimic Labs" sem workspace.
 */
export function tituloEsperado(partes: { workspace?: string; projeto?: string; item?: string } = {}): string {
  if (partes.projeto !== undefined) return [partes.item, partes.projeto, MARCA].filter((p) => p !== undefined).join(' — ');
  return partes.workspace !== undefined ? `${partes.workspace} — ${MARCA}` : MARCA;
}
