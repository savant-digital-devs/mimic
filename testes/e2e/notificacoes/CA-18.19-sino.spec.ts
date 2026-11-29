import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { avisarVersao, avisosDaLista, listaDoSino, sino, visaoDoSino } from '../../apoio/notificacoes';
import { esperarPronto } from '../../apoio/projetos-na-interface';

// Fatia 19 (F-18, D-316, R-18.8 sem o "Não incomodar"): o sino pelo teclado (abre no primeiro não lido, setas andam, Tab vai
// às ações, Esc devolve o foco ao sino), a lista aberta sem violação no axe, "Marcar todos como lidos" e o aviso de versão nova
// (gancho `avisarVersao`), que leva às Configurações.

const TAGS_DO_AXE = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const fonteDoAxe = readFileSync(resolve('node_modules', 'axe-core', 'axe.min.js'), 'utf8');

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

/** Avisa as versões em ordem, uma a uma (instantes diferentes: a lista vai da mais nova à mais velha). */
async function versoes(mimic: MimicAberto, lista: string[]): Promise<void> {
  for (const versao of lista) {
    const antes = (await visaoDoSino(mimic.janela)).grupos.flatMap((g) => g.avisos).length;
    await avisarVersao(mimic, versao);
    await expect.poll(async () => (await visaoDoSino(mimic.janela)).grupos.flatMap((g) => g.avisos).length).toBe(antes + 1);
    await new Promise((r) => setTimeout(r, 20));
  }
}

const focado = (janela: Page) => janela.evaluate(() => document.activeElement?.textContent ?? '');

test('CA-18.19: pelo teclado a lista abre no primeiro não lido, as setas andam e Esc devolve o foco ao sino; axe com a lista aberta', async () => {
  const mimic = await abrirMimic();
  try {
    const { janela } = mimic;
    await esperarPronto(janela);
    // A lista vazia abre com o foco em "Marcar todos como lidos".
    await sino(janela).focus();
    await janela.keyboard.press('Enter');
    await expect(listaDoSino(janela).getByText('Nenhuma notificação')).toBeVisible();
    await expect(listaDoSino(janela).getByRole('button', { name: 'Marcar todos como lidos' })).toBeFocused();
    await janela.keyboard.press('Escape');
    await expect(sino(janela)).toBeFocused();

    await versoes(mimic, ['9.0.1', '9.0.2', '9.0.3']);
    // A mais nova (a primeira da lista) já lida: o primeiro não lido é a 9.0.2.
    const ids = (await visaoDoSino(janela)).grupos.flatMap((g) => g.avisos.map((a) => a.id));
    await janela.evaluate((id) => window.mimic.notificacoes.marcarLido({ avisoId: id }), ids[0]!);
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 2 não lidas');

    await sino(janela).focus();
    await janela.keyboard.press('Enter');
    const lista = listaDoSino(janela);
    await expect(lista).toBeVisible();
    await expect(sino(janela)).toHaveAttribute('aria-expanded', 'true');
    await expect(lista.getByRole('group', { name: 'Mimic' })).toBeVisible();
    await expect(avisosDaLista(janela)).toHaveCount(3);
    await expect.poll(() => focado(janela)).toContain('9.0.2');
    // Tabindex móvel: só o aviso atual entra na tabulação.
    await expect(avisosDaLista(janela).nth(1)).toHaveAttribute('tabindex', '0');
    await expect(avisosDaLista(janela).nth(0)).toHaveAttribute('tabindex', '-1');

    await janela.keyboard.press('ArrowDown');
    await expect.poll(() => focado(janela)).toContain('9.0.1');
    await janela.keyboard.press('ArrowDown');
    await expect.poll(() => focado(janela)).toContain('9.0.1');
    await janela.keyboard.press('ArrowUp');
    await janela.keyboard.press('ArrowUp');
    await expect.poll(() => focado(janela)).toContain('9.0.3');
    await expect(avisosDaLista(janela).nth(0)).toHaveAttribute('tabindex', '0');
    // Tab vai às ações: a 9.0.3 já lida não tem "Marcar como lido"; a próxima ação é "Marcar todos como lidos".
    await janela.keyboard.press('Tab');
    await expect(lista.getByRole('button', { name: 'Marcar todos como lidos' })).toBeFocused();
    await janela.keyboard.press('Shift+Tab');
    await expect.poll(() => focado(janela)).toContain('9.0.3');
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('Tab');
    await expect.poll(() => focado(janela)).toBe('Marcar como lido');

    expect(await violacoes(janela, ['[role="dialog"][aria-label="Notificações"]', 'header[data-regiao="barra-de-titulo"]'])).toEqual([]);

    await janela.keyboard.press('Escape');
    await expect(lista).toHaveCount(0);
    await expect(sino(janela)).toBeFocused();
    await expect(sino(janela)).toHaveAttribute('aria-expanded', 'false');

    // O clique fora também fecha e devolve o foco ao sino.
    await sino(janela).click();
    await expect(lista).toBeVisible();
    await janela.getByRole('banner', { name: 'Barra de título' }).getByText('Mimic Labs').click();
    await expect(lista).toHaveCount(0);
    await expect(sino(janela)).toBeFocused();
  } finally {
    await mimic.fechar();
  }
});

