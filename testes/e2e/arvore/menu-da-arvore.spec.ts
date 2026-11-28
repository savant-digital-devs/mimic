import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { motivoDe } from '../../../src/compartilhado/erros';
import { ATUALIZAR, MENU_DA_ARVORE, MENU_DO_ITEM, MOSTRAR_NO_EXPLORER, semLeitura } from '../../../src/compartilhado/textos';
import { chamadasDoSistema, esperarObservacao, linhaDoNome, linhaDoRelativo, listaDaArvore, projetoAtivo } from '../../apoio/arvore-na-interface';
import { abrirMimic, type MimicAberto, type OpcoesAbrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, itensDaArvore } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { doisQuadros, regiaoComFoco } from '../../apoio/visoes';

// O menu de contexto da árvore (R-02.11, D-152; fatia 03, dívida da D-143): "Mostrar no Explorer" marca o item pelo principal
// (no artefato de teste o Sistema substituto só registra `selecionarNoExplorer`: nada abre de verdade), a falha vai para a
// lista de avisos, e o espaço vazio da lista tem um menu só com "Atualizar", aberto no ponto do clique.

const menu = (janela: Page) => janela.getByRole('menu');
const avisos = (janela: Page) => janela.getByRole('region', { name: 'Avisos' }).getByRole('alert');

/** O que o Sistema de teste recebeu, fora os seletores de pasta. */
async function acoesDoSistema(janela: Page): Promise<string[]> {
  return (await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao !== 'escolherPasta').map((c) => `${c.acao} ${c.valor}`);
}

