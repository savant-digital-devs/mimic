import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirComWorkspaces, abrirPastaNoDialogo, linhasDaProcura, repositorioDaProcura, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 13 (F-17, R-17.9, CA-17.19 no diálogo; Review Focus): o repositório já aberto em outro workspace (que não
// "Geral") aparece bloqueado com "Já está no workspace <nome>"; com dois workspaces de mesmo nome, a pasta-raiz entra no texto.
// "Marcar todos" não o marca, e "Criar" não o abre de novo (R-01.3).

test('CA-17.19: repositório em outro workspace bloqueado com "Já está no workspace <nome>" e a pasta-raiz quando o nome repete', async () => {
  const raiz = pastaTemporaria('mimic-ja-esta-');
  const [casa, livre] = [join(raiz, 'casa'), join(raiz, 'livre')];
  await repositorioDaProcura(casa);
  await repositorioDaProcura(livre);
  const raizDaCasa = 'C:\\raiz-da-casa';
  const aberto = await abrirComWorkspaces(
    [
      { id: 'w1', nome: 'Casa', projetos: 1, pastas: [casa], nomes: ['casa'], pastaRaiz: raizDaCasa },
      { id: 'w2', nome: 'Casa', projetos: 1, pastaRaiz: 'D:\\outra-casa' },
    ],
    'w1-p1',
  );
  const { janela } = aberto;
  try {
    const dialogo = await abrirPastaNoDialogo(janela, raiz);
    const linhas = linhasDaProcura(dialogo);
    await expect(linhas).toHaveCount(2);
    await expect(linhas.nth(0)).toContainText(`Já está no workspace Casa · ${raizDaCasa}`);
    const bloqueada = dialogo.getByRole('checkbox', { name: 'casa', exact: true });
    await expect(bloqueada).toBeDisabled();
    await expect(bloqueada).not.toBeChecked();
    await expect(dialogo.getByRole('checkbox', { name: 'livre', exact: true })).toBeChecked();

    await dialogo.getByRole('button', { name: 'Desmarcar todos' }).click();
    await dialogo.getByRole('button', { name: 'Marcar todos', exact: true }).click();
    await expect(bloqueada).not.toBeChecked();

    await dialogo.getByRole('button', { name: 'Criar' }).click();
    await expect(dialogo).toHaveCount(0);
    const visao = await visaoNoPrincipal(janela);
    // A pasta casa continua aberta uma vez só, no workspace de antes; o novo só leva a livre.
    const daCasa = visao.projetos.filter((p) => p.caminho.toLowerCase() === casa.toLowerCase());
    expect(daCasa.map((p) => [p.id, p.workspaceId])).toEqual([['w1-p1', 'w1']]);
    const novo = visao.workspaces.find((w) => w.id === visao.workspaceAtivoId)!;
    expect(novo.id).not.toBe('w1');
    expect(novo.projetoIds).toHaveLength(1);
    expect(visao.projetos.find((p) => p.id === novo.projetoIds[0])?.nome).toBe('livre');
  } finally {
    await aberto.limpar();
    await rm(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