test('CA-18.15: Marcar todos como lidos zera; aviso de versão (gancho avisarVersao) leva às Configurações', async () => {
  const mimic = await abrirMimic();
  try {
    const { janela } = mimic;
    await esperarPronto(janela);
    // A região viva anuncia cada aviso novo, também dois do mesmo tipo seguidos: o texto é igual, mas o nó muda a cada anúncio.
    const anuncio = janela.locator('[data-parte="anuncio-do-sino"] > [data-anuncio-de]');
    await versoes(mimic, ['9.0.1']);
    await expect(anuncio).toHaveText('Nova notificação: Versão nova do Mimic');
    await expect(anuncio).toHaveAttribute('data-anuncio-de', /.+/);
    const primeiro = (await anuncio.getAttribute('data-anuncio-de')) ?? '';
    await anuncio.evaluate((no) => no.setAttribute('data-anuncio-visto', ''));
    await versoes(mimic, ['9.0.2']);
    await expect(anuncio).toHaveText('Nova notificação: Versão nova do Mimic');
    await expect(anuncio).not.toHaveAttribute('data-anuncio-de', primeiro);
    // Um nó novo (o de antes, marcado, saiu do DOM): o leitor de tela anuncia de novo.
    await expect(janela.locator('[data-anuncio-visto]')).toHaveCount(0);
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 2 não lidas');
    await expect(sino(janela).locator('[data-parte="selo-do-sino"]')).toHaveText('2');

    await sino(janela).click();
    await listaDoSino(janela).getByRole('button', { name: 'Marcar todos como lidos' }).click();
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 0 não lidas');
    await expect(sino(janela).locator('[data-parte="selo-do-sino"]')).toHaveCount(0);
    await expect(listaDoSino(janela).getByRole('button', { name: 'Marcar como lido' })).toHaveCount(0);
    await janela.keyboard.press('Escape');

    await versoes(mimic, ['9.1.0']);
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 1 não lidas');
    await sino(janela).click();
    await avisosDaLista(janela).filter({ hasText: '9.1.0' }).click();
    await expect(listaDoSino(janela)).toHaveCount(0);
    // Sem projeto, as Configurações ocupam o lugar da tela inicial, com a linha Atualização.
    const configuracoes = janela.getByRole('main', { name: 'Configurações' });
    await expect(configuracoes).toBeVisible();
    await expect(configuracoes.locator('[data-parte="atualizacao"]')).toBeVisible();
    // O foco vai à linha Atualização, como com projeto ativo.
    await expect(configuracoes.locator('[data-foco="atualizacao"]')).toBeFocused();
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 0 não lidas');
  } finally {
    await mimic.fechar();
  }
});
