// Empacota os dois artefatos do Mimic pela variante C (D-098): o electron.exe original, só renomeado para Mimic.exe,
// com os bytes intactos. Cada artefato usa o próprio build. Saída: saida/teste/ e saida/diario/ (+ <artefato>.json).
// Uso: node scripts/empacotar.mjs [--artefato teste|diario|ambos] [--saida <pasta>] [--raiz-builds <pasta>]
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createPackageWithOptions } from '@electron/asar';
import { hashDaPasta, hashDoArquivo } from './apoio/hash.mjs';

export const ARTEFATOS = ['teste', 'diario'];
/** Módulos nativos que o principal carrega por nome (o teste de fumaça usa createRequire, que a varredura não enxerga). */
const NATIVOS = ['node-pty', '@parcel/watcher'];
export const UNPACK = '**/*.{node,dll,exe}';
/**
 * A pasta dos servidores de linguagem (F-15, D-221) vai inteira para fora do asar: o node.exe embutido não lê de dentro dele,
 * e o principal procura os servidores em app.asar.unpacked/linguagem (pastaDaLinguagem), conferindo o hash de cada arquivo.
 */
export const UNPACK_DIR = 'linguagem';

function git(...argumentos) {
  const resultado = spawnSync('git', argumentos, { encoding: 'utf8' });
  return resultado.status === 0 ? resultado.stdout.trim() : '';
}

/** Nomes de pacote que o código gerado carrega com require("x"), fora os embutidos do Node e o electron. */
function externosDoBuild(pastaBuild) {
  const achados = new Set(NATIVOS);
  for (const parte of ['principal', 'preload']) {
    const pasta = join(pastaBuild, parte);
    for (const nome of readdirSync(pasta).filter((n) => n.endsWith('.cjs') || n.endsWith('.js'))) {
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

/** Só o que roda no Windows x64: sem mapas, símbolos de depuração, testes nem binários de outras plataformas. */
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
export function prepararAplicativo(artefato, raizBuilds, destino) {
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

/** Variante C: distribuição do Electron copiada, electron.exe renomeado (nenhum byte alterado), código em resources/app.asar. */
async function empacotarVarianteC(aplicativo, pastaFinal) {
  rmSync(pastaFinal, { recursive: true, force: true });
  cpSync(resolve('node_modules', 'electron', 'dist'), pastaFinal, { recursive: true });
  renameSync(join(pastaFinal, 'electron.exe'), join(pastaFinal, 'Mimic.exe'));
  await createPackageWithOptions(aplicativo, join(pastaFinal, 'resources', 'app.asar'), { unpack: UNPACK, unpackDir: UNPACK_DIR });
  return { executavel: join(pastaFinal, 'Mimic.exe'), argumentos: [] };
}

/**
 * Empacota os artefatos pedidos. Devolve, por artefato, { pasta, executavel, argumentos, hashExecutavel, hashElectron, hashBuild }.
 * `raizBuilds` guarda build-teste e build-diario; `saida` recebe <artefato>/ e <artefato>.json.
 */
export async function empacotar({ artefatos = ARTEFATOS, saida = 'saida', raizBuilds = saida } = {}) {
  const resultado = {};
  for (const artefato of artefatos) {
    const pastaBuild = join(resolve(raizBuilds), `build-${artefato}`);
    if (!existsSync(join(pastaBuild, 'principal', 'index.cjs'))) {
      throw new Error(`não há build do artefato "${artefato}" em ${pastaBuild}; rode "npm run build" antes.`);
    }
    const pastaFinal = join(resolve(saida), artefato);
    const aplicativo = join(resolve(saida), 'preparo', artefato);
    prepararAplicativo(artefato, resolve(raizBuilds), aplicativo);
    const gerado = await empacotarVarianteC(aplicativo, pastaFinal);
    const registro = {
      artefato,
      variante: 'C',
      commit: git('rev-parse', 'HEAD'),
      hashBuild: hashDaPasta(pastaBuild),
      hashExecutavel: hashDoArquivo(gerado.executavel),
      hashElectron: hashDoArquivo(resolve('node_modules', 'electron', 'dist', 'electron.exe')),
      data: new Date().toISOString(),
    };
    writeFileSync(join(resolve(saida), `${artefato}.json`), `${JSON.stringify(registro, null, 2)}\n`);
    rmSync(aplicativo, { recursive: true, force: true });
    resultado[artefato] = { pasta: pastaFinal, ...gerado, ...registro };
  }
  rmSync(join(resolve(saida), 'preparo'), { recursive: true, force: true });
  return resultado;
}

function opcao(nome) {
  const indice = process.argv.indexOf(`--${nome}`);
  return indice >= 0 ? process.argv[indice + 1] : undefined;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const pedido = opcao('artefato') ?? 'ambos';
  empacotar({
    artefatos: pedido === 'ambos' ? ARTEFATOS : [pedido],
    saida: opcao('saida') ?? 'saida',
    raizBuilds: opcao('raiz-builds') ?? opcao('saida') ?? 'saida',
  })
    .then((resultado) => {
      for (const [artefato, dados] of Object.entries(resultado)) {
        console.log(`${artefato}: ${dados.executavel}  sha256 ${dados.hashExecutavel.slice(0, 16)}...`);
      }
    })
    .catch((erro) => {
      console.error(`erro: ${erro instanceof Error ? erro.message : erro}`);
      process.exit(1);
    });
}
