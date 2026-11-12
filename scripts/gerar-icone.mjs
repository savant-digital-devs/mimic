// Gera recursos/icone/mimic.ico (16, 32, 48 e 256 px) a partir de recursos/icone/mimic.svg.
// A rasterização usa o próprio Electron já instalado; a montagem do .ico é JavaScript puro. Nada é compilado nem baixado.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { montarIco } from './apoio/ico.mjs';

const TAMANHOS = [16, 32, 48, 256];
const svg = resolve('recursos', 'icone', 'mimic.svg');
const destino = resolve('recursos', 'icone', 'mimic.ico');
const pastaPng = process.argv[2] ? resolve(process.argv[2]) : undefined;
const temporaria = mkdtempSync(join(tmpdir(), 'mimic-rasterizar-'));
try {
  const resultado = spawnSync(
    resolve('node_modules', 'electron', 'dist', 'electron.exe'),
    [resolve('scripts', 'apoio', 'rasterizar-icone.cjs'), '--', svg, temporaria, ...TAMANHOS.map(String)],
    { stdio: 'inherit', timeout: 60_000 },
  );
  if (resultado.status !== 0) throw new Error(`a rasterização terminou com código ${resultado.status ?? resultado.error}`);
  const quadros = TAMANHOS.map((tamanho) => ({ tamanho, png: readFileSync(join(temporaria, `${tamanho}.png`)) }));
  writeFileSync(destino, montarIco(quadros));
  if (pastaPng) for (const { tamanho, png } of quadros) writeFileSync(join(pastaPng, `icone-${tamanho}.png`), png);
  console.log(`${destino} gerado com ${TAMANHOS.join(', ')} px.`);
} finally {
  rmSync(temporaria, { recursive: true, force: true });
}
