import { expect, test, type Page } from '@playwright/test';
import type { MimicAberto } from '../../apoio/abrir-mimic';
import { linhaDoNome } from '../../apoio/arvore-na-interface';
import { barraDeTitulo, tituloEsperado } from '../../apoio/barra-de-titulo';
import { opcoesDoSeletor } from '../../apoio/projetos-na-interface';
import { abrirComWorkspaces } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 12 (F-17, R-17.3, CA-17.10): a barra de título mostra "Mimic Labs" à esquerda, sempre visível, no lugar do
// ícone e de "Mimic"; "Mimic Labs" nunca encolhe (nem a 800 px). O título da janela (o da página e o da janela do Windows, que o
// principal recebe) segue os quatro casos: "<item> — <projeto> — Mimic Labs", "<projeto> — Mimic Labs" sem item,
// "<workspace> — Mimic Labs" com workspace vazio e "Mimic Labs" sem workspace. Clicar no nome do projeto abre o seletor.

const marca = (janela: Page) => barraDeTitulo(janela).locator('.barra-de-titulo__marca');

async function tituloDoWindows(mimic: MimicAberto): Promise<string> {
  return mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((j) => j.webContents.getURL().startsWith('app://'))!.getTitle());
}

async function confereTitulo(mimic: MimicAberto, esperado: string): Promise<void> {
  await expect(mimic.janela).toHaveTitle(esperado);
  await expect.poll(() => tituloDoWindows(mimic)).toBe(esperado);
}

test('CA-17.10: "Mimic Labs" e os quatro títulos; "Mimic Labs" não encolhe a 800 px', async () => {
  // Projeto ativo: "<projeto> — Mimic Labs" e, com o arquivo aberto, "<item> — <projeto> — Mimic Labs".
  const comProjeto = await abrirComWorkspaces([{ id: 'w1', nome: 'Hiperbanco', projetos: 2 }], 'w1-p1');
  try {
    const { mimic, janela } = comProjeto;
    await expect(marca(janela)).toHaveText('Mimic Labs');
    await expect(barraDeTitulo(janela).locator('img')).toHaveCount(0);
    await confereTitulo(mimic, tituloEsperado({ projeto: 'Hiperbanco 1' }));
    await linhaDoNome(janela, 'alfa.txt').click();
    await confereTitulo(mimic, tituloEsperado({ item: 'alfa.txt', projeto: 'Hiperbanco 1' }));

    // Clicar no nome do projeto na barra abre o seletor de projetos.
    await barraDeTitulo(janela).getByRole('button', { name: 'Hiperbanco 1' }).click();
    await expect(opcoesDoSeletor(janela)).toHaveCount(2);
    await janela.keyboard.press('Escape');

    // A 800 px, "Mimic Labs" inteiro: sem corte, com a mesma largura, e nada por cima dele.
    const larga = await marca(janela).evaluate((e) => e.getBoundingClientRect().width);
    await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((j) => j.webContents.getURL().startsWith('app://'))!.setSize(800, 600));
    await expect.poll(() => janela.evaluate(() => window.innerWidth)).toBeLessThanOrEqual(802);
    const medida = await marca(janela).evaluate((e) => {
      const r = e.getBoundingClientRect();
      const centro = document.querySelector('.barra-de-titulo__centro')!.getBoundingClientRect();
      return { largura: r.width, cortado: e.scrollWidth > e.clientWidth, direita: r.right, esquerda: r.left, inicioDoCentro: centro.left };
    });
    expect(medida.cortado).toBe(false);
    expect(Math.abs(medida.largura - larga)).toBeLessThan(0.5);
    expect(medida.esquerda).toBeGreaterThanOrEqual(0);
    expect(medida.direita).toBeLessThanOrEqual(medida.inicioDoCentro);
  } finally {
    await comProjeto.limpar();
  }

  // Workspace vazio: "<workspace> — Mimic Labs".
  const vazio = await abrirComWorkspaces([{ id: 'w1', nome: 'Casa', projetos: 0 }], null);
  try {
    await expect(marca(vazio.janela)).toHaveText('Mimic Labs');
    await confereTitulo(vazio.mimic, tituloEsperado({ workspace: 'Casa' }));
  } finally {
    await vazio.limpar();
  }

  // Sem workspace: "Mimic Labs".
  const nenhum = await abrirComWorkspaces([], null);
  try {
    await expect(marca(nenhum.janela)).toHaveText('Mimic Labs');
    await confereTitulo(nenhum.mimic, tituloEsperado());
  } finally {
    await nenhum.limpar();
  }
});
