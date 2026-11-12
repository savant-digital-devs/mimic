import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { servidorContador } from '../../apoio/servidor-contador';

test('CA-G.6: a janela abre isolada, sem Node na interface e com política de conteúdo estrita', async () => {
  const mimic = await abrirMimic();
  try {
    const preferencias = await mimic.app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().map((janela) => {
        // Existe no Electron mas falta nos tipos publicados.
        const p = (janela.webContents as unknown as { getLastWebPreferences(): Electron.WebPreferences }).getLastWebPreferences();
        return {
          contextIsolation: p.contextIsolation,
          sandbox: p.sandbox,
          nodeIntegration: p.nodeIntegration,
          webviewTag: p.webviewTag ?? false,
          // O terminal precisa continuar drenando a saída com a janela minimizada (a contrapressão depende disso).
          backgroundThrottling: (janela.webContents as unknown as { getBackgroundThrottling(): boolean }).getBackgroundThrottling(),
        };
      }),
    );
    expect(preferencias).toEqual([{ contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, backgroundThrottling: false }]);

    const globais = await mimic.janela.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      return { require: typeof w.require, process: typeof w.process, ipcRenderer: typeof w.ipcRenderer };
    });
    expect(globais).toEqual({ require: 'undefined', process: 'undefined', ipcRenderer: 'undefined' });

    // O cabeçalho do app:// (lido pelo principal, porque a página não alcança nem o próprio endereço).
    const politica = await mimic.app.evaluate(async ({ net }) => {
      const resposta = await net.fetch('app://bundle/index.html');
      return resposta.headers.get('content-security-policy');
    });
    expect(politica).not.toBeNull();
    expect(politica).not.toContain('unsafe-inline');
    expect(politica).not.toContain('unsafe-eval');
    expect(politica).toMatch(/connect-src 'none'(;|$)/);
    expect(politica).toMatch(/style-src 'self' 'nonce-[A-Za-z0-9+/=_-]{16,}'/);

    const nonceDaPagina = await mimic.janela.locator('meta[name="mimic-nonce"]').getAttribute('content');
    expect(nonceDaPagina).toMatch(/^[A-Za-z0-9+/=]{16,}$/);

    expect(mimic.requisicoesBarradas()).toEqual([]);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
  }
});

test('CA-G.6: o protocolo app:// recusa pasta e método de escrita, e o 404 leva a mesma política', async () => {
  const mimic = await abrirMimic();
  try {
    const respostas = await mimic.app.evaluate(async ({ net }) => {
      const ler = async (url: string, method = 'GET') => {
        const r = await net.fetch(url, { method });
        return { status: r.status, politica: r.headers.get('content-security-policy') !== null, nosniff: r.headers.get('x-content-type-options') };
      };
      return {
        pasta: await ler('app://bundle/assets'),
        ausente: await ler('app://bundle/nao-existe.js'),
        post: await ler('app://bundle/index.html', 'POST'),
      };
    });
    expect(respostas.pasta.status).toBe(404);
    expect(respostas.ausente.status).toBe(404);
    expect(respostas.post.status).toBe(405);
    for (const r of Object.values(respostas)) expect(r).toMatchObject({ politica: true, nosniff: 'nosniff' });
  } finally {
    await mimic.fechar();
  }
});

test('CA-G.6: a política vale dentro da página (eval, rede e estilo) e as violações provocadas são coletadas', async () => {
  const destino = await servidorContador();
  const mimic = await abrirMimic({ violacoesEsperadas: ['script-src eval', 'script-src-elem inline', `connect-src ${destino.url}`, 'style-src-elem inline'] });
  try {
    // A página nasceu limpa: nenhuma violação antes de o teste provocar as suas.
    expect(mimic.violacoesDePolitica()).toEqual([]);

    // O Playwright avalia o próprio código com a checagem de eval desligada (new Function funciona dentro de
    // evaluate), então a prova é pelo que a página faz: setTimeout com texto é eval e tem de ser barrado.
    const avaliou = await mimic.janela.evaluate(
      () =>
        new Promise<string>((pronto) => {
          const w = window as unknown as { __avaliado?: string };
          w.__avaliado = 'nao';
          setTimeout('window.__avaliado = "sim"', 0);
          setTimeout(() => pronto(w.__avaliado ?? 'nao'), 300);
        }),
    );
    expect(avaliou).toBe('nao');

    // Script inline também não roda.
    await mimic.janela.addScriptTag({ content: 'window.__inline = 1' }).catch(() => undefined);
    expect(await mimic.janela.evaluate(() => (window as unknown as { __inline?: number }).__inline)).toBeUndefined();

    const rede = await mimic.janela.evaluate((url) => fetch(url).then(() => 'chegou', () => 'rejeitada'), destino.url);
    expect(rede).toBe('rejeitada');

    const estilos = await mimic.janela.evaluate(() => {
      const nonce = document.querySelector('meta[name="mimic-nonce"]')!.getAttribute('content')!;
      const espaco = () => getComputedStyle(document.body).paddingTop;
      const base = espaco();
      // A interface põe o nonce em todo <style> que cria por document.createElement (o xterm cria os dele assim). O controle
      // usa o createElement original do protótipo, que não passa por esse ajuste, para provar que a política barra estilo sem nonce.
      const criarOriginal = () => (Document.prototype.createElement as unknown as (tag: string) => HTMLStyleElement).call(document, 'style');
      const semNonce = criarOriginal();
      semNonce.textContent = 'body { padding-top: 37px; }';
      document.head.append(semNonce);
      const depoisSemNonce = espaco();
      const comNonce = criarOriginal();
      comNonce.nonce = nonce;
      comNonce.textContent = 'body { padding-top: 41px; }';
      document.head.append(comNonce);
      return { base, depoisSemNonce, depoisComNonce: espaco() };
    });
    expect(estilos.depoisSemNonce).toBe(estilos.base);
    expect(estilos.depoisComNonce).toBe('41px');

    // O evento é assíncrono: espera as violações provocadas (eval, script inline, rede e estilo sem nonce).
    await expect
      .poll(() => mimic.violacoesDePolitica().map((v) => v.split(' ')[0]).sort())
      .toEqual(['connect-src', 'script-src', 'script-src-elem', 'style-src-elem']);
    expect(destino.pedidos()).toBe(0);
  } finally {
    await mimic.fechar();
    await destino.fechar();
  }
});
