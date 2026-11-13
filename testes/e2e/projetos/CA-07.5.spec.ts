import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { barraDeProjetos, iconesDaBarra } from '../../apoio/configuracoes-do-projeto';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 13 (F-07, R-01.5): as iniciais na barra para os nomes do CA-07.5. O nome de exibição vem do nome da pasta
// ao abrir (D-109), então os projetos entram por "Abrir projeto" com o seletor de teste. A regra pura está em
// src/compartilhado/projetos/CA-07.5.test.ts.

test('CA-07.5: projetos das pastas .github, _old, x e my app mostram GI, OL, X e MY na barra', async () => {
  const base = pastaTemporaria('mimic-iniciais-');
  const nomes = ['.github', '_old', 'x', 'my app'];
  const mimic = await abrirMimic();
  try {
    const { janela } = mimic;
    for (const [i, nome] of nomes.entries()) {
      const pasta = join(base, nome);
      mkdirSync(pasta);
      await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
      await barraDeProjetos(janela).getByRole('button', { name: 'Abrir projeto' }).click();
      await expect(iconesDaBarra(janela)).toHaveCount(i + 1);
      await expect(iconesDaBarra(janela).nth(i)).toHaveAccessibleName(`${nome} (${pasta})`);
    }
    await expect(iconesDaBarra(janela)).toHaveText(['GI', 'OL', 'X', 'MY']);
  } finally {
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
