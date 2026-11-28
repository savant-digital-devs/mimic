import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { contarLeituras, esperarFoco, esperarObservacao, linhaDoNome, linhaDoRelativo, tipoDoIcone } from '../../apoio/arvore-na-interface';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { criarProjeto, type ProjetoDeTeste } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, itensDaArvore } from '../../apoio/projetos-na-interface';

// CA-02.2 (fatia 03, dívida da D-143) e R-02.14: abrir e fechar pasta pelo clique e pelo teclado, em vários níveis, com o ícone
// de pasta aberta e fechada servido por app:// (R-02.7, D-150), a posição entre irmãos (aria-level, aria-setsize,
// aria-posinset) e a leitura só ao abrir (R-02.2). Projeto "básico" com `src\app\fundo\raso.ts`, `src\app\tela.tsx` e um tipo
// desconhecido em `src`.

async function abrirProjeto(): Promise<{ projeto: ProjetoDeTeste; mimic: MimicAberto; janela: Page }> {
  const projeto = await criarProjeto('basico');
  mkdirSync(join(projeto.pasta, 'src', 'app', 'fundo'), { recursive: true });
  writeFileSync(join(projeto.pasta, 'src', 'app', 'tela.tsx'), 'export {};\n');
  writeFileSync(join(projeto.pasta, 'src', 'app', 'fundo', 'raso.ts'), 'export {};\n');
  writeFileSync(join(projeto.pasta, 'src', 'dados.qqq'), 'x\n');
  const mimic = await abrirMimic();
  await abrirPelaInterface(mimic, projeto.pasta);
  await expect(itensDaArvore(mimic.janela).first()).toBeVisible();
  // A pasta entra por "Abrir pasta…" e "Novo workspace" (R-17.7): a observação liga depois do diálogo, e a releitura da
  // ligação não pode contar como leitura das pastas abertas pelo teste.
  await esperarObservacao(mimic.janela, 'ativa');
  return { projeto, mimic, janela: mimic.janela };
}

