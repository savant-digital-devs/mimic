// Gera docs/produto/canais.md a partir do que o principal registra de verdade (src/principal/canais/inventario.ts).
// `--conferir` não escreve: sai com erro se o arquivo commitado divergir do código.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'docs', 'produto', 'canais.md');

// O inventário descreve o artefato de teste, o único que tem todos os canais (os de teste ficam numa seção própria).
const { module } = await runnerImport(join(raiz, 'src', 'principal', 'canais', 'inventario.ts'), {
  root: raiz,
  configFile: false,
  logLevel: 'silent',
  define: { __MIMIC_TESTE__: 'true', __MIMIC_DEV__: 'false' },
});
const texto = module.renderizarInventario(module.montarInventario());

if (process.argv.includes('--conferir')) {
  const atual = readFileSync(destino, 'utf8').replaceAll('\r\n', '\n');
  if (atual !== texto) {
    console.error('docs/produto/canais.md está diferente do código. Rode "node scripts/gerar-inventario.mjs" e commite.');
    process.exit(1);
  }
  console.log('docs/produto/canais.md confere com o código.');
} else {
  writeFileSync(destino, texto);
  console.log('docs/produto/canais.md gerado.');
}
