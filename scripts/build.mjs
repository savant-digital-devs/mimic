// Gera os dois artefatos: saida/build-teste (constante __MIMIC_TESTE__ verdadeira) e saida/build-diario (falsa).
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync } from 'node:fs';
import { construirServidores } from './build-servidores.mjs';
import { verificarERelatar } from './icones-verificacao.mjs';

const ARTEFATOS = ['teste', 'diario'];

// Os ícones copiados passam pela verificação antes de qualquer build (D-150, CA-09.4): licença, hash e conteúdo.
// Chamada direta, no mesmo processo: não depende do código de saída de outro script.
if (!verificarERelatar()) {
  console.error('erro: a verificação dos ícones falhou; o build não começou.');
  process.exit(1);
}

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
  // As licenças dos ícones acompanham o artefato (MIT exige o aviso junto das cópias).
  cpSync('src/interface/icones/LICENCAS', `saida/build-${artefato}/recursos/licencas-de-icones`, { recursive: true });
  // Os servidores de linguagem (F-15, D-221): o node.exe embutido, os servidores do Mimic e o inventário com os hashes, em
  // linguagem/ ao lado do principal (pastaDaLinguagem). Os mesmos bytes nos dois artefatos.
  const inventario = await construirServidores(`saida/build-${artefato}`);
  console.log(`linguagem/: node ${inventario.node.versao}, servidores ${[...Object.keys(inventario.servidores), ...Object.keys(inventario.terceiros)].join(', ')}`);
}
console.log('\nBuilds prontos em saida/build-teste e saida/build-diario.');