/** Uma pasta pequena (cabe na área da árvore com espaço vazio embaixo) aberta como projeto. */
async function abrirPequena(opcoes: OpcoesAbrirMimic = {}): Promise<{ pasta: string; mimic: MimicAberto; janela: Page; limpar(): Promise<void> }> {
  const base = pastaTemporaria('mimic-teste-menu-arvore-');
  const pasta = join(base, 'pequena');
  mkdirSync(join(pasta, 'docs'), { recursive: true });
  writeFileSync(join(pasta, 'a.txt'), '');
  writeFileSync(join(pasta, 'b.txt'), '');
  const mimic = await abrirMimic(opcoes);
  await abrirPelaInterface(mimic, pasta);
  await expect(itensDaArvore(mimic.janela)).toHaveCount(3);
  // A pasta entra por "Abrir pasta…" e "Novo workspace" (R-17.7): o teste começa depois da ligação da observação.
  await esperarObservacao(mimic.janela, 'ativa');
  return {
    pasta,
    mimic,
    janela: mimic.janela,
    async limpar() {
      await mimic.fechar();
      rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/** Um ponto no espaço vazio da lista, abaixo das linhas. */
async function pontoVazio(janela: Page): Promise<{ x: number; y: number }> {
  const caixa = (await listaDaArvore(janela).boundingBox())!;
  const linhas = await itensDaArvore(janela).count();
  expect(caixa.height, 'a lista tem espaço vazio embaixo').toBeGreaterThan(linhas * 24 + 120);
  return { x: Math.round(caixa.x + 30), y: Math.round(caixa.y + linhas * 24 + 80) };
}

test('CA-02.9: Mostrar no Explorer num arquivo registra selecionarNoExplorer com o caminho do arquivo no substituto', async () => {
  const projeto = await criarProjeto('basico');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    await esperarObservacao(janela, 'ativa');
    await linhaDoNome(janela, 'src').click();
    const index = linhaDoRelativo(janela, 'src\\index.ts');
    await index.click({ button: 'right' });
    await menu(janela).getByRole('menuitem', { name: MOSTRAR_NO_EXPLORER }).click();
    await expect.poll(() => chamadasDoSistema(janela, 'selecionarNoExplorer')).toEqual([join(projeto.pasta, 'src', 'index.ts')]);
    // Só a marcação do item: nem a pasta aberta pelo shell (`mostrarNoExplorer`), nem link, nem texto copiado.
    expect(await acoesDoSistema(janela)).toEqual([`selecionarNoExplorer ${join(projeto.pasta, 'src', 'index.ts')}`]);
    await expect(index).toBeFocused();
    await expect(avisos(janela)).toHaveCount(0);

    // Numa pasta, a própria pasta é marcada.
    await linhaDoNome(janela, 'Beta').click({ button: 'right' });
    await menu(janela).getByRole('menuitem', { name: MOSTRAR_NO_EXPLORER }).click();
    await expect.poll(() => chamadasDoSistema(janela, 'selecionarNoExplorer')).toEqual([join(projeto.pasta, 'src', 'index.ts'), join(projeto.pasta, 'Beta')]);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('CA-02.9: Mostrar no Explorer num arquivo apagado depois de listado avisa "Não foi possível ler <caminho>: arquivo não encontrado"', async () => {
  // Observador mudo (assina e nunca avisa): a linha do arquivo apagado continua na árvore, como na janela entre o disco
  // mudar e a árvore saber.
  const projeto = await criarProjeto('basico');
  const mimic = await abrirMimic({ env: { MIMIC_TESTE_OBSERVADOR: 'mudo' } });
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    // Assinado, o gerente pede uma releitura de tudo (emenda 3): ela precisa ter passado antes de apagar.
    await esperarObservacao(janela, 'ativa');
    await linhaDoNome(janela, 'src').click();
    const index = linhaDoRelativo(janela, 'src\\index.ts');
    await expect(index).toBeVisible();
    rmSync(join(projeto.pasta, 'src', 'index.ts'));
    const { caminho } = await projetoAtivo(janela);

    await index.click({ button: 'right' });
    await menu(janela).getByRole('menuitem', { name: MOSTRAR_NO_EXPLORER }).click();
    const texto = semLeitura(join(caminho, 'src', 'index.ts'), motivoDe('NAO_ENCONTRADO'));
    expect(texto).toBe(`Não foi possível ler ${join(caminho, 'src', 'index.ts')}: arquivo não encontrado`);
    await expect(avisos(janela).filter({ hasText: texto })).toHaveCount(1);
    expect(await chamadasDoSistema(janela, 'selecionarNoExplorer')).toEqual([]);
    // O projeto continua disponível e a linha continua (a ação não mexe na árvore, D-152).
    await expect(index).toBeVisible();
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('CA-02.10: botão direito no espaço vazio abre o menu no ponto com Atualizar, e Esc fecha e devolve o foco', async () => {
  const aberta = await abrirPequena({ env: { MIMIC_TESTE_OBSERVADOR: 'mudo' } });
  const { janela } = aberta;
  try {
    // O foco móvel numa linha (a âncora do menu do espaço vazio).
    const b = linhaDoNome(janela, 'b.txt');
    await b.click();
    await expect(b).toBeFocused();

    const ponto = await pontoVazio(janela);
    await janela.mouse.click(ponto.x, ponto.y, { button: 'right' });
    const doVazio = janela.getByRole('menu', { name: MENU_DA_ARVORE });
    await expect(doVazio).toBeVisible();
    await doisQuadros(janela);
    await expect(menu(janela)).toHaveCount(1);
    await expect(doVazio.getByRole('menuitem')).toHaveText([ATUALIZAR]);
    await expect(doVazio.getByRole('menuitem').first()).toBeFocused();
    // No ponto do clique (o canto de cima à esquerda do menu).
    const caixa = (await doVazio.boundingBox())!;
    expect(Math.abs(caixa.x - ponto.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(caixa.y - ponto.y)).toBeLessThanOrEqual(1);

    await janela.keyboard.press('Escape');
    await expect(menu(janela)).toHaveCount(0);
    await expect(b).toBeFocused();
    expect(await acoesDoSistema(janela)).toEqual([]);

    // "Atualizar" relê a árvore: com o observador mudo, só ele traz o arquivo criado por fora.
    writeFileSync(join(aberta.pasta, 'novo.txt'), '');
    await janela.mouse.click(ponto.x, ponto.y, { button: 'right' });
    await doVazio.getByRole('menuitem', { name: ATUALIZAR }).click();
    await expect(linhaDoNome(janela, 'novo.txt')).toBeVisible();
    await expect(menu(janela)).toHaveCount(0);
    expect(await regiaoComFoco(janela)).toBe('arvore');
  } finally {
    await aberta.limpar();
  }
});

test('"Atualizar" no menu de um item relê as pastas abertas', async () => {
  const aberta = await abrirPequena({ env: { MIMIC_TESTE_OBSERVADOR: 'mudo' } });
  const { janela } = aberta;
  try {
    const docs = linhaDoNome(janela, 'docs');
    await docs.click();
    await expect(docs).toHaveAttribute('aria-expanded', 'true');
    writeFileSync(join(aberta.pasta, 'docs', 'dentro.md'), '');
    await linhaDoNome(janela, 'a.txt').click({ button: 'right' });
    await janela.getByRole('menu', { name: MENU_DO_ITEM }).getByRole('menuitem', { name: ATUALIZAR }).click();
    await expect(linhaDoRelativo(janela, 'docs\\dentro.md')).toBeVisible();
    await expect(linhaDoNome(janela, 'a.txt')).toBeFocused();
  } finally {
    await aberta.limpar();
  }
});

test('o menu aberto sobre um item que o disco remove fecha com Esc e o foco fica na árvore, nunca no corpo da página', async () => {
  const aberta = await abrirPequena();
  const { janela } = aberta;
  try {
    await esperarObservacao(janela, 'ativa');
    const b = linhaDoNome(janela, 'b.txt');
    await b.click({ button: 'right' });
    await expect(janela.getByRole('menu', { name: MENU_DO_ITEM })).toBeVisible();
    rmSync(join(aberta.pasta, 'b.txt'));
    await expect(b).toHaveCount(0);
    await janela.keyboard.press('Escape');
    await expect(menu(janela)).toHaveCount(0);
    await doisQuadros(janela);
    expect(await regiaoComFoco(janela)).toBe('arvore');
    // O foco móvel foi para a linha que ficou no lugar (a anterior, `a.txt`).
    await expect(linhaDoNome(janela, 'a.txt')).toBeFocused();
  } finally {
    await aberta.limpar();
  }
});
