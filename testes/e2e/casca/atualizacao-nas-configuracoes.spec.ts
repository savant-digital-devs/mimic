import { rmSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { pastaTemporaria } from '../../apoio/temporaria';

// D-288: as Configurações mostram a versão instalada e a situação da atualização, com "Procurar atualização". O build de
// teste não se atualiza sozinho (D-278), então a seção diz isso e o botão fica desabilitado.

let mimic: MimicAberto;
let base: string;

test.beforeAll(async () => {
  base = pastaTemporaria('mimic-atualizacao-');
  mimic = await abrirMimic({ pastaDados: base });
});

test.afterAll(async () => {
  await mimic?.fechar();
  rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test('as Configurações mostram a versão instalada e a situação da atualização (D-288)', async () => {
  const janela = mimic.janela;
  await janela.getByRole('button', { name: 'Configurações' }).click();
  const secao = janela.locator('[data-parte="atualizacao"]');
  await expect(secao).toBeVisible();
  await expect(secao.locator('[data-parte="versao-instalada"]')).toContainText('build local');
  await expect(secao.locator('[data-parte="situacao-da-atualizacao"]')).toHaveText('Este build não se atualiza sozinho (desenvolvimento ou teste).');
  await expect(secao.getByRole('button', { name: 'Procurar atualização' })).toBeDisabled();
});
