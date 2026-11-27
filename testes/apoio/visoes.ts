import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { abrirMimic, type MimicAberto, type OpcoesAbrirMimic } from './abrir-mimic';
import { criarDadosDoMimic, type CenarioDeDados } from './dados-do-mimic';
import { esperarPronto } from './projetos-na-interface';
import { pastaTemporaria } from './temporaria';

// Apoio dos testes das visões, das regiões e da árvore mínima (plano 03, tarefa 12) e dos testes da fundação que agora
// precisam de um projeto ativo para ter a visão Terminal (D-074).

/**
 * Abre o Mimic com os dados do cenário (o primeiro projeto ativo) e espera a marca `pronto` (casca desenhada com o ativo).
 * `pastaDados` reaproveita uma pasta (reabrir no mesmo teste); sem ela, cria uma temporária. `limpar` fecha o Mimic e apaga
 * a pasta de dados e as dos projetos.
 */
export async function abrirComDados(
  cenario: CenarioDeDados,
  opcoes: Omit<OpcoesAbrirMimic, 'pastaDados'> = {},
): Promise<{ mimic: MimicAberto; pastaDados: string; pastas: string[]; limpar(): Promise<void> }> {
  const pastaDados = pastaTemporaria(`mimic-teste-${cenario}-`);
  const { pastas } = await criarDadosDoMimic(cenario, pastaDados);
  const mimic = await abrirMimic({ ...opcoes, pastaDados });
  // A casca só desenha o ativo quando a lista chega do principal: antes da marca `pronto`, uma tecla não tem onde cair.
  await esperarPronto(mimic.janela);
  return {
    mimic,
    pastaDados,
    pastas,
    async limpar() {
      await mimic.fechar();
      rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      for (const pasta of pastas) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/**
 * Como `abrirComDados('3-projetos')`, com a interface do primeiro projeto (o ativo) gravada antes de abrir: visão e árvore
 * por visão já no estado que o teste quer, sem passar por atalho.
 */
export async function abrirComInterface(
  interfaceDoAtivo: { visao: 'editor' | 'terminal' | 'dividir'; arvore: { editor: boolean; terminal: boolean; dividir: boolean } },
  opcoes: Omit<OpcoesAbrirMimic, 'pastaDados'> = {},
): Promise<{ mimic: MimicAberto; limpar(): Promise<void> }> {
  const pastaDados = pastaTemporaria('mimic-teste-interface-');
  const { pastas } = await criarDadosDoMimic('3-projetos', pastaDados);
  const arquivo = join(pastaDados, 'dados', 'projetos.json');
  const json = JSON.parse(readFileSync(arquivo, 'utf8')) as { projetos: Array<{ interface: object }> };
  json.projetos[0]!.interface = { ...json.projetos[0]!.interface, ...interfaceDoAtivo };
  writeFileSync(arquivo, `${JSON.stringify(json, null, 2)}\n`);
  const mimic = await abrirMimic({ ...opcoes, pastaDados });
  // A casca só desenha o ativo quando a lista chega do principal: antes da marca `pronto`, uma tecla não tem onde cair.
  await esperarPronto(mimic.janela);
  return {
    mimic,
    async limpar() {
      await mimic.fechar();
      rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      for (const pasta of pastas) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

// D-254/D-294: o seletor de visão fica no fim da barra de status (saiu da barra de título).
export const seletorDeVisao = (janela: Page): Locator => janela.getByRole('contentinfo', { name: 'Barra de status' }).getByRole('radiogroup', { name: 'Visão' });
export const opcaoDaVisao = (janela: Page, nome: 'Editor' | 'Terminal' | 'Dividir'): Locator => seletorDeVisao(janela).getByRole('radio', { name: nome });
export const areaPrincipal = (janela: Page): Locator => janela.getByRole('main', { name: 'Área principal' });
/** O lado da área principal (a `section` com `data-regiao`); escondido, fica fora da árvore de acessibilidade. */
export const lado = (janela: Page, regiao: 'editor' | 'terminal'): Locator => janela.locator(`main [data-regiao="${regiao}"]`);
export const arvore = (janela: Page): Locator => janela.getByRole('complementary', { name: 'Árvore de arquivos' });
export const divisoria = (janela: Page): Locator => janela.getByRole('separator', { name: 'Divisória entre editor e terminal' });

/** A visão gravada do projeto pelo principal (`projetos.listar`). */
export async function interfaceGravada(janela: Page, projetoId: string): Promise<{ visao: string; arvore: Record<string, boolean>; divisoria: number | null }> {
  const resposta = (await janela.evaluate(() => window.mimic.projetos.listar({}))) as { ok: true; valor: { projetos: Array<{ id: string; interface: { visao: string; arvore: Record<string, boolean>; divisoria: number | null } }> } };
  return resposta.valor.projetos.find((p) => p.id === projetoId)!.interface;
}

/** O lado visível: `section` sem `hidden` e sem `inert`. */
export async function ladoNaTela(janela: Page, regiao: 'editor' | 'terminal'): Promise<boolean> {
  return lado(janela, regiao).evaluate((e) => !e.hasAttribute('hidden') && !e.hasAttribute('inert') && e.getClientRects().length > 0);
}

/** A região do elemento com foco (`data-regiao` do ancestral mais próximo), ou `body` quando ninguém tem foco. */
export async function regiaoComFoco(janela: Page): Promise<string> {
  return janela.evaluate(() => {
    const ativo = document.activeElement;
    if (!ativo || ativo === document.body) return 'body';
    return ativo.closest('[data-regiao]')?.getAttribute('data-regiao') ?? 'fora';
  });
}

/** Dois quadros de animação: o React aplicou a mudança e o foco pendente foi cumprido. */
export async function doisQuadros(janela: Page): Promise<void> {
  await janela.evaluate(() => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))));
}
