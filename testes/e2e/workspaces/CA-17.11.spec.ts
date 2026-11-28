import { expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { corDaBarraDeTitulo } from '../../../src/compartilhado/barra-de-titulo';
import { barraDeTitulo, hexDe } from '../../apoio/barra-de-titulo';
import { ativarProjetoPeloSeletor, botaoDoWorkspace } from '../../apoio/projetos-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 15 (F-17, R-17.16, CA-17.11): a janela é tingida pela cor do workspace ativo e usa o tema dele; a cor do
// projeto é só marca. Alternar entre projetos do mesmo workspace não muda a barra de título nem os controles da janela; ativar
// outro workspace, de cor e tema diferentes, muda a cor (`data-cor`, `--pc`), o `data-tema` e os controles nativos
// (titleBarOverlay), todos pelo mesmo cálculo (`corDaBarraDeTitulo(cor, tema)`).

type Sobreposicao = { color?: string; symbolColor?: string; height?: number };

const fundoDaBarra = async (janela: Page): Promise<string> => hexDe(await barraDeTitulo(janela).evaluate((e) => getComputedStyle(e).backgroundColor));
const raiz = (janela: Page) => janela.evaluate(() => ({ cor: document.documentElement.dataset['cor'] ?? null, tema: document.documentElement.dataset['tema'] ?? null }));

/** Envolve o `setTitleBarOverlay` da janela: toda chamada fica registrada e continua chegando ao Electron. */
async function registrarSobreposicoes(app: ElectronApplication): Promise<() => Promise<Sobreposicao[]>> {
  await app.evaluate(({ BrowserWindow }) => {
    const janela = BrowserWindow.getAllWindows()[0]!;
    const original = janela.setTitleBarOverlay.bind(janela);
    const registro: unknown[] = [];
    (globalThis as { __sobreposicoes?: unknown[] }).__sobreposicoes = registro;
    janela.setTitleBarOverlay = (opcoes) => {
      registro.push(opcoes);
      original(opcoes);
    };
  });
  return () => app.evaluate(() => (globalThis as { __sobreposicoes?: Sobreposicao[] }).__sobreposicoes ?? []);
}

test('CA-17.11: mesmo workspace não muda a cor; diferentes mudam cor, data-tema e os controles da janela', async () => {
  // As cores dos workspaces (c6, c5) diferem das dos projetos (c1, c2): a janela tem de seguir o workspace, não o projeto.
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Casa', projetos: 2, nomes: ['api', 'site'], cor: 'c6', tema: 'padrao' },
      { id: 'w2', nome: 'Cliente', projetos: 1, nomes: ['loja'], cor: 'c5', tema: 'trabalho' },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    const casa = corDaBarraDeTitulo('c6', 'padrao');
    const cliente = corDaBarraDeTitulo('c5', 'trabalho');
    expect(cliente.fundo).not.toBe(casa.fundo);

    await expect(barraDeTitulo(janela)).toBeVisible();
    await expect.poll(() => raiz(janela)).toEqual({ cor: 'c6', tema: null });
    await expect.poll(() => fundoDaBarra(janela)).toBe(casa.fundo);
    const chamadas = await registrarSobreposicoes(aberto.mimic.app);

    // Mesmo workspace: trocar de projeto não muda a cor, o tema nem os controles da janela.
    await ativarProjetoPeloSeletor(janela, 'site');
    await expect.poll(async () => (await ativosNoPrincipal(janela)).projeto).toBe('w1-p2');
    expect(await raiz(janela)).toEqual({ cor: 'c6', tema: null });
    expect(await fundoDaBarra(janela)).toBe(casa.fundo);
    for (const chamada of await chamadas()) expect(chamada).toEqual({ color: casa.fundo, symbolColor: casa.simbolo, height: 38 });

    // Outro workspace, de cor e tema diferentes: muda a cor, o data-tema, a barra e os controles nativos.
    await botaoDoWorkspace(janela, 'w2').click();
    await expect.poll(async () => (await ativosNoPrincipal(janela)).workspace).toBe('w2');
    await expect.poll(() => raiz(janela)).toEqual({ cor: 'c5', tema: 'trabalho' });
    await expect(janela.locator('html')).toHaveAttribute('data-tema', 'trabalho');
    await expect.poll(() => fundoDaBarra(janela)).toBe(cliente.fundo);
    await expect.poll(async () => (await chamadas()).at(-1)).toEqual({ color: cliente.fundo, symbolColor: cliente.simbolo, height: 38 });

    // E de volta: o padrão tira o data-tema e os controles voltam à cor da Casa.
    await botaoDoWorkspace(janela, 'w1').click();
    await expect.poll(() => raiz(janela)).toEqual({ cor: 'c6', tema: null });
    await expect.poll(() => fundoDaBarra(janela)).toBe(casa.fundo);
    await expect.poll(async () => (await chamadas()).at(-1)).toEqual({ color: casa.fundo, symbolColor: casa.simbolo, height: 38 });
  } finally {
    await aberto.limpar();
  }
});
