/* eslint-disable @typescript-eslint/no-require-imports -- roda dentro do Electron como CommonJS, fora do build */
// Roda dentro do Electron (sem ferramenta nativa): rasteriza o SVG em PNG nos tamanhos pedidos.
// Uso: electron rasterizar-icone.cjs -- <svg> <pasta-de-saida> <tamanho>...
const { app, BrowserWindow } = require('electron');
const { mkdirSync, mkdtempSync, readFileSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const [svg, saida, ...tamanhos] = process.argv.slice(process.argv.indexOf('--') + 1);
const trabalho = mkdtempSync(join(tmpdir(), 'mimic-icone-'));
app.setPath('userData', trabalho);
app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.disableHardwareAcceleration();

// Uma janela de 256 px serve a todos os tamanhos: o Windows não deixa criar janela menor que ~36 px,
// então a imagem é desenhada no canto e só esse retângulo é capturado.
async function rasterizar(janela, tamanho) {
  const pagina = join(trabalho, `${tamanho}.html`);
  const dados = readFileSync(svg).toString('base64');
  writeFileSync(
    pagina,
    `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:transparent;overflow:hidden}img{display:block}</style><img width="${tamanho}" height="${tamanho}" src="data:image/svg+xml;base64,${dados}">`,
  );
  await janela.loadFile(pagina);
  await janela.webContents.executeJavaScript(
    'new Promise((ok) => (document.images[0].complete ? ok() : document.images[0].addEventListener("load", ok)))',
  );
  await new Promise((ok) => setTimeout(ok, 300));
  const imagem = await janela.webContents.capturePage({ x: 0, y: 0, width: tamanho, height: tamanho });
  const { width, height } = imagem.getSize();
  if (width !== tamanho || height !== tamanho) throw new Error(`captura de ${width}x${height} para ${tamanho}`);
  writeFileSync(join(saida, `${tamanho}.png`), imagem.toPNG());
}

app
  .whenReady()
  .then(async () => {
    mkdirSync(saida, { recursive: true });
    const janela = new BrowserWindow({
      width: 256,
      height: 256,
      useContentSize: true,
      show: false,
      frame: false,
      transparent: true,
      webPreferences: { offscreen: true },
    });
    for (const tamanho of tamanhos) await rasterizar(janela, Number(tamanho));
    app.exit(0);
  })
  .catch((erro) => {
    console.error(erro);
    app.exit(1);
  });
