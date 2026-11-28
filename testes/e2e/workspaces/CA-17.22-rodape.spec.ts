import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirDoPe } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirPastaNoDialogo, dialogoNovoWorkspace, repositorioDaProcura, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, correção da tarefa 13 (F-17, R-17.9, CA-17.22): o rodapé do diálogo "Novo workspace" tem "Cancelar" ao lado de
// "Criar", que faz o mesmo que Esc (sem alteração fecha; com alteração pergunta "Descartar o novo workspace?"); o "Cancelar" da
// procura se chama "Cancelar a procura" para leitor de tela. "Criar" que o principal recusa mostra o erro no diálogo (alert).

test('CA-17.22: Cancelar do rodapé fecha ou pergunta como Esc; Criar recusado mostra o erro no diálogo', async () => {
  const raiz = pastaTemporaria('mimic-novo-workspace-rodape-');
  await repositorioDaProcura(join(raiz, 'r1'), 'https://github.com/acme/r1.git');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    // Sem alteração, "Cancelar" fecha sem perguntar.
    await abrirDoPe(janela).click();
    await janela.getByRole('menuitem', { name: 'Novo workspace…' }).click();
    const dialogo = dialogoNovoWorkspace(janela);
    await dialogo.waitFor();
    await dialogo.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(dialogo).toHaveCount(0);

    // Com alteração, pergunta; "Descartar" fecha sem criar.
    await abrirDoPe(janela).click();
    await janela.getByRole('menuitem', { name: 'Novo workspace…' }).click();
    await dialogo.waitFor();
    await dialogo.getByRole('textbox', { name: /^Nome/ }).fill('Labs');
    await dialogo.getByRole('button', { name: 'Cancelar', exact: true }).click();
    const pergunta = janela.getByRole('dialog', { name: 'Descartar o novo workspace?' });
    await pergunta.getByRole('button', { name: 'Descartar' }).click();
    await expect(dialogo).toHaveCount(0);
    expect((await visaoNoPrincipal(janela)).workspaces).toEqual([]);

    // O resultado da procura do diálogo é empurrado para fora (o principal guarda 8): "Criar" recebe NAO_ENCONTRADO e o diálogo
    // mostra o erro, sem fechar e sem criar.
    const comPasta = await abrirPastaNoDialogo(janela, raiz);
    await expect(comPasta.getByRole('checkbox')).toHaveCount(1);
    const empurrou = await janela.evaluate(async (pasta) => {
      await window.mimicTeste!.sistema.proximaPasta(pasta);
      const aberta = await window.mimic.pastas.abrir({});
      if (!aberta.ok || aberta.valor === null || aberta.valor.tipo === 'recusa') return false;
      for (let i = 0; i < 9; i++) if (!(await window.mimic.pastas.procurar({ escolhaId: aberta.valor.escolhaId })).ok) return false;
      return true;
    }, raiz);
    expect(empurrou).toBe(true);
    await comPasta.getByRole('button', { name: 'Criar' }).click();
    await expect(comPasta.getByRole('alert')).toContainText('Não foi possível criar o workspace');
    await expect(comPasta).toBeVisible();
    expect((await visaoNoPrincipal(janela)).workspaces).toEqual([]);
  } finally {
    await mimic.fechar();
    await rm(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
