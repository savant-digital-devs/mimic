import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';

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
        };
      }),
    );
    expect(preferencias).toEqual([{ contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false }]);

    const globais = await mimic.janela.evaluate(() => {
      const w = window as unknown as Record<string, unknown>;
      return { require: typeof w.require, process: typeof w.process, ipcRenderer: typeof w.ipcRenderer };
    });
    expect(globais).toEqual({ require: 'undefined', process: 'undefined', ipcRenderer: 'undefined' });

    // O cabeçalho vem do protocolo app://: a página é pedida pelo processo principal (a da interface não
    // alcança nem o próprio endereço, por causa do connect-src 'none') e a política é lida da resposta.
    const politica = await mimic.app.evaluate(async ({ net }) => {
      const resposta = await net.fetch('app://bundle/index.html');
      return resposta.headers.get('content-security-policy');
    });
    expect(politica).not.toBeNull();
    expect(politica).not.toContain('unsafe-inline');
    expect(politica).not.toContain('unsafe-eval');
    expect(politica).toMatch(/connect-src 'none'(;|$)/);
    expect(politica).toMatch(/style-src 'self' 'nonce-[A-Za-z0-9+/=_-]{16,}'/);

    // A página recebeu o nonce da própria carga pela meta tag, sem marcador sobrando.
    const nonceDaPagina = await mimic.janela.locator('meta[name="mimic-nonce"]').getAttribute('content');
    expect(nonceDaPagina).toMatch(/^[A-Za-z0-9+/=]{16,}$/);

    expect(mimic.requisicoesBarradas()).toEqual([]);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
  }
});
