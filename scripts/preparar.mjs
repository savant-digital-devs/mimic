// Prepara o repositório: instala dependências sem compilar nada (D-044).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, relative, sep } from 'node:path';
import { checarAmbiente } from './checar-ambiente.mjs';

const PACOTES_COM_SCRIPT = ['node-pty', '@parcel/watcher'];

function falhar(mensagem) {
  console.error(`erro: ${mensagem}`);
  process.exit(1);
}

function rodar(titulo, comando, argumentos, env) {
  console.log(`\n> ${titulo}`);
  // npm é um .cmd no Windows: vai como texto único pelo shell, sem lista de argumentos.
  const resultado =
    comando === 'npm'
      ? spawnSync(['npm', ...argumentos].join(' '), { stdio: 'inherit', env, shell: true })
      : spawnSync(comando, argumentos, { stdio: 'inherit', env });
  if (resultado.status !== 0) falhar(`"${titulo}" terminou com código ${resultado.status ?? resultado.error}.`);
}

/** Cria um node-gyp falso: se alguém tentar compilar, sai com erro e deixa um marcador. */
function criarNodeGypFalso() {
  const pasta = mkdtempSync(join(tmpdir(), 'mimic-node-gyp-falso-'));
  const marcador = join(pasta, 'chamado.txt');
  const js = join(pasta, 'node-gyp.cjs');
  writeFileSync(
    js,
    `require('node:fs').writeFileSync(${JSON.stringify(marcador)}, process.argv.slice(2).join(' '));\n` +
      `console.error('node-gyp acionado: o Mimic só aceita binários pré-compilados (D-044).');\nprocess.exit(1);\n`,
  );
  writeFileSync(join(pasta, 'node-gyp.cmd'), `@node "${js}" %*\r\n`);
  writeFileSync(join(pasta, 'node-gyp'), `#!/bin/sh\nexec node "${js}" "$@"\n`, { mode: 0o755 });
  return { pasta, marcador, js };
}

function listarNodes(raiz, achados = []) {
  for (const nome of readdirSync(raiz)) {
    const caminho = join(raiz, nome);
    const info = statSync(caminho);
    if (info.isDirectory()) listarNodes(caminho, achados);
    else if (nome.endsWith('.node')) achados.push(caminho);
  }
  return achados;
}

/**
 * D-293: binários pré-compilados publicados soltos no próprio pacote do npm, conferidos um a um: o servidor de linguagem do
 * Tailwind traz os watchers prontos em bin/ (nada é compilado aqui). Só o pacote exato e a pasta exata.
 */
const PRECOMPILADOS_CONHECIDOS = [['@tailwindcss', 'language-server', 'bin']];
const ePrecompiladoConhecido = (partes) => PRECOMPILADOS_CONHECIDOS.some((prefixo) => prefixo.every((parte, i) => partes[i] === parte) && partes.length === prefixo.length + 1);

/** Todo .node precisa vir de uma pasta prebuilds, de um pacote/arquivo nomeado por plataforma ou da lista acima. */
function conferirBinarios() {
  const raiz = join(process.cwd(), 'node_modules');
  const nodes = listarNodes(raiz);
  const suspeitos = nodes.filter((caminho) => {
    const partes = relative(raiz, caminho).split(sep);
    return !partes.includes('prebuilds') && !partes.some((parte) => /[-.](win32|darwin|linux)-/.test(parte)) && !ePrecompiladoConhecido(partes);
  });
  if (suspeitos.length > 0) {
    falhar(`binário .node fora de prebuilds ou de pacote por plataforma:\n${suspeitos.join('\n')}`);
  }
  console.log(`\nok: ${nodes.length} arquivo(s) .node, todos pré-compilados.`);
}

const { problemas, avisos } = checarAmbiente();
for (const aviso of avisos) console.warn(`aviso: ${aviso}`);
if (problemas.length > 0) falhar(`ambiente fora do esperado:\n- ${problemas.join('\n- ')}`);

const falso = criarNodeGypFalso();
const env = {
  ...process.env,
  PATH: `${falso.pasta}${delimiter}${process.env.PATH ?? ''}`,
  npm_config_node_gyp: falso.js,
};

try {
  rodar('npm ci --ignore-scripts', 'npm', ['ci', '--ignore-scripts'], env);
  rodar(`scripts de instalação: ${PACOTES_COM_SCRIPT.join(', ')}`, 'npm', ['rebuild', ...PACOTES_COM_SCRIPT], env);
  rodar('binário do Electron', process.execPath, ['node_modules/electron/install.js'], env);
  rodar('ganchos do git', 'git', ['config', 'core.hooksPath', '.githooks'], env);
  conferirBinarios();
  if (statSync(falso.marcador, { throwIfNoEntry: false })) falhar('o node-gyp falso foi chamado.');
  console.log('\nPreparo concluído sem compilar nada.');
} finally {
  rmSync(falso.pasta, { recursive: true, force: true });
}
