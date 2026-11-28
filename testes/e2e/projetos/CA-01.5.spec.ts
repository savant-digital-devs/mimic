import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { motivoDe } from '../../../src/compartilhado/erros';
import { LOCALIZAR_PASTA, pastaIndisponivel, REMOVER_DA_LISTA, TENTAR_DE_NOVO } from '../../../src/compartilhado/textos';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { estadosDaFatia } from '../../apoio/montador';
import '../../apoio/montagens/barra-de-projetos';
import { ambienteDaPastaLenta } from '../../apoio/pasta-lenta';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import {
  areaDoIndisponivel,
  arvore,
  gravarProjetos,
  icones,
  itensDaArvore,
  seletorDeProjetos,
  projetoNoPrincipal,
  projetosDaBarra,
  seletorDeVisao,
  textosDaArvoreInteira,
} from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 03, tarefa 14 (R-01.7, R-01.10, R-01.11, R-06.12; auditoria I2, I-7, M7). Dados com três projetos: o primeiro é o
// ativo gravado e teve a pasta apagada com o Mimic fechado; o segundo está disponível; o terceiro está numa pasta que não
// responde (`MIMIC_TESTE_PASTAS_MUDAS`: a sonda nunca responde por ela e o prazo estourado a deixa "tempo esgotado").

// Plano 18a, tarefa 17 (F-17, R-17.4): os projetos são as opções do seletor de projetos. Com o ativo indisponível a árvore (e o
// seletor do topo dela) sai da tela; o seletor abre então flutuando, por Ctrl+Shift+O.

/** Abre a lista do seletor: o do topo da árvore, ou o flutuante (Ctrl+Shift+O) quando a árvore não está na tela. */
async function abrirLista(janela: Page): Promise<void> {
  if ((await icones(janela).count()) > 0) return;
  if (await seletorDeProjetos(janela).isVisible()) await seletorDeProjetos(janela).click();
  else await janela.keyboard.press('Control+Shift+O');
  await expect(icones(janela).first()).toBeVisible();
}

/** Escolhe o projeto da posição `i` na lista do seletor. */
async function escolher(janela: Page, i: number): Promise<void> {
  await abrirLista(janela);
  await icones(janela).nth(i).click();
  await expect(icones(janela)).toHaveCount(0);
}

/** Fecha a lista do seletor, se aberta. */
async function fecharLista(janela: Page): Promise<void> {
  if ((await icones(janela).count()) > 0) await janela.keyboard.press('Escape');
  await expect(icones(janela)).toHaveCount(0);
}

/** Quanto a pasta muda fica verificando além dos 2 s normais (folga para a abertura e a recarga do Mimic de teste). */
const DEMORA_DA_MUDA_MS = 15_000;

interface Partida {
  mimic: MimicAberto;
  pastas: [string, string, string];
  limpar(): Promise<void>;
}

async function partirComTresProjetos(): Promise<Partida> {
  const pastaDados = pastaTemporaria('mimic-ca015-');
  const base = pastaTemporaria('mimic-ca015-pastas-');
  const apagada = join(base, 'apagada');
  mkdirSync(apagada);
  const segundo = await criarProjeto('basico');
  const muda = await criarProjeto('basico');
  await gravarProjetos(
    pastaDados,
    [
      { id: 'p1', nomeExibicao: 'Loja', cor: 'c1', pasta: apagada },
      { id: 'p2', nomeExibicao: 'Blog', cor: 'c2', pasta: segundo.pasta },
      { id: 'p3', nomeExibicao: 'Rede', cor: 'c3', pasta: muda.pasta },
    ],
    'p1',
  );
  // Apagada com o Mimic fechado: só a partida descobre.
  rmSync(apagada, { recursive: true, force: true });
  // A pasta muda também é "lenta" (D-128): o principal dá a ela o prazo de DEMORA_DA_MUDA_MS + 2 s, e ela fica verificando
  // tempo bastante para o teste ver a ordem sem corrida; sem resposta da sonda, termina em "tempo esgotado" do mesmo jeito.
  // A pasta lenta das montagens continua na lista.
  const lentas = { ...(JSON.parse(ambienteDaPastaLenta().MIMIC_TESTE_PASTAS_LENTAS!) as Record<string, number>), [muda.pasta]: DEMORA_DA_MUDA_MS };
  const mimic = await abrirMimic({ pastaDados, env: { MIMIC_TESTE_PASTAS_MUDAS: JSON.stringify([muda.pasta]), MIMIC_TESTE_PASTAS_LENTAS: JSON.stringify(lentas) } });
  return {
    mimic,
    pastas: [apagada, segundo.pasta, muda.pasta],
    async limpar() {
      await mimic.fechar();
      for (const pasta of [pastaDados, base]) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      await segundo.limpar();
      await muda.limpar();
    },
  };
}

