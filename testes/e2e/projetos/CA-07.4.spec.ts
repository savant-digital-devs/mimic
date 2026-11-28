import { existsSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { motivoDe } from '../../../src/compartilhado/erros';
import { MOSTRAR_NO_EXPLORER, pastaIndisponivel } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirComProjetos, abrirMenu } from '../../apoio/configuracoes-do-projeto';
import { estadosDaFatia } from '../../apoio/montador';
import '../../apoio/montagens/barra-de-projetos';
import { DEMORA_DA_PASTA_LENTA_MS, pastaLenta } from '../../apoio/pasta-lenta';
import { projetosDaBarra, seletorDeProjetos } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 13 (F-07, R-07.4; auditoria I13): "Mostrar no Explorer" pelo menu do projeto. O Explorer do artefato de
// teste é o substituto do Sistema (anota a abertura em `chamadas()` em vez de abrir), mas a conferência de pasta local e a
// barra final são as do Sistema de verdade; `explorer-cmd.test.ts` (tarefa 1) prova o `shell.openPath` real. Plano 18a,
// tarefa 17: o menu do projeto abre pela opção do seletor de projetos (R-17.4), não mais por um ícone na coluna.

const chamadas = (janela: Page) => janela.evaluate(() => window.mimicTeste!.sistema.chamadas());
const aberturas = async (janela: Page) => (await chamadas(janela)).filter((c) => c.acao === 'mostrarNoExplorer');

async function mostrarNoExplorer(janela: Page, indice: number): Promise<void> {
  const menu = await abrirMenu(janela, indice);
  await menu.getByRole('menuitem', { name: MOSTRAR_NO_EXPLORER }).click();
  await expect(menu).toBeHidden();
}

