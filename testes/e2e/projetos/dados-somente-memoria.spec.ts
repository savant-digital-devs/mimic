import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DADOS_VERSAO_MAIS_NOVA } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { estadosDaFatia } from '../../apoio/montador';
import '../../apoio/montagens/dados';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { escolherPasta, opcoesDoSeletor, quantosProjetosAbertos, seletorDeProjetos } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 15 (foco de revisão 5; CA-G.9, D-104, D-126 item 4): com `projetos.json` de uma versão mais nova, o
// serviço de projetos trabalha só em memória. Tudo funciona na tela, nada é gravado por cima e o aviso aparece uma vez.

// Plano 18a, tarefa 17: os projetos entram por "Abrir pasta…" (o primeiro cria o workspace, o segundo entra nele por
// "Adicionar a", R-17.7) e são lidos nas opções do seletor de projetos (R-17.4), não mais em ícones na coluna.
const opcao = (janela: Page, id: string) => janela.locator(`[role="option"][data-projeto-id="${id}"]`);
const avisosDeVersao = (janela: Page) => janela.getByRole('region', { name: 'Avisos' }).getByRole('alert').filter({ hasText: DADOS_VERSAO_MAIS_NOVA });
const hash = (arquivo: string) => createHash('sha256').update(readFileSync(arquivo)).digest('hex');

async function abrirPelaBarra(janela: Page, pasta: string): Promise<void> {
  const antes = await quantosProjetosAbertos(janela);
  await escolherPasta(janela, pasta);
  await expect.poll(() => quantosProjetosAbertos(janela)).toBe(antes + 1);
}

/** Abre a lista do seletor (se fechada) para as opções existirem. */
async function abrirLista(janela: Page): Promise<void> {
  if ((await opcoesDoSeletor(janela).count()) === 0) await seletorDeProjetos(janela).click();
}

async function idDe(janela: Page, pasta: string): Promise<string> {
  return janela.evaluate(async (p) => {
    const visao = await window.mimic.projetos.listar({});
    if (!visao.ok) throw new Error('projetos.listar falhou');
    const projeto = visao.valor.projetos.find((x) => x.caminho === p);
    if (!projeto) throw new Error('projeto não encontrado');
    return projeto.id;
  }, pasta);
}

test('projetos.json de versão mais nova: abrir, renomear, mudar a cor e ativar outro funcionam na tela, o arquivo fica com o mesmo hash e o aviso aparece uma vez', async () => {
  const pastaDados = pastaTemporaria('mimic-teste-somente-memoria-');
  const dados = join(pastaDados, 'dados');
  mkdirSync(dados, { recursive: true });
  const arquivo = join(dados, 'projetos.json');
  writeFileSync(arquivo, '{"versaoEsquema":99,"projetoAtivoId":null,"projetos":[],"doFuturo":true}\n');
  const antes = hash(arquivo);
  const [a, b] = [await criarProjeto('basico'), await criarProjeto('basico')];
  const mimic = await abrirMimic({ pastaDados });
  const { janela } = mimic;
  try {
    await expect(avisosDeVersao(janela)).toHaveCount(1);

    await abrirPelaBarra(janela, a.pasta);
    await abrirPelaBarra(janela, b.pasta);
    const [idA, idB] = [await idDe(janela, a.pasta), await idDe(janela, b.pasta)];
    const iconeA = opcao(janela, idA);
    const iconeB = opcao(janela, idB);
    // O último aberto é o ativo.
    await abrirLista(janela);
    await expect(iconeB).toHaveAttribute('aria-selected', 'true');
    await janela.keyboard.press('Escape');

    const respostas = await janela.evaluate(
      async ({ idA }) => [await window.mimic.projetos.renomear({ projetoId: idA, nome: 'Só na memória' }), await window.mimic.projetos.mudarCor({ projetoId: idA, cor: 'c6' }), await window.mimic.projetos.ativar({ projetoId: idA })],
      { idA },
    );
    expect(respostas.map((r) => r.ok)).toEqual([true, true, true]);
    await expect(seletorDeProjetos(janela)).toContainText('Só na memória');
    await abrirLista(janela);
    await expect(iconeA).toHaveAccessibleName('Só na memória');
    await expect(iconeA).toHaveAttribute('data-cor', 'c6');
    await expect(iconeA).toHaveAttribute('aria-selected', 'true');
    await expect(iconeB).toHaveAttribute('aria-selected', 'false');
    await janela.keyboard.press('Escape');

    // Nenhuma das ações gravou nem deu outro aviso de dados.
    expect(hash(arquivo)).toBe(antes);
    await expect(avisosDeVersao(janela)).toHaveCount(1);
  } finally {
    await mimic.fechar();
  }
  try {
    expect(hash(arquivo)).toBe(antes);
    expect(readdirSync(dados).filter((n) => n.startsWith('projetos'))).toEqual(['projetos.json']);
  } finally {
    await a.limpar();
    await b.limpar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('montagem aviso-dados: o aviso de dados aparece como erro na pilha de avisos e fica até "Fechar"', async () => {
  const [estado] = estadosDaFatia(2).filter((e) => e.nome === 'aviso-dados');
  expect(estado).toBeDefined();
  const mimic = await abrirMimic();
  try {
    await estado!.preparar(mimic.janela);
    const aviso = avisosDeVersao(mimic.janela);
    await expect(aviso).toHaveCount(1);
    await aviso.getByRole('button', { name: 'Fechar' }).click();
    await expect(aviso).toHaveCount(0);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
  }
});
