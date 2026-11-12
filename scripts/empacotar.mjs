// Empacota os dois artefatos do Mimic: saida/teste/ e saida/diario/ (cada um com o build certo).
// Uso: node scripts/empacotar.mjs [--artefato teste|diario|ambos] --variante A|B|C|D (ou MIMIC_VARIANTE; nenhuma foi adotada, ver D-096) [--saida <pasta>] [--raiz-builds <pasta>]
//   A: Mimic.exe com ícone e nome próprios e travas; B: como A, sem trocar o ícone;
//   C: electron.exe só renomeado para Mimic.exe, bytes intactos (sem travas); D: electron.exe original apontando para a pasta app/.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createPackageWithOptions } from '@electron/asar';
import { packager } from '@electron/packager';
import { hashDaPasta, hashDoArquivo } from './apoio/hash.mjs';
import { aplicarTravas, lerTravas, TRAVAS_DIARIO, TRAVAS_TESTE } from './travas.mjs';

export const ARTEFATOS = ['teste', 'diario'];
export const VARIANTES = ['A', 'B', 'C', 'D'];
/** Módulos nativos que o principal carrega por nome (o teste de fumaça usa createRequire, que a varredura não enxerga). */
const NATIVOS = ['node-pty', '@parcel/watcher'];
const UNPACK = '**/*.{node,dll,exe}';

function git(...argumentos) {
  const resultado = spawnSync('git', argumentos, { encoding: 'utf8' });
  return resultado.status === 0 ? resultado.stdout.trim() : '';
}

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

