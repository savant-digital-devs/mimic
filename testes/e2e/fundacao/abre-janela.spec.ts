import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';

test('abre a janela com título Mimic, idioma pt-BR e nenhuma requisição barrada', async () => {
  const mimic = await abrirMimic();
  try {
    await expect(mimic.janela).toHaveTitle('Mimic Labs');
    expect(await mimic.janela.evaluate(() => document.documentElement.lang)).toBe('pt-BR');
    expect(mimic.requisicoesBarradas()).toEqual([]);
  } finally {
    await mimic.fechar();
  }
});
