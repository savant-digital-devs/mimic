import { rmSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { CONFIGURACOES_DO_PROJETO, FECHAR, FECHAR_PROJETO, MOSTRAR_NO_EXPLORER, REMOVER_DA_LISTA } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import {
  abrirComProjetos,
  abrirConfiguracoes,
  abrirMenu,
  barraDeProjetos,
  campoDoNome,
  dialogoDeConfiguracoes,
  iconesDaBarra,
  menuDoProjeto,
  type ComoAbrirOMenu,
} from '../../apoio/configuracoes-do-projeto';
import { estadosDaFatia } from '../../apoio/montador';
import '../../apoio/montagens/barra-de-projetos';
import '../../apoio/montagens/menu-do-projeto';

// Plano 03, tarefa 13 (R-07.2, R-06.6, R-06.9): o menu do projeto desenhado na interface e o diálogo de configurações.

const itens = (janela: Page) => menuDoProjeto(janela).getByRole('menuitem');

for (const como of ['botao-direito', 'tecla-de-menu', 'shift-f10'] as const satisfies readonly ComoAbrirOMenu[]) {
  test(`o menu abre por ${como} no ícone, com os três itens e o foco no primeiro; Esc fecha e devolve o foco ao ícone`, async () => {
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
      await expect(iconesDaBarra(janela).nth(1)).toHaveAttribute('aria-expanded', 'true');
      // Desenhado na interface, ao lado do ícone (nunca o menu nativo): começa depois do ícone, na altura dele, sai da barra
      // e fica inteiro à vista. Pode cobrir a borda da barra, como no mockup (`.menu` em left: 50px numa barra de 54).
      const caixaDoMenu = (await menu.boundingBox())!;
      const caixaDoIcone = (await iconesDaBarra(janela).nth(1).boundingBox())!;
      const caixaDaBarra = (await barraDeProjetos(janela).boundingBox())!;
      expect(caixaDoMenu.x).toBeGreaterThanOrEqual(caixaDoIcone.x + caixaDoIcone.width);
      expect(caixaDoMenu.x + caixaDoMenu.width).toBeGreaterThan(caixaDaBarra.x + caixaDaBarra.width);
      expect(Math.abs(caixaDoMenu.y - caixaDoIcone.y)).toBeLessThanOrEqual(1);
      await expect(menu).toBeInViewport({ ratio: 1 });

      await janela.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(iconesDaBarra(janela).nth(1)).toBeFocused();
      await expect(iconesDaBarra(janela).nth(1)).toHaveAttribute('aria-expanded', 'false');
      // Abrir o menu não ativa o projeto.
      await expect(iconesDaBarra(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    } finally {
      await aberto.limpar();
    }
  });
}

test('teclado do menu: setas dão a volta, Home e End vão às pontas, Tab fecha e devolve o foco ao ícone', async () => {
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
    await expect(iconesDaBarra(janela).nth(0)).toBeFocused();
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
    await expect(iconesDaBarra(janela)).toHaveCount(1);
    await expect(dialogoDeConfiguracoes(janela)).toHaveCount(0);
  } finally {
    await aberto.limpar();
  }
});

test('no projeto indisponível o menu só tem "Remover da lista", que tira o projeto da barra', async () => {
  const aberto = await abrirComProjetos([
    { nome: 'Loja', cor: 'c1' },
    { nome: 'Blog', cor: 'c2' },
  ]);
  try {
    const { janela } = aberto;
    await expect(iconesDaBarra(janela)).toHaveCount(2);
    // A pasta do segundo some com o Mimic aberto; "não encontrado" na raiz pela árvore marca o indisponível (D-125).
    rmSync(aberto.pastas[1]!, { recursive: true, force: true });
    await janela.evaluate(() => window.mimic.arvore.listarPasta({ projetoId: 'p2', pastaId: 'p2-pasta', relativo: '' }));
    await expect(iconesDaBarra(janela).nth(1)).toHaveAttribute('data-estado', 'indisponivel');

    await abrirMenu(janela, 1, 'tecla-de-menu');
    await expect(itens(janela)).toHaveText([REMOVER_DA_LISTA]);
    await janela.keyboard.press('Enter');
    await expect(iconesDaBarra(janela)).toHaveCount(1);
    await expect(iconesDaBarra(janela).nth(0)).toHaveAccessibleName(/^Loja /);
    // O ícone saiu: o foco vai ao ícone do ativo, não ao corpo da página.
    await expect(iconesDaBarra(janela).nth(0)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('"Fechar projeto" tira o projeto da barra e o foco vai ao ícone do ativo', async () => {
  const aberto = await abrirComProjetos([
    { nome: 'Loja', cor: 'c1' },
    { nome: 'Blog', cor: 'c2' },
  ]);
  try {
    const { janela } = aberto;
    const menu = await abrirMenu(janela, 0);
    await menu.getByRole('menuitem', { name: FECHAR_PROJETO }).click();
    await expect(iconesDaBarra(janela)).toHaveCount(1);
    await expect(iconesDaBarra(janela).nth(0)).toHaveAccessibleName(/^Blog /);
    await expect(iconesDaBarra(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    await expect(iconesDaBarra(janela).nth(0)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('configurações: diálogo modal com o título, foco inicial no nome, Tab preso; Esc fecha e o foco volta ao ícone', async () => {
  const aberto = await abrirComProjetos([
    { nome: 'Loja', cor: 'c1' },
    { nome: 'Blog', cor: 'c2' },
  ]);
  try {
    const { janela } = aberto;
    const dialogo = await abrirConfiguracoes(janela, 1);
    await expect(dialogo).toHaveAttribute('aria-modal', 'true');
    await expect(dialogo).toContainText(aberto.pastas[1]!);
    await expect(campoDoNome(janela)).toBeFocused();
    await expect(campoDoNome(janela)).toHaveValue('Blog');
    await expect(dialogo.getByRole('radiogroup').getByRole('radio')).toHaveCount(8);

    // Tab percorre só o diálogo: campo, a cor escolhida, "Fechar" e de volta ao campo; Shift+Tab dá a volta ao contrário.
    await janela.keyboard.press('Tab');
    await expect(dialogo.getByRole('radio', { checked: true })).toBeFocused();
    await janela.keyboard.press('Tab');
    await expect(dialogo.getByRole('button', { name: FECHAR })).toBeFocused();
    await janela.keyboard.press('Tab');
    await expect(campoDoNome(janela)).toBeFocused();
    await janela.keyboard.press('Shift+Tab');
    await expect(dialogo.getByRole('button', { name: FECHAR })).toBeFocused();

    // Modal: Ctrl+2 com o foco no diálogo não troca o projeto ativo (os atalhos da janela não recebem a tecla).
    await janela.keyboard.press('Control+Digit2');
    await expect(iconesDaBarra(janela).nth(0)).toHaveAttribute('aria-current', 'true');

    await janela.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
    await expect(iconesDaBarra(janela).nth(1)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('configurações: "Fechar" fecha o diálogo e o foco volta ao ícone', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = aberto;
    const dialogo = await abrirConfiguracoes(janela, 0);
    await dialogo.getByRole('button', { name: FECHAR }).click();
    await expect(dialogo).toBeHidden();
    await expect(iconesDaBarra(janela).nth(0)).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('configurações: clique em área não focável põe o foco no diálogo e os atalhos da janela continuam bloqueados', async () => {
  const aberto = await abrirComProjetos([
    { nome: 'Loja', cor: 'c1' },
    { nome: 'Blog', cor: 'c2' },
  ]);
  try {
    const { janela } = aberto;
    const dialogo = await abrirConfiguracoes(janela, 0);
    await dialogo.getByRole('heading', { name: CONFIGURACOES_DO_PROJETO }).click();
    await expect(dialogo).toBeFocused();
    await janela.keyboard.press('Control+Digit2');
    await janela.keyboard.press('Control+KeyO');
    await expect(iconesDaBarra(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    const seletores = (await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao === 'escolherPasta');
    expect(seletores).toEqual([]);
    await expect(dialogo).toBeVisible();
  } finally {
    await aberto.limpar();
  }
});

test('configurações abertas de um projeto fechado por outro caminho: o diálogo some e o foco vai ao ícone do ativo', async () => {
  const aberto = await abrirComProjetos([
    { nome: 'Loja', cor: 'c1' },
    { nome: 'Blog', cor: 'c2' },
  ]);
  try {
    const { janela } = aberto;
    const dialogo = await abrirConfiguracoes(janela, 1);
    await janela.evaluate(() => window.mimic.projetos.fechar({ projetoId: 'p2' }));
    await expect(dialogo).toBeHidden();
    await expect(iconesDaBarra(janela)).toHaveCount(1);
    await expect(iconesDaBarra(janela).nth(0)).toBeFocused();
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
      await expect(iconesDaBarra(mimic.janela)).toHaveCount(1);
      expect(mimic.violacoesDePolitica()).toEqual([]);
    } finally {
      await mimic.fechar();
    }
  }
});
