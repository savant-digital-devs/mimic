import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { chamadasDoSistema } from '../../apoio/arvore-na-interface';
import { menuDoProjeto, opcoesDoSeletor, seletorDeProjetos } from '../../apoio/projetos-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 12 (F-17, R-17.4, R-07.2 alterada, R-17.10, CA-17.9): o botão direito (ou a tecla de menu) numa opção do
// seletor e o botão "⋯" ao lado dele ("Ações do projeto <nome>") abrem o menu do projeto: "Configurações do projeto",
// "Mostrar no Explorer", "Mover para…" (submenu com os outros workspaces; setas para entrar e sair) e "Fechar projeto". A lista
// aberta passa no axe.

const TAGS_DO_AXE = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const fonteDoAxe = readFileSync(resolve('node_modules', 'axe-core', 'axe.min.js'), 'utf8');
const ITENS = ['Configurações do projeto', 'Mostrar no Explorer', 'Mover para…', 'Fechar projeto'];

async function violacoes(janela: Page, incluir: string[]): Promise<string[]> {
  if (!(await janela.evaluate(() => 'axe' in window))) await janela.evaluate(fonteDoAxe);
  return janela.evaluate(
    async ({ incluir, tags }) => {
      const axe = (window as unknown as { axe: { run(c: unknown, o: unknown): Promise<{ violations: Array<{ id: string; nodes: Array<{ target: string[] }> }> }> } }).axe;
      const r = await axe.run({ include: incluir.map((s) => [s]) }, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
      return r.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
    },
    { incluir, tags: TAGS_DO_AXE },
  );
}

const itensDoMenu = (janela: Page) => janela.getByRole('menu').first().getByRole('menuitem');

async function projetoNoWorkspace(janela: Page, projetoId: string): Promise<string | null> {
  const resposta = await janela.evaluate(() => window.mimic.projetos.listar({}));
  if (!resposta.ok) throw new Error('projetos.listar falhou');
  return resposta.valor.projetos.find((p) => p.id === projetoId)?.workspaceId ?? null;
}

test('CA-17.9: botão direito e "⋯" abrem o menu com Configurações do projeto, Mostrar no Explorer, Mover para… e Fechar projeto; axe com a lista aberta', async () => {
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Hiperbanco', projetos: 2 },
      { id: 'w2', nome: 'Casa', projetos: 1 },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    // A lista aberta, sem violação no axe (o seletor, o "⋯" e a lista).
    await seletorDeProjetos(janela).click();
    await expect(opcoesDoSeletor(janela)).toHaveCount(2);
    expect(await violacoes(janela, ['.seletor-de-projetos'])).toEqual([]);
    await janela.keyboard.press('Escape');

    // Botão direito numa opção: o menu daquele projeto.
    const menu = await menuDoProjeto(janela, 'Hiperbanco 2');
    await expect(menu).toHaveAccessibleName('Hiperbanco 2');
    await expect(itensDoMenu(janela)).toHaveText(ITENS);
    await expect(itensDoMenu(janela).nth(2)).toHaveAttribute('aria-haspopup', 'menu');
    // Mostrar no Explorer vai ao principal (no artefato de teste, o Sistema só registra).
    await itensDoMenu(janela).nth(1).click();
    await expect.poll(async () => (await chamadasDoSistema(janela, 'mostrarNoExplorer')).length).toBe(1);
    await expect(janela.getByRole('menu')).toHaveCount(0);
    await janela.keyboard.press('Escape');
    await expect(opcoesDoSeletor(janela)).toHaveCount(0);

    // Tecla de menu (Shift+F10) na opção com a lista aberta.
    await seletorDeProjetos(janela).focus();
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('Home');
    await janela.keyboard.press('Shift+F10');
    await expect(janela.getByRole('menu')).toHaveAccessibleName('Hiperbanco 1');
    await expect(itensDoMenu(janela)).toHaveText(ITENS);
    await janela.keyboard.press('Escape');
    await expect(janela.getByRole('menu')).toHaveCount(0);
    await janela.keyboard.press('Escape');
    await expect(opcoesDoSeletor(janela)).toHaveCount(0);

    // O "⋯": o menu do projeto ativo; "Configurações do projeto" abre o diálogo dele.
    const acoes = janela.getByRole('button', { name: 'Ações do projeto Hiperbanco 1' });
    await acoes.click();
    await expect(janela.getByRole('menu')).toHaveAccessibleName('Hiperbanco 1');
    await expect(itensDoMenu(janela)).toHaveText(ITENS);
    await itensDoMenu(janela).first().click();
    const dialogo = janela.getByRole('dialog', { name: 'Configurações do projeto' });
    await expect(dialogo).toBeVisible();
    await janela.keyboard.press('Escape');
    await expect(dialogo).toHaveCount(0);
    await expect(acoes).toBeFocused();

    // "Mover para…" pelo teclado: seta para a direita entra no submenu (os outros workspaces), para a esquerda sai.
    await janela.keyboard.press('Enter');
    await expect(itensDoMenu(janela).first()).toBeFocused();
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('ArrowDown');
    const mover = itensDoMenu(janela).nth(2);
    await expect(mover).toBeFocused();
    await janela.keyboard.press('ArrowRight');
    const submenu = janela.getByRole('menu', { name: 'Mover para…' });
    await expect(submenu.getByRole('menuitem')).toHaveText(['Casa']);
    await expect(submenu.getByRole('menuitem').first()).toBeFocused();
    await expect(mover).toHaveAttribute('aria-expanded', 'true');
    await janela.keyboard.press('ArrowLeft');
    await expect(submenu).toHaveCount(0);
    await expect(mover).toBeFocused();
    await janela.keyboard.press('ArrowRight');
    await janela.keyboard.press('Enter');
    await expect(janela.getByRole('menu')).toHaveCount(0);
    // O projeto ativo movido continua ativo e leva o workspace ativo com ele (R-17.10).
    await expect.poll(() => projetoNoWorkspace(janela, 'w1-p1')).toBe('w2');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w1-p1' });

    // "Fechar projeto" pelo menu: o projeto sai do workspace.
    const menuDeFechar = await menuDoProjeto(janela, 'Casa 1');
    await menuDeFechar.getByRole('menuitem', { name: 'Fechar projeto' }).click();
    await expect.poll(() => projetoNoWorkspace(janela, 'w2-p1')).toBeNull();
  } finally {
    await aberto.limpar();
  }
});
