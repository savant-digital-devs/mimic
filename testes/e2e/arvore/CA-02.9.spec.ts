import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ATUALIZAR, COPIAR_CAMINHO, COPIAR_CAMINHO_RELATIVO, MENU_DO_ITEM, MOSTRAR_NO_EXPLORER } from '../../../src/compartilhado/textos';
import { chamadasDoSistema, esperarObservacao, linhaDoNome, linhaDoRelativo, projetoAtivo } from '../../apoio/arvore-na-interface';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { criarProjeto, type ProjetoDeTeste } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, itensDaArvore } from '../../apoio/projetos-na-interface';
import { doisQuadros } from '../../apoio/visoes';

// CA-02.9 (fatia 03, dívida da D-143), D-152 e a resposta 1 da D-157: "Copiar caminho relativo" põe na área de transferência
// o relativo com `\`, e "Copiar caminho" o absoluto de exibição. Quem escreve é o principal; no artefato de teste o Sistema
// substituto registra o texto (`copiarTexto`) em vez de tocar a área de transferência da máquina.

const menuDoItem = (janela: Page) => janela.getByRole('menu', { name: MENU_DO_ITEM });

async function abrirComSrc(): Promise<{ projeto: ProjetoDeTeste; mimic: MimicAberto; janela: Page }> {
  const projeto = await criarProjeto('basico');
  const mimic = await abrirMimic();
  await abrirPelaInterface(mimic, projeto.pasta);
  await expect(itensDaArvore(mimic.janela).first()).toBeVisible();
  // A pasta entra por "Abrir pasta…" e "Novo workspace" (R-17.7): a observação liga depois do diálogo, e a releitura da
  // ligação redesenha a árvore; o teste começa depois dela.
  await esperarObservacao(mimic.janela, 'ativa');
  await linhaDoNome(mimic.janela, 'src').click();
  await expect(linhaDoRelativo(mimic.janela, 'src\\index.ts')).toBeVisible();
  return { projeto, mimic, janela: mimic.janela };
}

/** O menu do item aberto uma vez só, com os quatro itens na ordem de R-02.11 e o foco no primeiro. */
async function conferirMenuDoItem(janela: Page): Promise<void> {
  const menu = menuDoItem(janela);
  await expect(menu).toBeVisible();
  await doisQuadros(janela);
  await expect(janela.getByRole('menu')).toHaveCount(1);
  await expect(menu.getByRole('menuitem')).toHaveText([COPIAR_CAMINHO, COPIAR_CAMINHO_RELATIVO, MOSTRAR_NO_EXPLORER, ATUALIZAR]);
  await expect(menu.getByRole('menuitem').first()).toBeFocused();
}

test('CA-02.9: Copiar caminho relativo num arquivo de subpasta registra o relativo no substituto do sistema, e Copiar caminho registra o absoluto de exibição', async () => {
  const { projeto, mimic, janela } = await abrirComSrc();
  try {
    const { projetoId, pastaId, caminho } = await projetoAtivo(janela);
    // Pelo canal, como a interface manda: só ids e o relativo (D-050).
    const relativo = await janela.evaluate((e) => window.mimic.arvore.copiarCaminho({ ...e, relativo: 'src\\index.ts', forma: 'relativo' }), { projetoId, pastaId });
    expect(relativo).toEqual({ ok: true, valor: null });
    const absoluto = await janela.evaluate((e) => window.mimic.arvore.copiarCaminho({ ...e, relativo: 'src\\index.ts', forma: 'absoluto' }), { projetoId, pastaId });
    expect(absoluto).toEqual({ ok: true, valor: null });
    expect(await chamadasDoSistema(janela, 'copiarTexto')).toEqual(['src\\index.ts', join(caminho, 'src', 'index.ts')]);
    // Barra normal no pedido também sai com `\` (pergunta 1 da D-157).
    await janela.evaluate((e) => window.mimic.arvore.copiarCaminho({ ...e, relativo: 'src/index.ts', forma: 'relativo' }), { projetoId, pastaId });
    expect((await chamadasDoSistema(janela, 'copiarTexto')).at(-1)).toBe('src\\index.ts');
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('CA-02.9: botão direito num arquivo de src e Copiar caminho relativo registram o relativo no substituto do sistema', async () => {
  const { projeto, mimic, janela } = await abrirComSrc();
  try {
    const { caminho } = await projetoAtivo(janela);
    const index = linhaDoRelativo(janela, 'src\\index.ts');
    await index.click({ button: 'right' });
    await conferirMenuDoItem(janela);
    await menuDoItem(janela).getByRole('menuitem', { name: COPIAR_CAMINHO_RELATIVO }).click();
    await expect(janela.getByRole('menu')).toHaveCount(0);
    await expect.poll(() => chamadasDoSistema(janela, 'copiarTexto')).toEqual(['src\\index.ts']);
    // Escolher devolve o foco à linha.
    await expect(index).toBeFocused();

    // "Copiar caminho": o absoluto de exibição; Esc fecha sem copiar e devolve o foco.
    await index.click({ button: 'right' });
    await conferirMenuDoItem(janela);
    await menuDoItem(janela).getByRole('menuitem', { name: COPIAR_CAMINHO, exact: true }).click();
    await expect.poll(() => chamadasDoSistema(janela, 'copiarTexto')).toEqual(['src\\index.ts', join(caminho, 'src', 'index.ts')]);
    await index.click({ button: 'right' });
    await conferirMenuDoItem(janela);
    await janela.keyboard.press('Escape');
    await expect(janela.getByRole('menu')).toHaveCount(0);
    await expect(index).toBeFocused();
    expect(await chamadasDoSistema(janela, 'copiarTexto')).toHaveLength(2);
    // Nada além do texto copiado chegou ao Sistema: nenhum Explorer, nenhum link.
    expect((await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).map((c) => c.acao).filter((a) => a !== 'escolherPasta')).toEqual(['copiarTexto', 'copiarTexto']);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('CA-02.9: a tecla de menu e Shift+F10 abrem o menu do item com foco e copiam o mesmo relativo', async () => {
  const { projeto, mimic, janela } = await abrirComSrc();
  try {
    const index = linhaDoRelativo(janela, 'src\\index.ts');
    await index.click();
    await expect(index).toBeFocused();

    for (const tecla of ['ContextMenu', 'Shift+F10']) {
      await janela.keyboard.press(tecla);
      // Uma vez só: a tecla também gera `contextmenu`, que a árvore ignora depois do pedido pelo teclado.
      await conferirMenuDoItem(janela);
      await janela.keyboard.press('ArrowDown');
      await expect(menuDoItem(janela).getByRole('menuitem', { name: COPIAR_CAMINHO_RELATIVO })).toBeFocused();
      await janela.keyboard.press('Enter');
      await expect(janela.getByRole('menu')).toHaveCount(0);
      await expect(index).toBeFocused();
    }
    await expect.poll(() => chamadasDoSistema(janela, 'copiarTexto')).toEqual(['src\\index.ts', 'src\\index.ts']);

    // Numa pasta, o mesmo menu; o relativo da pasta é o nome dela.
    await janela.keyboard.press('ArrowUp');
    await expect(linhaDoNome(janela, 'src')).toBeFocused();
    await janela.keyboard.press('Shift+F10');
    await conferirMenuDoItem(janela);
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('Enter');
    await expect.poll(() => chamadasDoSistema(janela, 'copiarTexto')).toEqual(['src\\index.ts', 'src\\index.ts', 'src']);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});