test('CA-02.2: clicar numa pasta fechada mostra os filhos e o ícone vira pasta-aberta, e clicar de novo esconde e volta para pasta', async () => {
  const { projeto, mimic, janela } = await abrirProjeto();
  try {
    const leituras = await contarLeituras(mimic.app);
    const src = linhaDoNome(janela, 'src');
    await expect(src).toHaveAttribute('aria-expanded', 'false');
    expect(await tipoDoIcone(src)).toBe('pasta');
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toHaveCount(0);
    expect((await leituras())['src'] ?? 0, 'pasta fechada não é lida (R-02.2)').toBe(0);

    await src.click();
    await expect(src).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => tipoDoIcone(src)).toBe('pasta-aberta');
    // Os filhos no nível 2, pastas antes, com a posição entre os três irmãos; o ícone pelo tipo, o desconhecido no genérico.
    const app = linhaDoRelativo(janela, 'src\\app');
    const dados = linhaDoRelativo(janela, 'src\\dados.qqq');
    const index = linhaDoRelativo(janela, 'src\\index.ts');
    for (const [linha, posicao] of [[app, 1], [dados, 2], [index, 3]] as const) {
      await expect(linha).toBeVisible();
      await expect(linha).toHaveAttribute('aria-level', '2');
      await expect(linha).toHaveAttribute('aria-setsize', '3');
      await expect(linha).toHaveAttribute('aria-posinset', String(posicao));
    }
    expect(await tipoDoIcone(app)).toBe('pasta');
    expect(await tipoDoIcone(dados)).toBe('generico');
    expect(await tipoDoIcone(index)).toBe('typescript');
    expect((await leituras())['src']).toBe(1);

    // Terceiro nível: `src\app` e `src\app\fundo`.
    await app.click();
    await expect(app).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => tipoDoIcone(app)).toBe('pasta-aberta');
    const fundo = linhaDoRelativo(janela, 'src\\app\\fundo');
    await fundo.click();
    const raso = linhaDoRelativo(janela, 'src\\app\\fundo\\raso.ts');
    await expect(raso).toHaveAttribute('aria-level', '4');
    expect(await tipoDoIcone(raso)).toBe('typescript');
    expect(await tipoDoIcone(linhaDoRelativo(janela, 'src\\app\\tela.tsx'))).toBe('react-ts');

    // Clicar de novo em `src` esconde tudo de baixo e volta ao ícone de pasta fechada.
    await src.click();
    await expect(src).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => tipoDoIcone(src)).toBe('pasta');
    for (const relativo of ['src\\app', 'src\\index.ts', 'src\\app\\fundo\\raso.ts']) await expect(linhaDoRelativo(janela, relativo)).toHaveCount(0);

    // Reaberta, `src` é lida de novo e as subpastas que estavam abertas voltam abertas (D-149).
    await src.click();
    await expect(raso).toBeVisible();
    await expect(app).toHaveAttribute('aria-expanded', 'true');
    expect((await leituras())['src']).toBe(2);
    expect(mimic.requisicoesBarradas()).toEqual([]);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('CA-02.2: abrir e fechar a pasta por Enter e pelas setas troca o ícone do mesmo jeito', async () => {
  const { projeto, mimic, janela } = await abrirProjeto();
  try {
    const src = linhaDoNome(janela, 'src');
    // Ctrl+Shift+E leva à árvore (R-06.9); as setas descem até `src` (Ábaco, Beta, linguagens, src).
    await janela.keyboard.press('Control+Shift+KeyE');
    await esperarFoco(janela, 'item:Ábaco');
    for (let i = 0; i < 3; i++) await janela.keyboard.press('ArrowDown');
    await expect(src).toBeFocused();

    // Enter abre e fecha.
    await janela.keyboard.press('Enter');
    await expect(src).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => tipoDoIcone(src)).toBe('pasta-aberta');
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toBeVisible();
    await janela.keyboard.press('Enter');
    await expect(src).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => tipoDoIcone(src)).toBe('pasta');
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toHaveCount(0);
    await expect(src).toBeFocused();

    // Seta para a direita abre; de novo, vai ao primeiro filho; de novo, abre o filho (pasta `app`), e mais uma vez desce a
    // `fundo`, nível 3, que também abre pela seta.
    await janela.keyboard.press('ArrowRight');
    await expect(src).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => tipoDoIcone(src)).toBe('pasta-aberta');
    await expect(src).toBeFocused();
    await janela.keyboard.press('ArrowRight');
    const app = linhaDoRelativo(janela, 'src\\app');
    await expect(app).toBeFocused();
    await janela.keyboard.press('ArrowRight');
    await expect(app).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => tipoDoIcone(app)).toBe('pasta-aberta');
    await janela.keyboard.press('ArrowRight');
    const fundo = linhaDoRelativo(janela, 'src\\app\\fundo');
    await expect(fundo).toBeFocused();
    await expect(fundo).toHaveAttribute('aria-level', '3');
    await janela.keyboard.press('ArrowRight');
    await expect(linhaDoRelativo(janela, 'src\\app\\fundo\\raso.ts')).toBeVisible();

    // Seta para a esquerda: numa pasta aberta fecha; numa fechada, vai à mãe.
    await janela.keyboard.press('ArrowLeft');
    await expect(fundo).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => tipoDoIcone(fundo)).toBe('pasta');
    await expect(fundo).toBeFocused();
    await janela.keyboard.press('ArrowLeft');
    await expect(app).toBeFocused();
    await janela.keyboard.press('ArrowLeft');
    await expect(app).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => tipoDoIcone(app)).toBe('pasta');
    await janela.keyboard.press('ArrowLeft');
    await expect(src).toBeFocused();
    await janela.keyboard.press('ArrowLeft');
    await expect(src).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => tipoDoIcone(src)).toBe('pasta');
    await expect(linhaDoRelativo(janela, 'src\\app')).toHaveCount(0);

    // Num arquivo as setas laterais não abrem nada; Enter seleciona a linha e abre a aba, com o foco no editor (R-02.3,
    // fatia 06, no lugar da D-151). Ajustado sem rodar (D-158): conferir na bateria do fim.
    await janela.keyboard.press('ArrowRight');
    await janela.keyboard.press('ArrowRight');
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('ArrowDown');
    const index = linhaDoRelativo(janela, 'src\\index.ts');
    await expect(index).toBeFocused();
    await expect(index).not.toHaveAttribute('aria-expanded', /.*/);
    await janela.keyboard.press('ArrowRight');
    await expect(index).toBeFocused();
    await janela.keyboard.press('ArrowLeft');
    await expect(src).toBeFocused();
    await janela.keyboard.press('ArrowRight');
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('ArrowDown');
    await expect(index).toBeFocused();
    await janela.keyboard.press('Enter');
    await expect(index).toHaveAttribute('aria-selected', 'true');
    await expect(janela.locator('[data-regiao="abas-do-editor"] [role="tab"][aria-selected="true"]')).toHaveAccessibleName('index.ts');
    await expect(janela.locator('[data-regiao="editor"] .cm-content')).toBeFocused();
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});
