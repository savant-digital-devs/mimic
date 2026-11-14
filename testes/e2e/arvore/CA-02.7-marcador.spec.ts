import { expect, test } from '@playwright/test';
import { caractereInvisivel } from '../../../src/compartilhado/textos';
import { NOMES_HOSTIS } from '../../dados/gerar.mjs';
import { linhasDaArvoreInteira, mostrarLinha } from '../../apoio/arvore-na-interface';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, imagensEstranhas, itensDaArvore } from '../../apoio/projetos-na-interface';

// R-02.12 e D-155 (fatia 03, dívida da D-143; prepara CA-02.7, que fecha na fatia 06): no projeto "hostil", o caractere de
// inversão de direção (U+202E) aparece como o marcador `⟨U+202E⟩` em `--fraco`, fora da leitura, e o leitor de tela lê
// "caractere U+202E"; o resto do nome continua texto, e nenhum nome vira HTML.

const INVERSAO = '‮';

test('CA-02.7: o nome de projeto hostil com U+202E mostra o marcador e o leitor de tela lê "caractere U+202E"', async () => {
  const projeto = await criarProjeto('hostil');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    const nome = `direcao${INVERSAO}txt.exe.txt`;
    const linha = await mostrarLinha(janela, nome);

    // Visível: o texto antes, o marcador e o texto depois, na ordem lógica (a inversão não age: o caractere não está no DOM).
    const marcador = linha.locator('.nome-do-item__marcador');
    await expect(marcador).toHaveText('⟨U+202E⟩');
    await expect(marcador).toBeVisible();
    await expect(marcador).toHaveAttribute('aria-hidden', 'true');
    const leitor = linha.locator('.nome-do-item__leitor');
    await expect(leitor).toHaveText(caractereInvisivel('U+202E'));
    expect(caractereInvisivel('U+202E')).toBe('caractere U+202E');
    const textoDaLinha = await linha.evaluate((li) => li.textContent ?? '');
    expect(textoDaLinha).not.toContain(INVERSAO);
    const visivel = await linha.locator('.nome-do-item').evaluate((caixa) =>
      [...caixa.childNodes].map((no) => (no.nodeType === Node.TEXT_NODE ? no.textContent : (no as Element).querySelector('.nome-do-item__marcador')?.textContent ?? '')).join(''),
    );
    expect(visivel).toBe('direcao⟨U+202E⟩txt.exe.txt');
    // O marcador em `--fraco` (cor diferente da do nome) e o texto do leitor fora da vista.
    const cores = await linha.evaluate((li) => ({
      nome: getComputedStyle(li.querySelector('.nome-do-item')!).color,
      marcador: getComputedStyle(li.querySelector('.nome-do-item__marcador')!).color,
    }));
    expect(cores.marcador).not.toBe(cores.nome);
    const caixaDoLeitor = await leitor.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return r.width * r.height;
    });
    expect(caixaDoLeitor).toBeLessThanOrEqual(1);
    // Lido: "direcao", "caractere U+202E", "txt.exe.txt", em partes separadas.
    await expect(linha).toHaveAccessibleName(`direcao ${caractereInvisivel('U+202E')} txt.exe.txt`);

    // A pasta só com U+202E e U+202C: dois marcadores, nenhum caractere cru.
    const soControles = await mostrarLinha(janela, '‮‬');
    await expect(soControles.locator('.nome-do-item__marcador')).toHaveText(['⟨U+202E⟩', '⟨U+202C⟩']);
    await expect(soControles).toHaveAccessibleName(`${caractereInvisivel('U+202E')} ${caractereInvisivel('U+202C')}`);
    // Os nomes só de espaço de largura zero também ganham marcador (U+200B).
    const zeroLargura = await mostrarLinha(janela, '​​​');
    await expect(zeroLargura.locator('.nome-do-item__marcador')).toHaveText(['⟨U+200B⟩', '⟨U+200B⟩', '⟨U+200B⟩']);
    expect(await imagensEstranhas(janela)).toEqual([]);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('os nomes do corpus hostil aparecem como texto na árvore, e o que parece HTML não vira elemento (R-02.12)', async () => {
  const projeto = await criarProjeto('hostil');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    const textos = (await linhasDaArvoreInteira(janela)).map((l) => l.texto);
    for (const nome of NOMES_HOSTIS) expect(textos, nome).toContain(nome);
    const html = await mostrarLinha(janela, '&lt;img onerror&gt;.txt');
    await expect(html).toHaveText('&lt;img onerror&gt;.txt');
    expect(await html.locator('.nome-do-item *').count()).toBe(0);
    expect(await imagensEstranhas(janela)).toEqual([]);
    expect(await janela.locator('[onerror], [onload], script:not([src])').count()).toBe(0);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});
