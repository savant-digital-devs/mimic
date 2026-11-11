import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { servidorContador, type ServidorContador } from '../../apoio/servidor-contador';

/** Soma das navegações e aberturas barradas, lida no processo principal. */
function barradasNoPrincipal(mimic: MimicAberto): Promise<number> {
  return mimic.app.evaluate(() => {
    const bloqueios = (globalThis as unknown as {
      __mimicBloqueios: { contagem(): { navegacoes: number; aberturas: number } };
    }).__mimicBloqueios;
    const { navegacoes, aberturas } = bloqueios.contagem();
    return navegacoes + aberturas;
  });
}

function quantasJanelas(mimic: MimicAberto): Promise<number> {
  return mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
}

test.describe('CA-G.7: navegação, novas janelas e permissões negadas', () => {
  let destino: ServidorContador;
  let mimic: MimicAberto;

  test.beforeEach(async () => {
    destino = await servidorContador();
    mimic = await abrirMimic();
  });

  test.afterEach(async () => {
    await mimic.fechar();
    await destino.fechar();
  });

  /** Espera o sinal positivo (o contador subir) antes de afirmar que nada chegou ao destino. */
  async function esperarBarrada() {
    await expect.poll(() => barradasNoPrincipal(mimic)).toBe(1);
    expect(destino.pedidos()).toBe(0);
  }

  test('window.open devolve null e nada é aberto', async () => {
    const retorno = await mimic.janela.evaluate((url) => window.open(url), destino.url);
    expect(retorno).toBeNull();
    await esperarBarrada();
    expect(await quantasJanelas(mimic)).toBe(1);
  });

  test('âncora com target="_blank" não abre janela', async () => {
    await mimic.janela.evaluate((url) => {
      const ancora = document.createElement('a');
      ancora.href = url;
      ancora.target = '_blank';
      ancora.id = 'externo';
      ancora.textContent = 'externo';
      document.body.append(ancora);
    }, destino.url);
    await mimic.janela.locator('#externo').click();
    await esperarBarrada();
    expect(await quantasJanelas(mimic)).toBe(1);
  });

  test('location.href para fora do app:// é barrado e a página continua a mesma', async () => {
    const antes = mimic.janela.url();
    await mimic.janela.evaluate((url) => {
      location.href = url;
    }, destino.url);
    await esperarBarrada();
    expect(mimic.janela.url()).toBe(antes);
  });

  test('o tratador de will-navigate recusa um endereço file: de .html', async () => {
    // O Chromium já recusa, antes de qualquer evento, que uma página app:// navegue para file:; por isso o
    // evento é emitido direto no processo principal, que é o que um arrasto de arquivo faria chegar ao tratador.
    const arquivo = pathToFileURL(resolve('package.json')).href.replace(/package\.json$/, 'pagina-solta.html');
    const recusado = await mimic.app.evaluate(({ BrowserWindow }, url) => {
      const evento = { url, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      BrowserWindow.getAllWindows()[0]!.webContents.emit('will-navigate', evento);
      return evento.defaultPrevented;
    }, arquivo);
    expect(recusado).toBe(true);
    await esperarBarrada();
  });

  test('um pedido de permissão é negado', async () => {
    const resultado = await mimic.janela.evaluate(async () => {
      const notificacao = await Notification.requestPermission();
      const geolocalizacao = await new Promise<string>((pronto) => {
        navigator.geolocation.getCurrentPosition(
          () => pronto('concedida'),
          (erro) => pronto(erro.code === erro.PERMISSION_DENIED ? 'negada' : `erro-${erro.code}`),
        );
      });
      return { notificacao, geolocalizacao };
    });
    expect(resultado).toEqual({ notificacao: 'denied', geolocalizacao: 'negada' });
  });
});
