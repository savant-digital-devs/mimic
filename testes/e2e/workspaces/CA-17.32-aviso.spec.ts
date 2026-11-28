import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { pastaTemporaria } from '../../apoio/temporaria';
import { AVISO_DO_MANIFESTO_INVALIDO } from '../../../src/compartilhado/textos';
import { abrirPastaNoDialogo, linhasDaProcura, repositorioDaProcura } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 13 (F-17, R-17.8, CA-17.32 na interface): o manifesto do Kaiser acima de 256 KiB é ignorado com o aviso, e
// o diálogo mostra o que a procura achou.

test('CA-17.32: aviso do manifesto ignorado', async () => {
  const raiz = pastaTemporaria('mimic-manifesto-grande-');
  await repositorioDaProcura(join(raiz, 'um'));
  await repositorioDaProcura(join(raiz, 'dois'));
  // 300 KiB: JSON válido, só grande demais; a entrada aponta para um só repositório, que a procura não deixaria sozinho.
  await writeFile(join(raiz, 'projetos.json'), JSON.stringify({ projetos: [{ dev: 'um' }], enchimento: 'x'.repeat(300 * 1024) }));
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    const dialogo = await abrirPastaNoDialogo(janela, raiz);
    await expect(janela.getByText(AVISO_DO_MANIFESTO_INVALIDO)).toBeVisible();
    await expect(linhasDaProcura(dialogo)).toHaveCount(2);
    await expect(dialogo.getByRole('checkbox', { name: 'um', exact: true })).toBeVisible();
    await expect(dialogo.getByRole('checkbox', { name: 'dois', exact: true })).toBeVisible();
  } finally {
    await mimic.fechar();
    await rm(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
