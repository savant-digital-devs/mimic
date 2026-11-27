import { rmSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { pastaTemporaria } from '../../apoio/temporaria';

// D-289: ao voltar para a janela (Alt+Tab), o foco devolvido ao último botão não abre a dica dele; o foco pelo teclado abre.

let mimic: MimicAberto;
let base: string;

test.beforeAll(async () => {
  base = pastaTemporaria('mimic-dica-');
  mimic = await abrirMimic({ pastaDados: base });
});

test.afterAll(async () => {
  await mimic?.fechar();
  rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test('o foco devolvido ao voltar para a janela não abre a dica (D-289)', async () => {
  const janela = mimic.janela;
  const botao = janela.getByRole('button', { name: 'Configurações' });
  await expect(botao).toBeVisible();
  const dica = janela.locator(`#${await botao.getAttribute('aria-describedby')}`);

  // A janela perde o foco e volta: o navegador dispara blur e focus da janela e o focus do botão que estava focado.
  await botao.evaluate((elemento: HTMLElement) => {
    window.dispatchEvent(new FocusEvent('blur'));
    elemento.blur();
    window.dispatchEvent(new FocusEvent('focus'));
    elemento.focus();
  });
  await expect(dica).toBeHidden();

  // Depois disso, o foco pelo teclado continua abrindo a dica.
  await botao.evaluate((elemento: HTMLElement) => elemento.blur());
  await janela.waitForTimeout(50);
  await botao.focus();
  await expect(dica).toBeVisible();
});
