// Variantes A, B e D do empacotamento, só para a prova (scripts/prova-empacotamento.mjs). A variante C é a de scripts/empacotar.mjs (D-098).
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { createPackageWithOptions } from '@electron/asar';
import { packager } from '@electron/packager';
import { empacotar as empacotarC, prepararAplicativo, UNPACK } from '../empacotar.mjs';
import { hashDaPasta, hashDoArquivo } from './hash.mjs';
import { aplicarTravas, lerTravas, TRAVAS_DIARIO, TRAVAS_TESTE } from '../travas.mjs';

/** Pasta do cache do Electron que já guarda o zip da versão (o npm o baixou ao instalar). */
function pastaDoZipDoElectron(versao) {
  const nome = `electron-v${versao}-win32-x64.zip`;
  const raiz = join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'electron', 'Cache');
  if (!existsSync(raiz)) return undefined;
  for (const filha of readdirSync(raiz)) {
    if (existsSync(join(raiz, filha, nome))) return join(raiz, filha);
  }
  return undefined;
}

async function empacotarComPacker(artefato, variante, aplicativo, pastaFinal, comIcone) {
  const travas = artefato === 'teste' ? TRAVAS_TESTE : TRAVAS_DIARIO;
  const raiz = JSON.parse(readFileSync('package.json', 'utf8'));
  const versaoElectron = raiz.devDependencies.electron;
  const temporaria = `${pastaFinal}.empacotador`;
  rmSync(temporaria, { recursive: true, force: true });
  const caminhos = await packager({
    dir: aplicativo,
    out: temporaria,
    name: 'Mimic',
    executableName: 'Mimic',
    platform: 'win32',
    arch: 'x64',
    electronVersion: versaoElectron,
    electronZipDir: pastaDoZipDoElectron(versaoElectron),
    overwrite: true,
    prune: false,
    quiet: true,
    appVersion: raiz.version,
    ...(comIcone ? { icon: resolve('recursos', 'icone', 'mimic.ico') } : {}),
    win32metadata: { FileDescription: 'Mimic', ProductName: 'Mimic', InternalName: 'Mimic', OriginalFilename: 'Mimic.exe' },
    asar: { unpack: UNPACK },
    afterComplete: [
      async ({ buildPath: caminho }) => {
        await aplicarTravas(join(caminho, 'Mimic.exe'), travas);
      },
    ],
  });
  const [gerada] = caminhos;
  rmSync(pastaFinal, { recursive: true, force: true });
  renameSync(gerada, pastaFinal);
  rmSync(temporaria, { recursive: true, force: true });
  return { executavel: join(pastaFinal, 'Mimic.exe'), argumentos: [] };
}

/** C e D copiam a distribuição do Electron sem tocar em nenhum byte do executável. */
async function empacotarSemTocarNoExecutavel(artefato, variante, aplicativo, pastaFinal) {
  rmSync(pastaFinal, { recursive: true, force: true });
  cpSync(resolve('node_modules', 'electron', 'dist'), pastaFinal, { recursive: true });
  if (variante === 'C') {
    renameSync(join(pastaFinal, 'electron.exe'), join(pastaFinal, 'Mimic.exe'));
    await createPackageWithOptions(aplicativo, join(pastaFinal, 'resources', 'app.asar'), { unpack: UNPACK });
    return { executavel: join(pastaFinal, 'Mimic.exe'), argumentos: [] };
  }
  cpSync(aplicativo, join(pastaFinal, 'app'), { recursive: true });
  return { executavel: join(pastaFinal, 'electron.exe'), argumentos: [join(pastaFinal, 'app')] };
}

/** Empacota pela variante pedida (A, B, C ou D); a C é a do caminho principal. */
export async function empacotarVariante({ artefatos = ['teste', 'diario'], variante, saida = 'saida', raizBuilds = saida } = {}) {
  if (variante === 'C') return empacotarC({ artefatos, saida, raizBuilds });
  const resultado = {};
  for (const artefato of artefatos) {
    const pastaBuild = join(resolve(raizBuilds), `build-${artefato}`);
    const pastaFinal = join(resolve(saida), artefato);
    const aplicativo = join(resolve(saida), 'preparo', artefato);
    prepararAplicativo(artefato, resolve(raizBuilds), aplicativo);
    const gerado =
      variante === 'D'
        ? await empacotarSemTocarNoExecutavel(artefato, variante, aplicativo, pastaFinal)
        : await empacotarComPacker(artefato, variante, aplicativo, pastaFinal, variante === 'A');
    const registro = { artefato, variante, hashBuild: hashDaPasta(pastaBuild), hashExecutavel: hashDoArquivo(gerado.executavel), travas: await lerTravas(gerado.executavel) };
    writeFileSync(join(resolve(saida), `${artefato}.json`), `${JSON.stringify(registro, null, 2)}\n`);
    rmSync(aplicativo, { recursive: true, force: true });
    resultado[artefato] = { pasta: pastaFinal, ...gerado, ...registro };
  }
  rmSync(join(resolve(saida), 'preparo'), { recursive: true, force: true });
  return resultado;
}
