import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { servidorContador } from '../../apoio/servidor-contador';

test('o filtro cancela e registra requisição externa sem que ela chegue ao destino', async () => {
  const destino = await servidorContador();
  const mimic = await abrirMimic({ barradasEsperadas: [destino.url] });
  try {
    // A página não alcança a rede (a política de conteúdo tem connect-src 'none'); o pedido sai do processo
    // principal, que é onde o filtro da sessão precisa valer.
    const resultado = await mimic.app.evaluate(
      ({ net }, url) => net.fetch(url).then(() => 'chegou', () => 'cancelada'),
      destino.url,
    );
    await expect.poll(() => mimic.requisicoesBarradas()).toEqual([destino.url]);
    expect(resultado).toBe('cancelada');
    expect(destino.pedidos()).toBe(0);
  } finally {
    await mimic.fechar();
    await destino.fechar();
  }
});
