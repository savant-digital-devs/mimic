// Clona o repositório numa pasta temporária e roda `preparar` e `verificar` nela.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function rodar(descricao, comando, cwd) {
  console.log(`\n> ${descricao}`);
  const resultado = spawnSync(comando, { stdio: 'inherit', shell: true, cwd });
  if (resultado.status !== 0) {
    console.error(`erro: "${descricao}" falhou.`);
    process.exitCode = 1;
    return false;
  }
  return true;
}

const pasta = mkdtempSync(join(tmpdir(), 'mimic-do-zero-'));
const clone = join(pasta, 'mimic');
try {
  const origem = process.cwd();
  const passos = [
    ['clonar o repositório', `git clone --quiet "${origem}" "${clone}"`, pasta],
    ['npm run preparar', 'npm run preparar', clone],
    ['npm run verificar', 'npm run verificar', clone],
  ];
  for (const [descricao, comando, cwd] of passos) {
    if (!rodar(descricao, comando, cwd)) break;
  }
  if (process.exitCode !== 1) console.log('\nDo zero: preparar e verificar passaram no clone.');
} finally {
  rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
