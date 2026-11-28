import { rmSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { CONFIGURACOES_DO_PROJETO, FECHAR, FECHAR_PROJETO, MOSTRAR_NO_EXPLORER, REMOVER_DA_LISTA } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import {
  abrirComProjetos,
  abrirConfiguracoes,
  abrirMenu,
  campoDoNome,
  dialogoDeConfiguracoes,
  iconesDaBarra,
  menuDoProjeto,
  type ComoAbrirOMenu,
} from '../../apoio/configuracoes-do-projeto';
import { estadosDaFatia } from '../../apoio/montador';
import '../../apoio/montagens/barra-de-projetos';
import '../../apoio/montagens/menu-do-projeto';
import { projetosDaBarra, quantosProjetosAbertos, seletorDeProjetos } from '../../apoio/projetos-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 03, tarefa 13 (R-07.2, R-06.6, R-06.9): o menu do projeto desenhado na interface e o diálogo de configurações.
// Reescrito no plano 18a, tarefa 17 (R-07.2 alterada por F-17, R-17.4): o menu abre numa opção da lista do seletor de projetos
// (os ícones saíram da coluna), aparece ao lado dela e devolve o foco ao seletor, com a opção destacada (R-06.9); as
// configurações devolvem o foco a quem abriu o menu (o seletor). Com um workspace só, não há "Mover para…" (nenhum destino).

const itens = (janela: Page) => menuDoProjeto(janela).getByRole('menuitem');

/** Dois workspaces: "Geral" com Loja e Blog (Loja ativo) e "Casa" com um projeto (para Ctrl+2 ter o que ativar). */
const comDoisWorkspaces = () =>
  abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Geral', projetos: 2, nomes: ['Loja', 'Blog'] },
      { id: 'w2', nome: 'Casa', projetos: 1 },
    ],
    'w1-p1',
  );

for (const como of ['botao-direito', 'tecla-de-menu', 'shift-f10'] as const satisfies readonly ComoAbrirOMenu[]) {
  test(`o menu abre por ${como} na opção do seletor, com os três itens e o foco no primeiro; Esc fecha e devolve o foco ao seletor`, async () => {
    const aberto = await abrirComProjetos([
      { nome: 'Loja', cor: 'c1' },
      { nome: 'Blog', cor: 'c2' },
    ]);
    try {
      const { janela } = aberto;
      const menu = await abrirMenu(janela, 1, como);
      await expect(menu).toHaveAccessibleName('Blog');
      await expect(itens(janela)).toHaveText([CONFIGURACOES_DO_PROJETO, MOSTRAR_NO_EXPLORER, FECHAR_PROJETO]);
      await expect(itens(janela).nth(0)).toBeFocused();
      // A opção de onde o menu abriu fica destacada.
      await expect(iconesDaBarra(janela).nth(1)).toHaveAttribute('data-destacada', 'true');
      // Desenhado na interface, ao lado da opção (nunca o menu nativo): começa depois dela, na altura dela, e fica inteiro à vista.
      const caixaDoMenu = (await menu.boundingBox())!;
      const caixaDaOpcao = (await iconesDaBarra(janela).nth(1).boundingBox())!;
      expect(caixaDoMenu.x).toBeGreaterThanOrEqual(caixaDaOpcao.x + caixaDaOpcao.width);
      expect(Math.abs(caixaDoMenu.y - caixaDaOpcao.y)).toBeLessThanOrEqual(1);
      await expect(menu).toBeInViewport({ ratio: 1 });

      await janela.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      // O foco volta ao seletor, com a mesma opção destacada (R-06.9).
      await expect(seletorDeProjetos(janela)).toBeFocused();
      await expect(seletorDeProjetos(janela)).toHaveAttribute('aria-activedescendant', (await iconesDaBarra(janela).nth(1).getAttribute('id'))!);
      // Abrir o menu não ativa o projeto.
      await expect(iconesDaBarra(janela).nth(0)).toHaveAttribute('aria-selected', 'true');
      await expect(iconesDaBarra(janela).nth(1)).toHaveAttribute('aria-selected', 'false');
    } finally {
      await aberto.limpar();
    }
  });
}