test('CA-07.4: "Mostrar no Explorer" pede a abertura da pasta com a barra final, inclusive de "a, b & c"', async () => {
  const base = pastaTemporaria('mimic-explorer-');
  const comum = join(base, 'loja');
  const estranha = join(base, 'a, b & c');
  mkdirSync(comum);
  mkdirSync(estranha);
  const aberto = await abrirComProjetos([
    { nome: 'Loja', cor: 'c1', pasta: comum },
    { nome: 'abc', cor: 'c2', pasta: estranha },
  ]);
  try {
    const { janela } = aberto;
    expect((await projetosDaBarra(janela)).map((p) => p.nome)).toEqual(['Loja', 'abc']);
    await mostrarNoExplorer(janela, 0);
    await expect.poll(() => aberturas(janela)).toEqual([{ acao: 'mostrarNoExplorer', valor: `${realpathSync.native(comum)}\\` }]);
    // O menu devolveu o foco à origem: o seletor de projetos (R-06.9).
    await expect(seletorDeProjetos(janela)).toBeFocused();

    await mostrarNoExplorer(janela, 1);
    await expect.poll(async () => (await aberturas(janela)).at(-1)).toEqual({ acao: 'mostrarNoExplorer', valor: `${realpathSync.native(estranha)}\\` });
    // Nenhum aviso: as duas pastas existem e são locais.
    await expect(janela.getByRole('alert')).toHaveCount(0);
  } finally {
    await aberto.limpar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

/**
 * A pasta do projeto é trocada, com o Mimic aberto, por um arquivo de script (`loja.cmd` ou `loja`, sem extensão) e o
 * "Mostrar no Explorer" é pedido. Devolve o que o teste confere; `limpar` fecha o Mimic e apaga tudo.
 */
async function trocarPorArquivoEMostrar(nomeDoArquivo: (pasta: string) => string) {
  const base = pastaTemporaria('mimic-explorer-cmd-');
  const pasta = join(base, 'loja');
  const marcador = join(base, 'marcador.txt');
  mkdirSync(pasta);
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1', pasta }]);
  const { janela } = aberto;
  await expect.poll(async () => (await projetosDaBarra(janela))[0]?.estado).toBe('disponivel');
  // O menu abre antes da troca (pela lista do seletor, R-17.4, que leva mais tempo que o ícone de antes): a pasta vira arquivo
  // com o menu na tela e "Mostrar no Explorer" é escolhido logo depois, antes de a observação notar a troca.
  const menu = await abrirMenu(janela, 0);
  rmSync(pasta, { recursive: true, force: true });
  writeFileSync(nomeDoArquivo(pasta), `@echo off\r\necho rodou> "${marcador}"\r\n`);
  await menu.getByRole('menuitem', { name: MOSTRAR_NO_EXPLORER }).click();
  await expect(menu).toBeHidden();
  return {
    janela,
    mensagem: pastaIndisponivel(pasta, motivoDe('NAO_ENCONTRADO')),
    marcador,
    async limpar() {
      await aberto.limpar();
      rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

test('CA-07.4: com a pasta trocada por um arquivo .cmd de mesmo nome, o projeto fica indisponível com a mensagem e nada é executado', async () => {
  const caso = await trocarPorArquivoEMostrar((pasta) => `${pasta}.cmd`);
  try {
    await expect.poll(async () => (await projetosDaBarra(caso.janela))[0]?.estado).toBe('indisponivel');
    await expect(caso.janela.getByRole('alert').filter({ hasText: caso.mensagem })).toBeVisible();
    expect(await aberturas(caso.janela)).toEqual([]);
    await caso.janela.waitForTimeout(2_000);
    expect(existsSync(caso.marcador)).toBe(false);
  } finally {
    await caso.limpar();
  }
});

// D-138 (4): com o projeto ainda verificando (a pasta lenta da D-128 segura a verificação por DEMORA_DA_PASTA_LENTA_MS), o
// pedido espera a verificação terminar e então abre a pasta, sem o aviso de "não está disponível" de antes.
test('"Mostrar no Explorer" num projeto ainda verificando espera a verificação e abre a pasta, sem aviso', async () => {
  test.setTimeout(DEMORA_DA_PASTA_LENTA_MS + 60_000);
  const [estado] = estadosDaFatia(2).filter((e) => e.nome === 'projeto-verificando');
  expect(estado?.nome).toBe('projeto-verificando');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await estado!.preparar(janela);
    const lenta = pastaLenta();
    const id = await janela.evaluate(async (p) => {
      const visao = await window.mimic.projetos.listar({});
      if (!visao.ok) throw new Error('projetos.listar falhou');
      return visao.valor.projetos.find((x) => x.caminho === p)?.id ?? null;
    }, lenta);
    expect(id).not.toBeNull();
    const pedido = janela.evaluate((projetoId) => window.mimic.projetos.mostrarNoExplorer({ projetoId }), id!);
    // Enquanto verifica: nem Explorer nem aviso.
    await janela.waitForTimeout(1_000);
    expect(await aberturas(janela)).toEqual([]);
    await expect(janela.getByRole('alert')).toHaveCount(0);
    expect(await pedido).toEqual({ ok: true, valor: null });
    expect(await aberturas(janela)).toEqual([{ acao: 'mostrarNoExplorer', valor: `${realpathSync.native(lenta)}\\` }]);
    await expect(janela.getByRole('alert')).toHaveCount(0);
  } finally {
    await mimic.fechar();
  }
});

test('CA-07.4: com a pasta trocada por um arquivo sem extensão de mesmo nome, o projeto fica indisponível com a mensagem e nada é executado', async () => {
  const caso = await trocarPorArquivoEMostrar((pasta) => pasta);
  try {
    await expect.poll(async () => (await projetosDaBarra(caso.janela))[0]?.estado).toBe('indisponivel');
    await expect(caso.janela.getByRole('alert').filter({ hasText: caso.mensagem })).toBeVisible();
    expect(await aberturas(caso.janela)).toEqual([]);
    await caso.janela.waitForTimeout(2_000);
    expect(existsSync(caso.marcador)).toBe(false);
  } finally {
    await caso.limpar();
  }
});
