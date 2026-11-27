import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { montarProjetosJson } from '../../apoio/dados-do-mimic';
import { pastaTemporaria } from '../../apoio/temporaria';

// D-291: a dica do seletor de visão, no pé da janela, abre para cima e não cria barra de rolagem na janela.

let mimic: MimicAberto;
let base: string;

test.beforeAll(async () => {
  base = pastaTemporaria('mimic-seletor-');
  const pasta = join(base, 'loja');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(join(pasta, 'leia.md'), '# Loja\n');
  const pastaDados = join(base, 'dados');
  mkdirSync(join(pastaDados, 'dados'), { recursive: true });
  writeFileSync(join(pastaDados, 'dados', 'projetos.json'), JSON.stringify(montarProjetosJson([{ id: 'p-loja', nomeExibicao: 'Loja', cor: 'c1', pasta }], 'p-loja'), null, 2));
  mimic = await abrirMimic({ pastaDados });
});

test.afterAll(async () => {
  await mimic?.fechar();
  rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test('a dica de Terminal e de Dividir abre acima da barra de status, sem rolagem na janela (D-291)', async () => {
  const janela = mimic.janela;
  for (const nome of ['Terminal', 'Dividir']) {
    const opcao = janela.getByRole('radio', { name: nome });
    await opcao.hover();
    const dica = janela.getByRole('tooltip').filter({ hasText: nome }).first();
    await expect(dica).toBeVisible();
    const caixaDaDica = await dica.boundingBox();
    const caixaDaOpcao = await opcao.boundingBox();
    expect(caixaDaDica!.y + caixaDaDica!.height).toBeLessThanOrEqual(caixaDaOpcao!.y);
    const rola = await janela.evaluate(() => ({ x: document.documentElement.scrollWidth > window.innerWidth, y: document.documentElement.scrollHeight > window.innerHeight, scrollY: window.scrollY, scrollX: window.scrollX }));
    expect(rola.scrollX).toBe(0);
    expect(rola.scrollY).toBe(0);
  }
});