test('teclado do menu: setas dão a volta, Home e End vão às pontas, Tab fecha e devolve o foco ao seletor', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = aberto;
    await abrirMenu(janela, 0, 'shift-f10');
    await janela.keyboard.press('ArrowDown');
    await expect(itens(janela).nth(1)).toBeFocused();
    await janela.keyboard.press('ArrowDown');
    await janela.keyboard.press('ArrowDown');
    await expect(itens(janela).nth(0)).toBeFocused();
    await janela.keyboard.press('ArrowUp');
    await expect(itens(janela).nth(2)).toBeFocused();
    await janela.keyboard.press('Home');
    await expect(itens(janela).nth(0)).toBeFocused();
    await janela.keyboard.press('End');
    await expect(itens(janela).nth(2)).toBeFocused();
    await janela.keyboard.press('Tab');
    await expect(menuDoProjeto(janela)).toBeHidden();
    await expect(seletorDeProjetos(janela)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('clique fora fecha o menu sem escolher nada', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = aberto;
    await abrirMenu(janela, 0);
    await janela.mouse.click(600, 300);
    await expect(menuDoProjeto(janela)).toBeHidden();
    expect(await quantosProjetosAbertos(janela)).toBe(1);
    await expect(dialogoDeConfiguracoes(janela)).toHaveCount(0);
  } finally {
    await aberto.limpar();
  }
});

test('no projeto indisponível o menu só tem "Remover da lista", que tira o projeto do seletor', async () => {
  const aberto = await abrirComProjetos([
    { nome: 'Loja', cor: 'c1' },
    { nome: 'Blog', cor: 'c2' },
  ]);
  try {
    const { janela } = aberto;
    expect(await quantosProjetosAbertos(janela)).toBe(2);
    // A pasta do segundo some com o Mimic aberto; "não encontrado" na raiz pela árvore marca o indisponível (D-125).
    rmSync(aberto.pastas[1]!, { recursive: true, force: true });
    await janela.evaluate(() => window.mimic.arvore.listarPasta({ projetoId: 'p2', pastaId: 'p2-pasta', relativo: '' }));
    await expect.poll(async () => (await projetosDaBarra(janela))[1]?.estado).toBe('indisponivel');

    await abrirMenu(janela, 1, 'tecla-de-menu');
    await expect(itens(janela)).toHaveText([REMOVER_DA_LISTA]);
    await janela.keyboard.press('Enter');
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(1);
    // A opção saiu: o foco volta ao seletor do ativo, não ao corpo da página.
    await expect(seletorDeProjetos(janela)).toBeFocused();
    expect((await projetosDaBarra(janela)).map((p) => p.nome)).toEqual(['Loja']);
  } finally {
    await aberto.limpar();
  }
});

test('"Fechar projeto" tira o projeto do seletor e o foco vai ao seletor do novo ativo', async () => {
  const aberto = await abrirComProjetos([
    { nome: 'Loja', cor: 'c1' },
    { nome: 'Blog', cor: 'c2' },
  ]);
  try {
    const { janela } = aberto;
    const menu = await abrirMenu(janela, 0);
    await menu.getByRole('menuitem', { name: FECHAR_PROJETO }).click();
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(1);
    await expect(seletorDeProjetos(janela)).toBeFocused();
    await expect(seletorDeProjetos(janela)).toContainText('Blog');
    expect(await projetosDaBarra(janela)).toEqual([{ iniciais: '', nome: 'Blog', cor: 'c2', ativo: true, estado: 'disponivel' }]);
  } finally {
    await aberto.limpar();
  }
});

