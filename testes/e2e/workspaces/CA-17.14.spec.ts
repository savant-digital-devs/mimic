import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { linhaDoNome } from '../../apoio/arvore-na-interface';
import { ativarProjetoPeloSeletor } from '../../apoio/projetos-na-interface';
import { argumentosParaPrograma, criarTerminal, esperarPonte, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirComWorkspaces, abrirPastaNoDialogo, linhasDaProcura, repositorioDaProcura, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 13 (F-17, R-17.9, CA-17.14): depois da migração, "Abrir pasta…" na raiz que contém repositórios abertos em
// "Geral" os mostra como "Mover de Geral", desmarcados e marcáveis; criar o workspace com eles marcados os move com o mesmo id,
// e as abas e os terminais seguem intactos.

const abasDoEditor = (janela: Page) => janela.locator('[role="tablist"][aria-label="Abas do editor"] [role="tab"]');
const abasDeTerminal = (janela: Page) => janela.locator('[role="tablist"][aria-label="Terminais"] [role="tab"]');

async function terminaisDe(janela: Page, projetoId: string): Promise<string[]> {
  const resposta = await janela.evaluate((id) => window.mimic.terminais.listar({ projetoId: id }), projetoId);
  if (!resposta.ok) throw new Error('terminais.listar falhou');
  return resposta.valor.map((a) => a.id);
}

test('CA-17.14 @terminal: Mover de Geral marcável; criar move com abas e terminais intactos', async () => {
  const raiz = pastaTemporaria('mimic-mover-de-geral-');
  const [alfa, beta, gama] = ['alfa', 'beta', 'gama'].map((nome) => join(raiz, nome)) as [string, string, string];
  for (const pasta of [alfa, beta, gama]) await repositorioDaProcura(pasta, `https://github.com/acme/${pasta.slice(-4)}.git`);
  const aberto = await abrirComWorkspaces([{ id: 'geral', nome: 'Geral', projetos: 2, pastas: [alfa, beta], nomes: ['alfa', 'beta'] }], 'geral-p1');
  const { janela } = aberto;
  try {
    // No projeto alfa, em Geral: uma aba do editor e um terminal em execução.
    await linhaDoNome(janela, 'leia.txt').click();
    await expect(abasDoEditor(janela)).toHaveCount(1);
    await esperarPonte(janela);
    await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'dorme.mjs', 600_000));
    await expect(abasDeTerminal(janela)).toHaveCount(1);
    const terminaisAntes = await terminaisDe(janela, 'geral-p1');
    expect(terminaisAntes).toHaveLength(1);

    const dialogo = await abrirPastaNoDialogo(janela, raiz);
    const linhas = linhasDaProcura(dialogo);
    await expect(linhas).toHaveCount(3);
    await expect(linhas.nth(0)).toContainText('Mover de Geral');
    await expect(linhas.nth(1)).toContainText('Mover de Geral');
    await expect(linhas.nth(2)).not.toContainText('Mover de Geral');
    const [caixaAlfa, caixaBeta, caixaGama] = ['alfa', 'beta', 'gama'].map((nome) => dialogo.getByRole('checkbox', { name: nome, exact: true }));
    await expect(caixaAlfa!).not.toBeChecked();
    await expect(caixaAlfa!).toBeEnabled();
    await expect(caixaBeta!).not.toBeChecked();
    await expect(caixaGama!).toBeChecked();
    await caixaAlfa!.check();
    await caixaBeta!.check();
    await dialogo.getByRole('textbox', { name: /^Nome/ }).fill('Acme');
    await dialogo.getByRole('button', { name: 'Criar' }).click();
    await expect(dialogo).toHaveCount(0);

    // Movidos com o mesmo id para o workspace novo, que fica ativo; o terminal é o mesmo de antes.
    const visao = await visaoNoPrincipal(janela);
    const acme = visao.workspaces.find((w) => w.nome === 'Acme');
    expect(acme).toBeDefined();
    expect(visao.workspaceAtivoId).toBe(acme!.id);
    expect(acme!.projetoIds.slice(0, 2)).toEqual(['geral-p1', 'geral-p2']);
    expect(acme!.projetoIds).toHaveLength(3);
    expect(visao.projetos.filter((p) => p.workspaceId === 'geral')).toEqual([]);
    expect(await terminaisDe(janela, 'geral-p1')).toEqual(terminaisAntes);

    // No projeto alfa, agora em Acme: a aba e o terminal continuam lá.
    await ativarProjetoPeloSeletor(janela, 'alfa');
    await expect(abasDoEditor(janela)).toHaveCount(1);
    await expect(abasDeTerminal(janela)).toHaveCount(1);
  } finally {
    await aberto.limpar();
    await rm(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
