import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';

// Dois artefatos por constante de build: `teste` (ponte de teste e substitutos) e `diario` (sem nada disso).
// O artefato vem de MIMIC_ARTEFATO (scripts/build.mjs); sem a variável, o padrão é o de teste.
const artefato = process.env.MIMIC_ARTEFATO === 'diario' ? 'diario' : 'teste';
const saida = resolve(process.cwd(), 'saida', `build-${artefato}`);
// Principal e preload saem em CommonJS (.cjs): o preload com sandbox não pode ser módulo ES.
const saidaCjs = { format: 'cjs' as const, entryFileNames: 'index.cjs' };
// O principal leva junto, na mesma pasta, o processo utilitário de terminais, o vigia e a sonda de pastas: cada um vira <nome>.cjs.
// Pedaços compartilhados entre as entradas (zod, por exemplo) também saem como .cjs: o empacotamento só varre .cjs.
const saidaDoPrincipal = { format: 'cjs' as const, entryFileNames: '[name].cjs', chunkFileNames: '[name]-[hash].cjs' };

function commitDoBuild(): string {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

export default defineConfig(({ command }) => {
// __MIMIC_DEV__ é verdadeira só com `electron-vite dev` (comando serve); os builds nunca a têm.
const desenvolvimento = command === 'serve';
const define = {
  __MIMIC_TESTE__: JSON.stringify(!desenvolvimento && artefato === 'teste'),
  __MIMIC_DEV__: JSON.stringify(desenvolvimento),
  // D-278: o commit do build, para a atualização automática saber qual lançamento é este. Vazio fora de um repositório git.
  __MIMIC_COMMIT__: JSON.stringify(commitDoBuild()),
};

return {
  main: {
    define,
    build: {
      outDir: resolve(saida, 'principal'),
      emptyOutDir: true,
      rollupOptions: {
        input: {
          index: resolve('src/principal/index.ts'),
          terminais: resolve('src/terminais/index.ts'),
          vigia: resolve('src/vigia/index.ts'),
          sonda: resolve('src/sonda/index.ts'),
        },
        output: saidaDoPrincipal,
      },
    },
  },
  preload: {
    define,
    build: {
      // O preload com sandbox só enxerga o `electron`: o zod (esquemas do contrato) vai dentro do arquivo, não por require.
      externalizeDeps: false,
      outDir: resolve(saida, 'preload'),
      emptyOutDir: true,
      rollupOptions: { input: resolve('src/preload/index.ts'), output: saidaCjs },
    },
  },
  renderer: {
    root: resolve('src/interface'),
    base: './',
    define,
    build: {
      outDir: resolve(saida, 'interface'),
      emptyOutDir: true,
      // Imagens (o ícone do Mimic na casca) saem como arquivo servido por app:// ('self'), nunca embutidas como data:.
      assetsInlineLimit: 0,
      rollupOptions: { input: resolve('src/interface/index.html') },
    },
  },
};
});
