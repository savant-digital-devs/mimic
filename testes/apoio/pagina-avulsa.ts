import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { pastaTemporaria } from './temporaria';
import type { JanelaRastreavel } from './rastreador';

/**
 * Abre um arquivo HTML de teste numa janela de Electron avulsa (sem o Mimic), para exercitar o rastreador numa página que não
 * passa pela política de conteúdo do Mimic. A pasta de dados do Electron é temporária (nada vai para %APPDATA%\Electron), toda
 * requisição que não seja do próprio arquivo é cancelada e a janela não aparece nem rouba o foco (sem limitação em segundo plano).
 */
export async function abrirPaginaAvulsa(arquivoHtml: string): Promise<{ app: ElectronApplication; janela: Page; alvo: JanelaRastreavel; fechar(): Promise<void> }> {
  const pasta = pastaTemporaria('mimic-pagina-avulsa-');
  const principal = join(pasta, 'principal.cjs');
  writeFileSync(
    principal,
    `const { app, BrowserWindow, session } = require('electron');
const { join } = require('node:path');
const dados = process.env.MIMIC_PAGINA_DADOS;
app.setPath('userData', dados);
app.setPath('sessionData', join(dados, 'sessao'));
app.setPath('crashDumps', join(dados, 'quedas'));
app.whenReady().then(() => {
  session.defaultSession.webRequest.onBeforeRequest((pedido, responder) => responder({ cancel: !pedido.url.startsWith('file:') }));
  session.defaultSession.setPermissionRequestHandler((_c, _p, responder) => responder(false));
  const janela = new BrowserWindow({ show: false, useContentSize: true, width: 800, height: 500, webPreferences: { sandbox: true, contextIsolation: true, backgroundThrottling: false } });
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  void janela.loadFile(process.env.MIMIC_PAGINA_ARQUIVO);
});
`,
  );
  const env: Record<string, string> = {};
  for (const [chave, valor] of Object.entries(process.env)) if (valor !== undefined && chave !== 'ELECTRON_RUN_AS_NODE') env[chave] = valor;
  Object.assign(env, { MIMIC_PAGINA_DADOS: join(pasta, 'dados'), MIMIC_PAGINA_ARQUIVO: arquivoHtml, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' });

  const app = await electron.launch({ args: [principal, `--user-data-dir=${join(pasta, 'dados')}`], env, timeout: 90_000 });
  const fechar = async () => {
    try {
      await app.close();
    } finally {
      rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  };
  try {
    const janela = await app.firstWindow();
    await janela.waitForLoadState('load');
    const alvo: JanelaRastreavel = {
      janela,
      redimensionar: (largura, altura) => app.evaluate(({ BrowserWindow }, [l, a]) => BrowserWindow.getAllWindows()[0]!.setContentSize(l!, a!), [largura, altura]),
    };
    return { app, janela, alvo, fechar };
  } catch (erro) {
    await fechar();
    throw erro;
  }
}
