import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { montarProjetosJson } from '../../apoio/dados-do-mimic';
import { pastaTemporaria } from '../../apoio/temporaria';
import { regiaoComFoco } from '../../apoio/visoes';
import { menuDoProjeto } from '../../apoio/projetos-na-interface';
import { abrirComWorkspaces, ativosNoPrincipal, dialogoAdicionarA, escolherSemConfirmar } from '../../apoio/workspaces-na-interface';
import { criarProjeto } from '../../apoio/projeto-de-teste';

// Plano 18a, tarefa 14 (F-17, R-17.5, R-17.6, CA-17.18): fechar o último projeto de um workspace o deixa vazio e ativo: a área
// principal mostra "<nome> sem projetos" com "Abrir pasta…" (com o foco), sem barra de status; "Abrir pasta…" pergunta "Adicionar
// a" com ele pré-selecionado.

test('CA-17.18: último projeto fechado → vazio', async () => {
  const outra = await criarProjeto('basico');
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Casa', projetos: 1, nomes: ['api'] },
      { id: 'w2', nome: 'Trabalho', projetos: 1 },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    const menu = await menuDoProjeto(janela, 'api');
    await menu.getByRole('menuitem', { name: 'Fechar projeto' }).click();

    const vazio = janela.getByRole('main', { name: 'Casa sem projetos' });
    await expect(vazio).toBeVisible();
    await expect(vazio.getByRole('heading', { name: 'Casa sem projetos' })).toBeVisible();
    await expect(vazio.getByRole('button', { name: 'Abrir pasta…' })).toBeFocused();
    await expect(janela.getByRole('contentinfo', { name: 'Barra de status' })).toHaveCount(0);
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: null });
    await expect(janela.getByRole('main', { name: 'Tela inicial' })).toHaveCount(0);

    // "Abrir pasta…" do workspace vazio: "Adicionar a" com ele marcado.
    await escolherSemConfirmar(janela, outra.pasta);
    const dialogo = dialogoAdicionarA(janela);
    await dialogo.waitFor();
    await expect(dialogo.getByRole('radio', { name: 'Casa' })).toBeChecked();
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialogo).toHaveCount(0);
    await expect(vazio).toBeVisible();
  } finally {
    await aberto.limpar();
    await outra.limpar();
  }
});

test('CA-17.18: reabrir com o workspace vazio ativo volta a ele, mesmo com projetos em outro workspace', async () => {
  const projeto = await criarProjeto('basico');
  const pastaDados = pastaTemporaria('mimic-vazio-reabrir-');
  const workspaces = [
    { id: 'w1', nome: 'Casa', icone: 'pasta', cor: 'c1', tema: 'padrao' },
    { id: 'w2', nome: 'Trabalho', icone: 'pasta', cor: 'c2', tema: 'padrao' },
  ] as const;
  const json = montarProjetosJson([{ id: 'p1', nomeExibicao: 'api', cor: 'c1', pasta: projeto.pasta, workspaceId: 'w1' }], null, [...workspaces]) as Record<string, unknown>;
  await mkdir(join(pastaDados, 'dados'), { recursive: true });
  await writeFile(join(pastaDados, 'dados', 'projetos.json'), JSON.stringify({ ...json, workspaceAtivoId: 'w2' }));
  const mimic = await abrirMimic({ pastaDados });
  try {
    await expect(mimic.janela.getByRole('main', { name: 'Trabalho sem projetos' })).toBeVisible();
    await expect.poll(() => ativosNoPrincipal(mimic.janela)).toEqual({ workspace: 'w2', projeto: null });
    const gravado = JSON.parse(await readFile(join(pastaDados, 'dados', 'projetos.json'), 'utf8')) as { projetoAtivoId: string | null; workspaceAtivoId: string };
    expect(gravado).toMatchObject({ projetoAtivoId: null, workspaceAtivoId: 'w2' });
  } finally {
    await mimic.fechar();
    await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await projeto.limpar();
  }
});

test('R-06.9: Ctrl+N saindo do workspace vazio leva o foco à área do projeto, nunca ao corpo', async () => {
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Casa', projetos: 0 },
      { id: 'w2', nome: 'Trabalho', projetos: 1, nomes: ['api'] },
    ],
    null,
  );
  const { janela } = aberto;
  try {
    const vazio = janela.getByRole('main', { name: 'Casa sem projetos' });
    await expect(vazio).toBeVisible();
    await vazio.getByRole('button', { name: 'Abrir pasta…' }).focus();
    await janela.keyboard.press('Control+2');
    await expect(vazio).toHaveCount(0);
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: 'w2-p1' });
    await expect.poll(() => regiaoComFoco(janela)).toBe('arvore');
  } finally {
    await aberto.limpar();
  }
});
