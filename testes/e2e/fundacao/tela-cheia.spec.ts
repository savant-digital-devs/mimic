import { expect, test } from '@playwright/test';
import { abrirComDados, opcaoDaVisao } from '../../apoio/visoes';
import { argumentosParaPrograma, criarTerminal, esperarPonte, mostrar, PASTA_DOS_PROGRAMAS, redimensionamentos, redimensionarJanela, tamanho, texto } from '../../apoio/terminais-na-interface';

/** A moldura que tela-cheia.mjs desenha para um terminal de `colunas` x `linhas`, uma string por linha. */
function molduraEsperada(colunas: number, linhas: number, despejos: number): string[] {
  const meio = Math.floor(linhas / 2);
  const rotulo = `${colunas}x${linhas} despejos:${despejos}`;
  return Array.from({ length: linhas }, (_, indice) => {
    const linha = indice + 1;
    if (linha === 1) return `┌${'─'.repeat(colunas - 2)}┐`;
    if (linha === linhas) return `└${'─'.repeat(colunas - 2)}┘`;
    if (linha === meio) {
      const esquerda = Math.max(0, Math.floor((colunas - 2 - rotulo.length) / 2));
      return `│${' '.repeat(esquerda)}${rotulo}${' '.repeat(Math.max(0, colunas - 2 - esquerda - rotulo.length))}│`;
    }
    return `│${' '.repeat(colunas - 2)}│`;
  }).map((linha) => linha.trimEnd());
}

test('tela cheia: esconder, mostrar e redimensionar mantêm a moldura do tamanho atual; recarregar mostra a moldura inteira', async () => {
  test.setTimeout(180_000);
  // Os terminais só aparecem na visão Terminal de um projeto (D-074, plano 03, tarefa 12): o Mimic abre com projetos.
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await esperarPonte(janela);
    // As abas de terminais ficam na visão Terminal; o projeto abre em Editor.
    await opcaoDaVisao(janela, 'Terminal').click();
    const id = await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'tela-cheia.mjs'));
    await expect.poll(() => janela.getByRole('navigation', { name: 'Terminais' }).getByRole('button').count()).toBe(1);

    /** Espera a moldura do tamanho que o xterm tem agora, inteira, nas últimas linhas do buffer. */
    const esperarMoldura = async (despejos: number) => {
      await expect
        .poll(
          async () => {
            const t = await tamanho(janela, id);
            if (!t) return 'sem tamanho';
            const esperada = molduraEsperada(t.colunas, t.linhas, despejos);
            const linhas = (await texto(janela, id)).split('\n');
            const viewport = linhas.slice(linhas.length - t.linhas);
            return JSON.stringify(viewport) === JSON.stringify(esperada) ? 'ok' : `${t.colunas}x${t.linhas}: ${viewport.slice(0, 3).join('|')}`;
          },
          { timeout: 20_000, intervals: [100, 200, 400] },
        )
        .toBe('ok');
    };

    // Visível: o xterm mede o espaço, avisa o pseudoterminal e o programa desenha a moldura desse tamanho.
    await mostrar(janela, id);
    await esperarMoldura(0);
    const antes = await tamanho(janela, id);
    const contagemVisivel = await redimensionamentos(janela, id);
    expect(contagemVisivel).toBeGreaterThanOrEqual(1);

    // Escondido pela troca de visão (R-06.13): a visão Terminal sai da tela, a janela muda de tamanho e nenhum
    // redimensionamento chega ao terminal.
    await opcaoDaVisao(janela, 'Editor').click();
    await expect(opcaoDaVisao(janela, 'Editor')).toHaveAttribute('aria-checked', 'true');
    await redimensionarJanela(mimic, 1000, 640);
    await janela.waitForTimeout(800);
    expect(await redimensionamentos(janela, id)).toBe(contagemVisivel);

    // Ao mostrar de novo (mostrarTerminal põe a visão em Terminal antes), o tamanho atual vai ao terminal e a moldura é a
    // do tamanho novo.
    await mostrar(janela, id);
    await expect(opcaoDaVisao(janela, 'Terminal')).toHaveAttribute('aria-checked', 'true');
    await esperarMoldura(0);
    const depois = await tamanho(janela, id);
    expect(depois).not.toEqual(antes);
    expect(await redimensionamentos(janela, id)).toBeGreaterThan(contagemVisivel);

    // Redimensionar com o terminal visível também acompanha.
    await redimensionarJanela(mimic, 1100, 700);
    await expect.poll(async () => (await tamanho(janela, id))?.colunas, { timeout: 10_000 }).not.toBe(depois?.colunas);
    await esperarMoldura(0);

    // Mais de 2 MiB de saída; recarregar a interface e anexar de novo mostra a moldura inteira.
    await janela.evaluate((i) => window.mimicTeste!.escreverNoTerminal(i, 'd'), id);
    await esperarMoldura(1);
    await janela.reload();
    await janela.waitForLoadState('load');
    await esperarPonte(janela);
    await expect.poll(() => janela.getByRole('navigation', { name: 'Terminais' }).getByRole('button').count()).toBe(1);
    await mostrar(janela, id);
    await esperarMoldura(1);

    expect(mimic.violacoesDePolitica()).toEqual([]);
    expect(mimic.requisicoesBarradas()).toEqual([]);
  } finally {
    await limpar();
  }
});