test('CA-01.5: projeto com a pasta apagada aparece indisponível com a mensagem e as três ações, e o seguinte vira o ativo', async () => {
  const partida = await partirComTresProjetos();
  const { janela } = partida.mimic;
  const [apagada, segundo] = partida.pastas;
  try {
    // O ativo gravado está indisponível e ninguém trocou de projeto: o primeiro disponível vira o ativo (R-01.7, D-118).
    await abrirLista(janela);
    await expect(icones(janela).nth(0)).toHaveAttribute('data-estado', 'indisponivel');
    await expect(icones(janela).nth(0).locator('[data-marca="alerta"]')).toHaveText('!');
    await expect(icones(janela).nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(icones(janela).nth(1)).toHaveAttribute('data-estado', 'disponivel');
    await fecharLista(janela);
    // Nada foi removido sozinho (R-01.11).
    expect((await projetosDaBarra(janela)).map((p) => p.nome)).toEqual(['Loja', 'Blog', 'Rede']);
    // Os outros funcionam: a árvore do segundo mostra o conteúdo da pasta (menos `.git`, que a árvore não mostra, R-02.1). A
    // lista é virtualizada (D-146): a primeira linha aparece e a lista inteira é lida rolando.
    await expect(itensDaArvore(janela).first()).toBeVisible();
    const naArvore = await textosDaArvoreInteira(janela);
    expect(naArvore.toSorted()).toEqual(readdirSync(segundo).filter((nome) => nome.toLowerCase() !== '.git').toSorted());

    // Ativado à mão: a mensagem com "arquivo não encontrado", as três ações e nenhum seletor de visão (R-06.12).
    await escolher(janela, 0);
    await expect.poll(async () => (await ativosNoPrincipal(janela)).projeto).toBe('p1');
    const area = areaDoIndisponivel(janela);
    // Uma região (marco de navegação) com a mensagem como nome e título.
    await expect(janela.getByRole('region', { name: pastaIndisponivel(apagada, motivoDe('NAO_ENCONTRADO')) })).toBeVisible();
    await expect(area).toHaveAccessibleName(pastaIndisponivel(apagada, motivoDe('NAO_ENCONTRADO')));
    await expect(area.getByRole('heading', { level: 1 })).toHaveText(pastaIndisponivel(apagada, 'arquivo não encontrado'));
    await expect(area.getByRole('button')).toHaveText([TENTAR_DE_NOVO, LOCALIZAR_PASTA, REMOVER_DA_LISTA]);
    await expect(seletorDeVisao(janela)).toHaveCount(0);
    await expect(arvore(janela)).toHaveCount(0);
    // As visões continuam montadas, escondidas e fora do foco (R-06.13).
    await expect(janela.locator('main section[data-regiao="editor"][aria-label="Editor"]')).toBeHidden();
    await expect(janela.locator('main section[data-regiao="terminal"]')).toBeHidden();

    // De volta ao segundo (pelo seletor flutuante, já que a árvore saiu): árvore e seletor voltam.
    await escolher(janela, 1);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    await expect(seletorDeVisao(janela)).toBeVisible();
    await expect(areaDoIndisponivel(janela)).toHaveCount(0);
    expect(partida.mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await partida.limpar();
  }
});

test('CA-01.5: projeto em caminho que não responde fica verificando sem travar os outros e passa a indisponível com "tempo esgotado"', async () => {
  test.setTimeout(90_000);
  const partida = await partirComTresProjetos();
  const { janela } = partida.mimic;
  const [, , muda] = partida.pastas;
  try {
    // O terceiro fica "verificando" a janela inteira (prazo de DEMORA_DA_MUDA_MS + 2 s, sem resposta da sonda). Dentro
    // dela, sem corrida: o segundo é o ativo e a árvore dele já está desenhada, e só então o terceiro ainda verifica.
    await abrirLista(janela);
    await expect(icones(janela).nth(1)).toHaveAttribute('aria-selected', 'true');
    await fecharLista(janela);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    await abrirLista(janela);
    await expect(icones(janela).nth(2)).toHaveAttribute('data-estado', 'verificando');
    await fecharLista(janela);
    expect((await projetoNoPrincipal(janela, 'p3'))?.estado).toBe('verificando');
    // Os outros respondem enquanto isso: o primeiro mostra a área do indisponível e o segundo redesenha a árvore.
    await escolher(janela, 0);
    await expect(areaDoIndisponivel(janela)).toBeVisible();
    await escolher(janela, 1);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    await abrirLista(janela);
    await expect(icones(janela).nth(2)).toHaveAttribute('data-estado', 'verificando');

    // O prazo estoura: indisponível com "tempo esgotado", no seletor e na área quando ativado; nunca sai do seletor.
    await expect(icones(janela).nth(2)).toHaveAttribute('data-estado', 'indisponivel', { timeout: DEMORA_DA_MUDA_MS + 10_000 });
    expect((await projetoNoPrincipal(janela, 'p3'))?.motivo).toBe(motivoDe('TEMPO_ESGOTADO'));
    await icones(janela).nth(2).click();
    await expect(icones(janela)).toHaveCount(0);
    await expect(areaDoIndisponivel(janela).getByRole('heading', { level: 1 })).toHaveText(pastaIndisponivel(muda, motivoDe('TEMPO_ESGOTADO')));
    await expect(seletorDeVisao(janela)).toHaveCount(0);
    expect((await projetosDaBarra(janela)).map((p) => p.nome)).toEqual(['Loja', 'Blog', 'Rede']);
  } finally {
    await partida.limpar();
  }
});

test('as montagens projeto-indisponivel e projeto-verificando desenham a área do indisponível e o verificando', async () => {
  test.setTimeout(120_000);
  const estados = estadosDaFatia(2).filter((e) => e.nome === 'projeto-indisponivel' || e.nome === 'projeto-verificando');
  expect(estados.map((e) => e.nome)).toEqual(['projeto-indisponivel', 'projeto-verificando']);
  const mimic = await abrirMimic();
  try {
    await estados[0]!.preparar(mimic.janela);
    // A montagem do indisponível deixa o projeto ativo: a área mostra a mensagem e as três ações.
    await expect(areaDoIndisponivel(mimic.janela).getByRole('button')).toHaveText([TENTAR_DE_NOVO, LOCALIZAR_PASTA, REMOVER_DA_LISTA]);
    await estados[1]!.preparar(mimic.janela);
    await abrirLista(mimic.janela);
    await expect(icones(mimic.janela).last()).toHaveAttribute('data-estado', 'verificando');
    await fecharLista(mimic.janela);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
  }
});