/** Nomes de pacote que o código gerado carrega com require("x"), fora os embutidos do Node e o electron. */
function externosDoBuild(pastaBuild) {
  const achados = new Set(NATIVOS);
  for (const parte of ['principal', 'preload']) {
    const pasta = join(pastaBuild, parte);
    for (const nome of readdirSync(pasta).filter((n) => n.endsWith('.cjs'))) {
      for (const [, alvo] of readFileSync(join(pasta, nome), 'utf8').matchAll(/require\(["']([^"'.][^"']*)["']\)/g)) {
        if (alvo.startsWith('node:') || alvo === 'electron') continue;
        const partes = alvo.split('/');
        achados.add(alvo.startsWith('@') ? partes.slice(0, 2).join('/') : partes[0]);
      }
    }
  }
  return [...achados].filter((nome) => !builtinModules.includes(nome));
}

/** Pacote e dependências (inclusive opcionais instaladas), resolvidos em node_modules; devolve [nome, pasta]. */
function fechamento(raizes) {
  const vistos = new Map();
  const visitar = (nome) => {
    if (vistos.has(nome)) return;
    const pasta = join(resolve('node_modules'), ...nome.split('/'));
    if (!existsSync(join(pasta, 'package.json'))) return;
    vistos.set(nome, pasta);
    const pacote = JSON.parse(readFileSync(join(pasta, 'package.json'), 'utf8'));
    for (const dependencia of Object.keys({ ...pacote.dependencies, ...pacote.optionalDependencies })) visitar(dependencia);
  };
  raizes.forEach(visitar);
  return vistos;
}

/** Só o que roda no Windows x64: sem fontes, testes, mapas, símbolos de depuração nem binários de outras plataformas. */
function filtroDeCopia(nome) {
  return (origem) => {
    const relativo = origem.split(`${sep}node_modules${sep}${nome.split('/').join(sep)}`)[1] ?? '';
    const partes = relativo.split(sep).filter(Boolean);
    if (partes.length === 0) return true;
    const base = partes[partes.length - 1];
    if (/\.(pdb|map)$/.test(base) || /\.test\.js$/.test(base)) return false;
    if (nome === 'node-pty') {
      if (['src', 'deps', 'third_party', 'scripts', 'typings', 'build'].includes(partes[0])) return false;
      if (partes[0] === 'prebuilds' && partes[1] !== undefined && partes[1] !== 'win32-x64') return false;
    }
    return true;
  };
}

/** Monta a pasta do aplicativo: o build do artefato, um package.json mínimo e os módulos de produção. */
function prepararAplicativo(artefato, raizBuilds, destino) {
  rmSync(destino, { recursive: true, force: true });
  cpSync(join(raizBuilds, `build-${artefato}`), destino, { recursive: true });
  const raiz = JSON.parse(readFileSync('package.json', 'utf8'));
  const versoes = {};
  for (const [nome, pasta] of fechamento(externosDoBuild(join(raizBuilds, `build-${artefato}`)))) {
    cpSync(pasta, join(destino, 'node_modules', ...nome.split('/')), { recursive: true, filter: filtroDeCopia(nome) });
    versoes[nome] = JSON.parse(readFileSync(join(pasta, 'package.json'), 'utf8')).version;
  }
  writeFileSync(
    join(destino, 'package.json'),
    `${JSON.stringify({ name: 'Mimic', productName: 'Mimic', author: 'Mimic', version: raiz.version, main: 'principal/index.cjs', dependencies: versoes }, null, 2)}\n`,
  );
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

/**
 * Empacota os artefatos pedidos. Devolve, por artefato, { pasta, executavel, argumentos, hashExecutavel, hashBuild, travas }.
 * `raizBuilds` guarda build-teste e build-diario; `saida` recebe <artefato>/ e <artefato>.json.
 */
export async function empacotar({ artefatos = ARTEFATOS, variante = 'A', saida = 'saida', raizBuilds = saida } = {}) {
  if (!VARIANTES.includes(variante)) throw new Error(`variante desconhecida: ${variante}`);
  const resultado = {};
  for (const artefato of artefatos) {
    const pastaBuild = join(resolve(raizBuilds), `build-${artefato}`);
    if (!existsSync(join(pastaBuild, 'principal', 'index.cjs'))) {
      throw new Error(`não há build do artefato "${artefato}" em ${pastaBuild}; rode "npm run build" antes.`);
    }
    const pastaFinal = join(resolve(saida), artefato);
    const aplicativo = join(resolve(saida), 'preparo', artefato);
    prepararAplicativo(artefato, resolve(raizBuilds), aplicativo);
    const gerado =
      variante === 'A' || variante === 'B'
        ? await empacotarComPacker(artefato, variante, aplicativo, pastaFinal, variante === 'A')
        : await empacotarSemTocarNoExecutavel(artefato, variante, aplicativo, pastaFinal);
    const travas = await lerTravas(gerado.executavel);
    const registro = {
      artefato,
      variante,
      commit: git('rev-parse', 'HEAD'),
      hashBuild: hashDaPasta(pastaBuild),
      hashExecutavel: hashDoArquivo(gerado.executavel),
      travas,
      data: new Date().toISOString(),
    };
    writeFileSync(join(resolve(saida), `${artefato}.json`), `${JSON.stringify(registro, null, 2)}\n`);
    rmSync(aplicativo, { recursive: true, force: true });
    resultado[artefato] = { pasta: pastaFinal, ...gerado, ...registro };
  }
  rmSync(join(resolve(saida), 'preparo'), { recursive: true, force: true });
  return resultado;
}

/** Sem variante adotada (D-096), a escolha é explícita: --variante ou MIMIC_VARIANTE. */
function variante() {
  const pedida = opcao('variante') ?? process.env.MIMIC_VARIANTE;
  if (!pedida) {
    console.error('erro: nenhuma variante de empacotamento foi adotada (decisão D-096 pendente do dono do produto). Passe --variante A|B|C|D ou MIMIC_VARIANTE.');
    process.exit(1);
  }
  return pedida;
}

function opcao(nome) {
  const indice = process.argv.indexOf(`--${nome}`);
  return indice >= 0 ? process.argv[indice + 1] : undefined;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const pedido = opcao('artefato') ?? 'ambos';
  empacotar({
    artefatos: pedido === 'ambos' ? ARTEFATOS : [pedido],
    variante: variante(),
    saida: opcao('saida') ?? 'saida',
    raizBuilds: opcao('raiz-builds') ?? opcao('saida') ?? 'saida',
  })
    .then((resultado) => {
      for (const [artefato, dados] of Object.entries(resultado)) {
        console.log(`${artefato} (variante ${dados.variante}): ${dados.executavel}  sha256 ${dados.hashExecutavel.slice(0, 16)}...`);
      }
    })
    .catch((erro) => {
      console.error(`erro: ${erro instanceof Error ? erro.message : erro}`);
      process.exit(1);
    });
}

