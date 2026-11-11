import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';

test('o filtro cancela e registra requisição externa sem que ela chegue ao destino', async () => {
  let pedidos = 0;
  const servidor = createServer((_requisicao, resposta) => {
    pedidos += 1;
    resposta.end('ok');
  });
  await new Promise<void>((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  const alvo = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/externo`;

  const mimic = await abrirMimic({ barradasEsperadas: [alvo] });
  try {
    const resultado = await mimic.janela.evaluate(
      (url) => fetch(url).then(() => 'chegou', () => 'cancelada'),
      alvo,
    );
    await expect.poll(() => mimic.requisicoesBarradas()).toEqual([alvo]);
    expect(resultado).toBe('cancelada');
    expect(pedidos).toBe(0);
  } finally {
    await mimic.fechar();
    await new Promise((pronto) => servidor.close(pronto));
  }
});