test('configurações: diálogo modal com o título, foco inicial no nome, Tab preso; Esc fecha e o foco volta ao seletor', async () => {
  const aberto = await comDoisWorkspaces();
  try {
    const { janela } = aberto;
    const dialogo = await abrirConfiguracoes(janela, 1);
    await expect(dialogo).toHaveAttribute('aria-modal', 'true');
    await expect(dialogo).toContainText(aberto.pastas.get('w1-p2')!);
    await expect(campoDoNome(janela)).toBeFocused();
    await expect(campoDoNome(janela)).toHaveValue('Blog');
    await expect(dialogo.getByRole('radiogroup', { name: 'Cor' }).getByRole('radio')).toHaveCount(8);

    // Tab percorre só o diálogo: campo, a cor escolhida, "Fechar" e de volta ao campo; Shift+Tab dá a volta ao contrário.
    await janela.keyboard.press('Tab');
    await expect(dialogo.getByRole('radiogroup', { name: 'Cor' }).getByRole('radio', { checked: true })).toBeFocused();
    await janela.keyboard.press('Tab');
    await expect(dialogo.getByRole('button', { name: FECHAR })).toBeFocused();
    await janela.keyboard.press('Tab');
    await expect(campoDoNome(janela)).toBeFocused();
    await janela.keyboard.press('Shift+Tab');
    await expect(dialogo.getByRole('button', { name: FECHAR })).toBeFocused();

    // Modal: Ctrl+2 com o foco no diálogo não troca o workspace nem o projeto ativo (os atalhos da janela não recebem a tecla).
    await janela.keyboard.press('Control+Digit2');
    expect(await ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p1' });

    await janela.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    await expect(seletorDeProjetos(janela)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('configurações: "Fechar" fecha o diálogo e o foco volta ao seletor', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = aberto;
    const dialogo = await abrirConfiguracoes(janela, 0);
    await dialogo.getByRole('button', { name: FECHAR }).click();
    await expect(dialogo).toBeHidden();
    await expect(seletorDeProjetos(janela)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('configurações: clique em área não focável põe o foco no diálogo e os atalhos da janela continuam bloqueados', async () => {
  const aberto = await comDoisWorkspaces();
  try {
    const { janela } = aberto;
    const dialogo = await abrirConfiguracoes(janela, 0);
    await dialogo.getByRole('heading', { name: CONFIGURACOES_DO_PROJETO }).click();
    await expect(dialogo).toBeFocused();
    await janela.keyboard.press('Control+Digit2');
    await janela.keyboard.press('Control+KeyO');
    expect(await ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p1' });
    const seletores = (await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao === 'escolherPasta');
    expect(seletores).toEqual([]);
    await expect(dialogo).toBeVisible();
  } finally {
    await aberto.limpar();
  }
});

test('configurações abertas de um projeto fechado por outro caminho: o diálogo some e o foco vai ao seletor do ativo', async () => {
  const aberto = await abrirComProjetos([
    { nome: 'Loja', cor: 'c1' },
    { nome: 'Blog', cor: 'c2' },
  ]);
  try {
    const { janela } = aberto;
    const dialogo = await abrirConfiguracoes(janela, 1);
    await janela.evaluate(() => window.mimic.projetos.fechar({ projetoId: 'p2' }));
    await expect(dialogo).toBeHidden();
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(1);
    await expect(seletorDeProjetos(janela)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('as montagens menu-do-projeto, configuracoes-do-projeto e configuracoes-nome-vazio levam a janela ao estado, também remontadas', async () => {
  test.setTimeout(180_000);
  const conferir: Record<string, (janela: Page) => Promise<void>> = {
    'menu-do-projeto': (janela) => expect(menuDoProjeto(janela).getByRole('menuitem').nth(0)).toBeFocused(),
    'configuracoes-do-projeto': (janela) => expect(campoDoNome(janela)).toBeFocused(),
    'configuracoes-nome-vazio': async (janela) => {
      await expect(campoDoNome(janela)).toBeFocused();
      await expect(campoDoNome(janela)).toHaveAttribute('aria-invalid', 'true');
    },
  };
  const nomes = Object.keys(conferir);
  const estados = estadosDaFatia(2).filter((e) => nomes.includes(e.nome));
  expect(estados.map((e) => e.nome)).toEqual(nomes);
  for (const estado of estados) {
    const mimic = await abrirMimic();
    try {
      await estado.preparar(mimic.janela);
      await conferir[estado.nome]!(mimic.janela);
      // Remontar como o rastreador faz (recarga + preparar de novo): a mesma tela, com um projeto só.
      await mimic.janela.reload();
      await estado.preparar(mimic.janela);
      await conferir[estado.nome]!(mimic.janela);
      expect(await quantosProjetosAbertos(mimic.janela)).toBe(1);
      expect(mimic.violacoesDePolitica()).toEqual([]);
    } finally {
      await mimic.fechar();
    }
  }
});
