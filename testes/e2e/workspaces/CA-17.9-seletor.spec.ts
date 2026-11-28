import { expect, test, type Page } from '@playwright/test';
import { linhaDoNome } from '../../apoio/arvore-na-interface';
import { arvore, ativarProjetoPeloSeletor, opcoesDoSeletor, seletorDeProjetos } from '../../apoio/projetos-na-interface';
import { argumentosParaPrograma, criarTerminal, esperarPonte, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 12 (F-17, R-17.4, R-17.17, CA-17.9): o seletor de projetos no topo do explorador, antes do nome da pasta e
// da lupa, lista os projetos do workspace ativo na ordem, cada um com a marca da cor, o nome e os indicadores (nome falado
// "<nome>, terminal em execução"); escolher um projeto (clique ou teclado) troca árvore, abas do editor e terminais.

const abasDoEditor = (janela: Page) => janela.locator('[role="tablist"][aria-label="Abas do editor"] [role="tab"]');
const abasDeTerminal = (janela: Page) => janela.locator('[role="tablist"][aria-label="Terminais"] [role="tab"]');
const nomeDaPastaNaArvore = (janela: Page) => arvore(janela).locator('.arvore__rotulo');

test('CA-17.9: indicadores nas opções; escolher troca árvore, abas e terminais', async () => {
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Hiperbanco', projetos: 3 },
      { id: 'w2', nome: 'Casa', projetos: 1 },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    // No topo do explorador, antes do nome da pasta e da lupa, com o projeto ativo.
    const seletor = seletorDeProjetos(janela);
    await expect(seletor).toHaveCount(1);
    await expect(arvore(janela).locator('[role="combobox"][data-foco="seletor-de-projetos"]')).toHaveCount(1);
    await expect(seletor).toContainText('Hiperbanco 1');
    // O nome acessível diz o rótulo e o projeto atual (o leitor de tela ouve "Projeto Hiperbanco 1", não só "Projeto").
    await expect(seletor).toHaveAccessibleName('Projeto Hiperbanco 1');
    await expect(seletor).toHaveAttribute('aria-expanded', 'false');
    const [ySeletor, yNome] = await Promise.all([seletor.evaluate((e) => e.getBoundingClientRect().top), nomeDaPastaNaArvore(janela).evaluate((e) => e.getBoundingClientRect().top)]);
    expect(ySeletor).toBeLessThan(yNome);

    // No primeiro projeto: uma aba do editor e um terminal que fica em execução.
    await linhaDoNome(janela, 'alfa.txt').click();
    await expect(abasDoEditor(janela)).toHaveCount(1);
    await esperarPonte(janela);
    await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'dorme.mjs', 600_000));
    await expect(abasDeTerminal(janela)).toHaveCount(1);

    // Escolher o segundo pelo clique: árvore, abas e terminais passam a ser os dele.
    await ativarProjetoPeloSeletor(janela, 'Hiperbanco 2');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p2' });
    await expect(nomeDaPastaNaArvore(janela)).toHaveText('Hiperbanco 2');
    await expect(abasDoEditor(janela)).toHaveCount(0);
    await expect(abasDeTerminal(janela)).toHaveCount(0);

    // A lista: só os projetos do workspace ativo, na ordem, com cor, estado, o ativo marcado e o indicador de execução.
    await seletorDeProjetos(janela).click();
    await expect(seletor).toHaveAttribute('aria-expanded', 'true');
    const opcoes = opcoesDoSeletor(janela);
    await expect(opcoes).toHaveCount(3);
    expect(await opcoes.evaluateAll((lista) => lista.map((o) => [o.getAttribute('data-projeto-id'), o.getAttribute('data-cor'), o.getAttribute('data-estado'), o.getAttribute('aria-selected')]))).toEqual([
      ['w1-p1', 'c1', 'disponivel', 'false'],
      ['w1-p2', 'c2', 'disponivel', 'true'],
      ['w1-p3', 'c3', 'disponivel', 'false'],
    ]);
    const primeira = janela.locator('[role="option"][data-projeto-id="w1-p1"]');
    await expect(primeira).toHaveAccessibleName('Hiperbanco 1, terminal em execução', { timeout: 30_000 });
    await expect(primeira.locator('[data-marca="em-execucao"]')).toHaveCount(1);
    await expect(primeira.locator('[data-marca="cor"]')).toHaveCount(1);
    await expect(janela.locator('[role="option"][data-projeto-id="w1-p2"]')).toHaveAccessibleName('Hiperbanco 2');

    // Esc fecha e devolve o foco ao seletor.
    await janela.keyboard.press('Escape');
    await expect(opcoes).toHaveCount(0);
    await expect(seletor).toBeFocused();

    // Pelo teclado: seta abre, Home vai ao primeiro, Enter escolhe. Volta tudo do primeiro projeto.
    await janela.keyboard.press('ArrowDown');
    await expect(opcoes).toHaveCount(3);
    await janela.keyboard.press('Home');
    await expect(seletor).toHaveAttribute('aria-activedescendant', (await primeira.getAttribute('id'))!);
    await janela.keyboard.press('Enter');
    await expect(opcoes).toHaveCount(0);
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p1' });
    await expect(nomeDaPastaNaArvore(janela)).toHaveText('Hiperbanco 1');
    await expect(abasDoEditor(janela)).toHaveCount(1);
    await expect(abasDeTerminal(janela)).toHaveCount(1);

    // Busca pela digitação: "Hiperbanco 3" pelo começo do nome.
    await seletor.focus();
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.type('Hiperbanco 3');
    await expect(seletor).toHaveAttribute('aria-activedescendant', (await janela.locator('[role="option"][data-projeto-id="w1-p3"]').getAttribute('id'))!);
    await janela.keyboard.press('Escape');
  } finally {
    await aberto.limpar();
  }
});

test('mais de 8 projetos: campo de filtro no topo da lista', async () => {
  const aberto = await abrirComWorkspaces([{ id: 'w1', nome: 'Muitos', projetos: 9 }], 'w1-p1');
  const { janela } = aberto;
  try {
    await seletorDeProjetos(janela).click();
    const filtro = janela.getByRole('textbox', { name: 'Filtrar projetos' });
    await expect(filtro).toBeFocused();
    await expect(opcoesDoSeletor(janela)).toHaveCount(9);
    await janela.keyboard.type('s 9');
    await expect(opcoesDoSeletor(janela)).toHaveCount(1);
    await janela.keyboard.press('Enter');
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p9' });
    await expect(opcoesDoSeletor(janela)).toHaveCount(0);
  } finally {
    await aberto.limpar();
  }
});
