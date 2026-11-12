// Gera os dois artefatos: saida/build-teste (constante __MIMIC_TESTE__ verdadeira) e saida/build-diario (falsa).
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync } from 'node:fs';

const ARTEFATOS = ['teste', 'diario'];

for (const artefato of ARTEFATOS) {
  console.log(`\n> build do artefato "${artefato}"`);
  const resultado = spawnSync(process.execPath, ['node_modules/electron-vite/bin/electron-vite.js', 'build'], {
    stdio: 'inherit',
    env: { ...process.env, MIMIC_ARTEFATO: artefato },
  });
  if (resultado.status !== 0) {
    console.error(`erro: o build do artefato "${artefato}" falhou.`);
    process.exit(1);
  }
  // O ícone vai ao lado do build: a janela o carrega de recursos/mimic.ico (D-073).
  mkdirSync(`saida/build-${artefato}/recursos`, { recursive: true });
  cpSync('recursos/icone/mimic.ico', `saida/build-${artefato}/recursos/mimic.ico`);
}
console.log('\nBuilds prontos em saida/build-teste e saida/build-diario.');
