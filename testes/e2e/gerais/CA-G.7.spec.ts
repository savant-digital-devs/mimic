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
    mimic = await abrirMimic({ violacoesEsperadas: [`frame-src ${new URL(destino.url).origin}`] });
  });

  test.afterEach(async () => {
    await mimic.fechar();
    await destino.fechar();
  });

  /** Espera o sinal positivo (o contador chegar a 1), confere que ele fica em 1 e que nada chegou ao destino. */
  async function esperarBarrada() {
    await expect.poll(() => barradasNoPrincipal(mimic)).toBe(1);
    // Valor final estável: uma contagem dupla tardia apareceria aqui.
    await new Promise((pronto) => setTimeout(pronto, 500));
    expect(await barradasNoPrincipal(mimic)).toBe(1);
    expect(destino.pedidos()).toBe(0);
  }

  test('window.open devolve null e nada é aberto', async () => {
    const retorno = await mimic.janela.evaluate((url) => window.open(url), destino.url);
    expect(retorno).toBeNull();
    await esperarBarrada();
    expect(await quantasJanelas(mimic)).toBe(1);
  });

  test('clique numa âncora comum, sem target, é barrado e a página continua a mesma', async () => {
    const antes = mimic.janela.url();
    await mimic.janela.evaluate((url) => {
      const ancora = document.createElement('a');
      ancora.href = url;
      ancora.id = 'comum';
      ancora.textContent = 'comum';
      document.body.append(ancora);
    }, destino.url);
    await mimic.janela.locator('#comum').click({ noWaitAfter: true });
    await esperarBarrada();
    expect(mimic.janela.url()).toBe(antes);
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

  test('um iframe é barrado pela política de conteúdo e a navegação de subquadro pelo tratador, uma vez', async () => {
    // O frame-src 'none' já impede o iframe de pedir qualquer coisa (violação provocada de propósito).
    await mimic.janela.evaluate((url) => {
      const quadro = document.createElement('iframe');
      quadro.src = url;
      document.body.append(quadro);
    }, destino.url);
    await expect.poll(() => mimic.violacoesDePolitica()).toEqual([`frame-src ${new URL(destino.url).origin}`]);
    await new Promise((pronto) => setTimeout(pronto, 500));
    expect(await barradasNoPrincipal(mimic)).toBe(0);
    expect(destino.pedidos()).toBe(0);

    // Se mesmo assim um subquadro navegasse, will-frame-navigate o barra (evento sintético de subquadro).
    const recusado = await mimic.app.evaluate(({ BrowserWindow }, url) => {
      const evento = { url, isMainFrame: false, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      BrowserWindow.getAllWindows()[0]!.webContents.emit('will-frame-navigate', evento);
      return evento.defaultPrevented;
    }, destino.url);
    expect(recusado).toBe(true);
    await esperarBarrada();
  });

  test('o tratador de will-redirect recusa um redirecionamento para fora (evento sintético)', async () => {
    // Um redirecionamento real exigiria que o primeiro salto saísse do app://, que já é barrado; por isso
    // o evento é emitido direto no principal.
    const recusado = await mimic.app.evaluate(({ BrowserWindow }, url) => {
      const evento = { url, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      BrowserWindow.getAllWindows()[0]!.webContents.emit('will-redirect', evento);
      return evento.defaultPrevented;
    }, destino.url);
    expect(recusado).toBe(true);
    await esperarBarrada();
  });

  test('um pedido de permissão é negado', async () => {
    const resultado = await mimic.janela.evaluate(async () => {
      const notificacao = await Notification.requestPermission();
      const consulta = (await navigator.permissions.query({ name: 'geolocation' })).state;
      const geolocalizacao = await new Promise<string>((pronto) => {
        navigator.geolocation.getCurrentPosition(
          () => pronto('concedida'),
          (erro) => pronto(erro.code === erro.PERMISSION_DENIED ? 'negada' : `erro-${erro.code}`),
        );
      });
      return { notificacao, consulta, geolocalizacao };
    });
    expect(resultado).toEqual({ notificacao: 'denied', consulta: 'denied', geolocalizacao: 'negada' });
  });
});

test.describe('CA-G.7: carga iniciada pelo principal', () => {
  test('loadURL para fora do app:// é recusado e nada chega ao destino', async () => {
    const destino = await servidorContador();
    const arquivo = pathToFileURL(resolve('package.json')).href;
    const mimic = await abrirMimic({ barradasEsperadas: [destino.url, arquivo] });
    try {
      // Pelo desenho do Electron, loadURL não emite will-navigate nem will-frame-navigate: o contador de
      // bloqueios não sobe. Quem barra é o filtro da sessão, que existe só nos testes; o principal do Mimic
      // não carrega endereços externos.
      const saida = await mimic.app.evaluate(async ({ BrowserWindow }, urls) => {
        const conteudo = BrowserWindow.getAllWindows()[0]!.webContents;
        const codigos: string[] = [];
        for (const url of urls) {
          codigos.push(await conteudo.loadURL(url).then(() => 'carregou', (erro: { code?: string }) => erro.code ?? 'erro'));
        }
        return codigos;
      }, [destino.url, arquivo]);
      expect(saida).toEqual(['ERR_BLOCKED_BY_CLIENT', 'ERR_BLOCKED_BY_CLIENT']);
      expect(destino.pedidos()).toBe(0);
      await expect.poll(() => mimic.requisicoesBarradas()).toEqual([destino.url, arquivo]);
    } finally {
      await mimic.fechar();
      await destino.fechar();
    }
  });
});

// A metade de uso diário desta prova fica em testes/artefato-diario/CA-G.7-url-de-desenvolvimento.test.ts: aquele artefato
// ignora MIMIC_PASTA_DADOS e, aberto aqui, tocaria %APPDATA%\Mimic (CA-G.10).
test('CA-G.7: ELECTRON_RENDERER_URL é ignorada no build de teste, mesmo rodado pelo electron.exe', async () => {
  const destino = await servidorContador();
  try {
    const mimic = await abrirMimic({ artefato: 'teste', env: { ELECTRON_RENDERER_URL: destino.url } });
    try {
      expect(mimic.janela.url()).toMatch(/^app:\/\/bundle\//);
    } finally {
      await mimic.fechar();
    }
    expect(destino.pedidos()).toBe(0);
  } finally {
    await destino.fechar();
  }
});
