import { basename } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirDaTelaInicial, telaInicial } from '../../apoio/projetos-na-interface';
import { regiaoComFoco } from '../../apoio/visoes';
import { ativosNoPrincipal, dialogoNovoWorkspace, escolherSemConfirmar, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 14 (F-17, R-17.7, CA-17.25): sem workspace nenhum, a pasta que vira projeto vai direto ao diálogo "Novo
// workspace" com ela (o nome da pasta como padrão, sem a lista da procura); "Criar" cria o workspace com a pasta como o primeiro
// projeto dele, e os dois viram os ativos.

test('CA-17.25: sem workspace nenhum vai ao Novo workspace', async () => {
  const repositorio = await criarProjeto('basico');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await expect(abrirDaTelaInicial(janela)).toBeFocused();
    await expect(telaInicial(janela).getByRole('heading', { name: 'Abra uma pasta para começar' })).toBeVisible();
    await escolherSemConfirmar(janela, repositorio.pasta);
    const dialogo = dialogoNovoWorkspace(janela);
    await dialogo.waitFor();
    await expect(janela.getByRole('dialog', { name: 'Adicionar a' })).toHaveCount(0);
    await expect(dialogo.getByRole('textbox', { name: /^Nome/ })).toHaveValue(basename(repositorio.pasta));
    await expect(dialogo.getByRole('list', { name: 'Repositórios' })).toHaveCount(0);
    await dialogo.getByRole('textbox', { name: /^Nome/ }).fill('Loja');
    await dialogo.getByRole('button', { name: 'Criar' }).click();
    await expect(dialogo).toHaveCount(0);

    await expect.poll(async () => (await visaoNoPrincipal(janela)).projetos.length).toBe(1);
    const visao = await visaoNoPrincipal(janela);
    expect(visao.workspaces.map((w) => w.nome)).toEqual(['Loja']);
    const [projeto] = visao.projetos;
    expect(projeto!.caminho.toLowerCase()).toBe(repositorio.pasta.toLowerCase());
    expect(projeto!.workspaceId).toBe(visao.workspaces[0]!.id);
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: visao.workspaces[0]!.id, projeto: projeto!.id });
    await expect(telaInicial(janela)).toHaveCount(0);
    // R-06.9 (D-135, item 3): o "Abrir pasta…" da tela inicial saiu da tela; o foco vai à árvore do projeto novo, nunca ao corpo.
    await expect.poll(() => regiaoComFoco(janela)).toBe('arvore');
    // R-17.20: uma gravação só, com a pasta escolhida como raiz do workspace.
    expect(visao.workspaces[0]!.pastaRaiz?.toLowerCase()).toBe(repositorio.pasta.toLowerCase());
  } finally {
    await mimic.fechar();
    await repositorio.limpar();
  }
});
