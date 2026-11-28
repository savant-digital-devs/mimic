import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirComWorkspaces, ativosNoPrincipal, dialogoAdicionarA, escolherSemConfirmar, repositorioDaProcura, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 14 (F-17, R-17.7, CA-17.25): "Abrir pasta…" numa pasta que é um repositório sem outros dentro pergunta
// "Adicionar a", com o workspace ativo pré-selecionado, os outros e "Novo workspace…"; "Adicionar" põe o projeto nele e o ativa.
// Um repositório que contém um projeto aberto abaixo dele é recusado com "contém o projeto X". A raiz de um workspace aberto
// (pasta-raiz gravada) ativa esse workspace: "Adicionar a <workspace>" com só os novos depende de o principal acrescentar o
// resultado de uma procura a um workspace existente, que não está nesta parte (relatório da tarefa 14).

test('CA-17.25: pasta com um repositório → Adicionar a com o ativo; repositório que contém projeto aberto é recusado; raiz de workspace aberto ativa o workspace', async () => {
  const repositorio = await criarProjeto('basico');
  const comProjeto = pastaTemporaria('mimic-repo-com-projeto-');
  await repositorioDaProcura(comProjeto);
  const dentro = join(comProjeto, 'sub');
  await mkdir(dentro, { recursive: true });
  await writeFile(join(dentro, 'leia.txt'), 'projeto aberto dentro do repositório\n');
  const raiz = pastaTemporaria('mimic-raiz-casa-');
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Casa', projetos: 1, pastas: [dentro], nomes: ['sub-projeto'], pastaRaiz: raiz },
      { id: 'w2', nome: 'Trabalho', projetos: 1 },
    ],
    'w2-p1',
  );
  const { janela } = aberto;
  try {
    // Repositório sem outros dentro: "Adicionar a", com o ativo (Trabalho) marcado e os outros, mais "Novo workspace…".
    await escolherSemConfirmar(janela, repositorio.pasta);
    const dialogo = dialogoAdicionarA(janela);
    await dialogo.waitFor();
    await expect(dialogo.getByRole('radio')).toHaveCount(3);
    await expect(dialogo.getByRole('radio', { name: 'Trabalho' })).toBeChecked();
    await expect(dialogo.getByRole('radio', { name: 'Trabalho' })).toBeFocused();
    await expect(dialogo.getByRole('radio', { name: 'Casa' })).not.toBeChecked();
    await expect(dialogo.getByRole('radio', { name: 'Novo workspace…' })).not.toBeChecked();
    await dialogo.getByRole('button', { name: 'Adicionar', exact: true }).click();
    await expect(dialogo).toHaveCount(0);
    const visao = await visaoNoPrincipal(janela);
    const novo = visao.projetos.find((p) => p.caminho.toLowerCase() === repositorio.pasta.toLowerCase());
    expect(novo?.workspaceId).toBe('w2');
    expect(visao.workspaces.find((w) => w.id === 'w2')?.projetoIds).toEqual(['w2-p1', novo!.id]);
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w2', projeto: novo!.id });

    // Repositório que contém um projeto aberto abaixo dele: recusado com o motivo, sem diálogo e sem projeto novo.
    await escolherSemConfirmar(janela, comProjeto);
    await expect(janela.getByRole('alert').filter({ hasText: 'contém o projeto sub-projeto' })).toBeVisible();
    await expect(dialogoAdicionarA(janela)).toHaveCount(0);
    expect((await visaoNoPrincipal(janela)).projetos).toHaveLength(3);

    // A raiz de um workspace aberto: ele vira o ativo, sem diálogo e sem projeto novo.
    await escolherSemConfirmar(janela, raiz);
    await expect.poll(() => ativosNoPrincipal(janela)).toEqual({ workspace: 'w1', projeto: 'w1-p1' });
    await expect(janela.getByRole('dialog')).toHaveCount(0);
    expect((await visaoNoPrincipal(janela)).projetos).toHaveLength(3);
  } finally {
    await aberto.limpar();
    await repositorio.limpar();
    await rm(comProjeto, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
